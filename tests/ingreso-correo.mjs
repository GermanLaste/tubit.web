import {chromium} from "playwright";
import assert from "node:assert/strict";
import {shot} from "./browser.mjs";
const origin = "https://tubit.invalid";
Object.assign(process.env, {
  TALLER_ORIGIN:origin, CONTEXT:"production", TALLER_UID:crypto.randomUUID(),
  TALLER_ACCESO: "correo-titular", TALLER_CORREO:"demo@example.invalid", SUPABASE_URL:"https://prueba.invalid", SUPABASE_PUBLISHABLE_KEY:"sb_publishable_prueba"
});
const {default:handler}=await import("../.netlify/v1/functions/ssr/ssr.mjs");
const browser=await chromium.launch({channel:process.platform==="win32"?"msedge":undefined});
try {
  for (const w of [390,1366]) {
    const page=await browser.newPage({baseURL:origin,reducedMotion:"reduce",isMobile:w===390,hasTouch:w===390});
    page.setDefaultTimeout(5000);
    const errores=[];
    let envios=0, estado=0;
    page.on("pageerror", e=>errores.push(e.name));
    await page.route("**/*",async route=>{
      const addr=new URL(route.request().url());
      if(addr.origin!==origin)return route.abort();
      if(addr.pathname==="/api/taller"){
        const body=route.request().postDataJSON();
        if (body.accion==="confirmarEnlace") {
          assert.equal(body.datos.codigo,"ficticio");
          return route.fulfill({status:estado,json:{}})
        }
        assert.deepEqual(body,{accion:"enlace",datos:{email:"demo@example.invalid"}});
        return route.fulfill({status:++envios===1?202:429,json:{}});
      }
      if(["/admin/ingreso","/admin/confirmar"].includes(addr.pathname)){
        const r=await handler(new Request(addr),{ip:"127.0.0.1"});
        return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:await r.text()})
      }
      if(/^\/(brand|_astro)\/[a-zA-Z0-9_.-]+$/.test(addr.pathname)) return route.fulfill({path:"dist"+addr.pathname});
      return route.abort();
    });
    await page.goto("/admin/ingreso");
    await shot(page,"ingreso-correo",w);
    const mail=page.getByRole("textbox",{name:"Correo del taller"});
    const boton=page.getByRole("button",{name:"Recibir enlace por mail"});
    const foco=loc=>loc.evaluate(e=>e===document.activeElement);
    if(w===390) await mail.tap();
    else await page.keyboard.press("Tab");
    assert.ok(await foco(mail));
    await mail.fill("demo@example.invalid");
    await page.keyboard.press("Tab");
    assert.ok(await foco(boton));
    if(w===390) await boton.tap();
    else await page.keyboard.press("Enter");
    const titulo=page.getByRole("heading",{name:"Revisá tu correo"});
    await titulo.waitFor();
    assert.ok(await foco(titulo));
    await shot(page,"ingreso-enviado",w);
    await page.getByRole("button",{name:"Volver al ingreso"}).click();
    assert.ok(await foco(mail));
    await page.keyboard.press("Enter");
    await page.getByText(/límite de envíos/).waitFor();
    assert.match(await page.getByRole("alert").innerText(), /No se envió otro mail.*hasta una hora/);
    await shot(page,"ingreso-limite",w);
    assert.equal(envios,2);
    await page.goto("/admin/confirmar?error=access_denied&error_code=otp_expired");
    await page.getByText(/El enlace venció o ya se usó.*límite de envíos/).waitFor();
    assert.equal(page.url(),origin+"/admin/confirmar");
    assert.ok(await foco(page.locator("h1")));
    await shot(page,"ingreso-usado",w);
    for (const [status,texto] of [
      [409,"Este navegador no tiene la solicitud"], [401,"El enlace venció"],
      [403,"El taller no autorizó"], [503,"No pudimos conectar"],
    ]) {
      estado=status;
      await page.goto("/admin/confirmar?code=ficticio");
      await page.getByText(texto,{exact:false}).waitFor();
      assert.equal(page.url(),origin+"/admin/confirmar");
      assert.ok(await foco(page.locator("h1")));
      const volver=page.getByRole("link",{name:"Volver al ingreso"});
      assert.ok((await volver.boundingBox()).height>=44);
      if (estado===409) {
        await page.getByText(/No vuelvas a abrir ese enlace/).waitFor();
        await page.addScriptTag({path:"node_modules/axe-core/axe.min.js"});
        const avisos=await page.evaluate(async ()=>(await window.axe.run()).violations.map(v=>v.id));
        assert.deepEqual(avisos,[]);
      }
    }
    await page.goto("/admin/ingreso");
    await page.goto("/admin/confirmar#type=invite&access_token=ficticio&refresh_token=ficticio");
    await page.getByRole("heading",{name:"Invitación al taller"}).waitFor();
    assert.equal(page.url(),origin+"/admin/confirmar");
    assert.equal(await page.getByRole("link",{name:"Ir al ingreso"}).getAttribute("href"),"/admin/ingreso");
    assert.equal(envios,2);
    assert.deepEqual(errores,[]);
    assert.equal(await page.evaluate(()=>sessionStorage.length+localStorage.length),0);
    await page.close();
    console.log(w,"px · ingreso por enlace, foco, reintento y límite OK");
  }
}finally{await browser.close()}
