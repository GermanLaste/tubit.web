import assert from "node:assert/strict";
import { shot } from "./browser.mjs";
import { iniciar, ejecutar, tecnico } from "../src/server/local.mjs";

// Ejecuta la función compilada sin llamadas reales a la red.
const origin = "https://tubit.invalid";
const titular = tecnico;
const control = await iniciar();
const factor = crypto.randomUUID();
let uid = titular;
let confirmado = true;
let envios = 0, canjes = 0, autorizado = true;
const correo = "demo@example.invalid";
const invitado = crypto.randomUUID(), invitacion = "invitado@example.invalid";
await control.query("insert into taller_privado.tecnicos(id,nombre,habilitado,administrador) values ($1,'Invitado ficticio',true,false)", [invitado]);
const vencer = () => control.exec("update taller_privado.intentos_ingreso set vence=now()-interval '1 second'");
let rolAdmin = true;
let adminDelegado = false;
const mailCuenta = () => uid === invitado ? invitacion : correo;
const codigo = crypto.randomUUID();
const prueba = (method, segundos=0) => "prueba." + Buffer.from(JSON.stringify({
  exp: Math.floor(Date.now()/1000)+3600,
  amr:[{method,timestamp:Math.floor(Date.now()/1000)-segundos}],
})).toString("base64url") + ".ficticia";
const enlaceNuevo = prueba("otp"), enlaceViejo = prueba("magiclink", 700), porClave = prueba("password");
let password = "Inicial de prueba 001", cambios = 0, intentos = 0;
let controlDisponible = true;
const nueva = "Nueva de prueba 002";
const usuario = () => ({
  id: uid, email: mailCuenta(), email_confirmed_at: "2026-01-01T00:00:00Z",
  factors: confirmado ? [{ id: factor, factor_type: "totp", status: "verified" }] : [],
});
const sesion = (token) => ({
  user: usuario(), access_token: token, refresh_token: "ficticio", expires_in: 3600, token_type: "bearer",
});
Object.assign(process.env, {
  TALLER_ORIGIN: origin, TALLER_UID: titular, TUBIT_LOCAL: "ficticio",
  SUPABASE_URL: "https://prueba.invalid", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_prueba",
  CONTEXT: "production",
});
delete process.env.TALLER_ACCESO;
delete process.env.TALLER_INVITADO;
const inesperadas = [];
globalThis.fetch = async (input, init) => {
  const req = new Request(input, init);
  const {origin, pathname} = new URL(req.url);
  if (origin !== "https://prueba.invalid") throw Error("Destino inesperado");
  const token = req.headers.get("Authorization")?.slice(7);
  const permitido = ["segundo",enlaceNuevo,enlaceViejo,porClave].includes(token);
  const params = new URL(req.url).searchParams;
  if (pathname === "/rest/v1/rpc/reservar_ingreso") {
    if (!controlDisponible) return Response.json({ message: "Servicio no disponible" }, { status: 503 });
    const { cuenta_ } = await req.json();
    const r = await ejecutar(control, tx => tx.query("select public.reservar_ingreso($1) r", [cuenta_]), null);
    return Response.json(r.rows[0].r);
  }
  if (pathname === "/rest/v1/rpc/devolver_ingreso") {
    const { cuenta_, ticket_ } = await req.json();
    await ejecutar(control, tx => tx.query("select public.devolver_ingreso($1,$2)", [cuenta_,ticket_]), null);
    return new Response(null, {status:204});
  }
  if (pathname === "/rest/v1/rpc/liberar_ingreso" && permitido) {
    const { ticket_ } = await req.json();
    await ejecutar(control, tx => tx.query("select public.liberar_ingreso($1)", [ticket_]), uid);
    return new Response(null, {status:204});
  }
  if (pathname === "/auth/v1/otp") {
    const body = await req.json();
    assert.equal(body.email, mailCuenta());
    assert.equal(body.create_user, false);
    assert.equal(body.code_challenge_method, "s256");
    assert.ok(body.code_challenge);
    assert.equal(params.get("redirect_to"), "https://tubit.invalid/admin/confirmar");
    return ++envios === 1 ? Response.json({}) : Response.json({message:"Límite"}, {status:429});
  }
  if (pathname === "/auth/v1/token" && params.get("grant_type") === "pkce") {
    const body = await req.json();
    assert.ok(body.code_verifier);
    if (body.auth_code !== codigo || canjes++ > 0) return Response.json({message:"Vencido"}, {status:400});
    return Response.json(sesion(process.env.TALLER_ACCESO==="clave-titular"?enlaceNuevo:"segundo"));
  }
  if (pathname === "/auth/v1/token" && process.env.TALLER_ACCESO==="clave-titular") {
    intentos++;
    assert.equal(params.get("grant_type"),"password");
    const body=await req.json();
    assert.equal(body.email,mailCuenta());
    if(body.password==="esperar")return Response.json({message:"Límite"},{status:429});
    if(body.password!==password)return Response.json({message:"Incorrecta"},{status:400});
    return Response.json(sesion(porClave));
  }
  if (pathname === "/auth/v1/token") return Response.json(sesion("primero"));
  if (pathname === "/auth/v1/factors/" + factor + "/challenge")
    return Response.json({ id: "desafio" });
  if (pathname === "/auth/v1/factors/" + factor + "/verify") {
    const {code, challenge_id} = await req.json();
    if (code === "123456" && challenge_id === "desafio") return Response.json(sesion("segundo"));
    return Response.json({message: "Código incorrecto"}, {status: 422});
  }
  if (pathname === "/auth/v1/user" && req.method==="PUT") {
    assert.equal(token,enlaceNuevo);
    assert.equal(req.headers.get("apikey"),process.env.SUPABASE_PUBLISHABLE_KEY);
    assert.deepEqual(await req.json(),{password:nueva});
    cambios++;
    password=nueva;
    return Response.json(usuario());
  }
  if (pathname === "/auth/v1/user" && permitido) return Response.json(usuario());
  if (pathname === "/rest/v1/rpc/renovar_clave_taller" && token===enlaceNuevo && uid===titular)
    return Response.json(true);
  if (pathname === "/rest/v1/rpc/taller" && permitido) {
    const {accion} = await req.json();
    if (!autorizado) return Response.json({code:"42501"}, {status:403});
    if (accion === "sesion") return Response.json({
      id: uid, administrador: rolAdmin, nombre: "Prueba", adminDelegado: adminDelegado && token === porClave,
    });
    if (accion === "hoy") return Response.json({
      ordenes: [], borradores: [], clientes: [], yo: uid,
      tecnicos: [{id:uid, nombre:"Prueba", administrador:rolAdmin, habilitado:true}],
    });
  }
  inesperadas.push(pathname);
  return Response.json({}, { status: 403 });
};
const { default: handler } = await import("../.netlify/v1/functions/ssr/ssr.mjs");
const pedir = (path, body, cookie, origen = origin) => {
  const headers = { ...(cookie && {cookie}), ...(body && {Origin: origen, "Content-Type": "application/json"}) };
  return handler(new Request(new URL(path, origin), {
    headers, method: body ? "POST" : "GET", body: body && JSON.stringify(body),
  }), {ip: "127.0.0.1"});
};
const login = {accion:"ingresar", datos:{ email:"demo@example.invalid", password:"ficticia", codigo:"123456" }};
const intentar = (datos = login.datos) => pedir("/api/taller", {accion:"ingresar", datos});
assert.equal((await pedir("/admin")).status, 404);
assert.equal((await pedir("/api/galeria")).status, 404);
process.env.TALLER_ACCESO = "solo-titular";
process.env.CONTEXT = "deploy-preview";
assert.equal((await pedir("/admin/ingreso")).status, 404);
process.env.CONTEXT = "production";
for (const clave of ["", "sb_secret_simulada", "service_role"]) {
  process.env.SUPABASE_PUBLISHABLE_KEY = clave;
  assert.equal((await pedir("/admin/ingreso")).status, 404);
  assert.equal((await pedir("/api/galeria")).status, 404);
}
process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_prueba";
assert.equal((await pedir("https://otro.invalid/admin/ingreso")).status, 404);
const form = await pedir("/admin/ingreso");
assert.equal(form.status, 200);
assert.match(form.headers.get("content-security-policy"), /frame-ancestors 'none'/);
assert.equal((await pedir("/api/taller", {accion:"hoy", datos:null})).status, 400);
assert.equal((await pedir("/api/taller", {accion:"hoy", datos:{consulta:"a".repeat(50000)}})).status, 413);
assert.doesNotMatch(await form.text(), /Perfil de prueba|taller de prueba/);
assert.equal((await pedir("/admin")).status, 303);
assert.equal((await pedir("/api/trabajos")).status, 401);
assert.equal((await pedir("/api/taller", {accion:"hoy"})).status, 401);
assert.equal((await pedir("/api/taller", login, null, "https://otro.invalid")).status, 403);
assert.equal((await intentar({modo:"prueba"})).status, 401);
uid = crypto.randomUUID();
assert.equal((await intentar()).status, 401);
uid = titular;
confirmado = false;
assert.equal((await intentar()).status, 401);
confirmado = true;
assert.equal((await intentar({...login.datos, codigo:"000000"})).status, 429);
assert.equal((await intentar()).status, 429);
await vencer();
for (const equipo of ["celular","PC"]) {
  const r = await intentar();
  assert.equal(r.status, 200, equipo);
  const valor = r.headers.get("set-cookie");
  for (const flag of ["__Host-taller=segundo", "Secure", "HttpOnly", "SameSite=Strict", "Path=/"])
    assert.ok(valor.includes(flag), flag);
  const cookie = valor.split(";")[0];
  const panel = await pedir("/admin", undefined, cookie);
  assert.equal(panel.status, 200);
  assert.match(panel.headers.get("cache-control"), /no-store/);
  assert.deepEqual((await (await pedir("/api/taller", {accion:"hoy"}, cookie)).json()).ordenes, []);
  assert.equal((await pedir("/api/taller", {accion:"altaTecnico"}, cookie)).status, 403);
  assert.match((await pedir("/api/taller", {accion:"salir"}, cookie)).headers.get("set-cookie"), /Max-Age=0|Expires=Thu, 01 Jan 1970/);
}
const vuelta = "/admin/confirmar?code=" + codigo;
const enviar = (email) => pedir("/api/taller",{accion:"enlace",datos:{email}});
assert.equal((await pedir(vuelta)).status,404);
assert.equal((await enviar(correo)).status,404);
process.env.TALLER_ACCESO = "correo-titular";
delete process.env.TALLER_CORREO;
assert.equal((await pedir("/admin/ingreso")).status,404);
process.env.TALLER_CORREO = correo;
const pantalla = await (await pedir("/admin/ingreso")).text();
assert.match(pantalla,/Recibir enlace por mail/);
assert.doesNotMatch(pantalla,/Contraseña|Código del autenticador|Perfil de prueba|demo@example/);
assert.equal((await intentar()).status,401);
assert.equal((await enviar("otro@example.invalid")).status,202);
assert.equal(envios,0);
const enviado = await enviar(" DEMO@example.invalid ");
assert.equal(enviado.status,202);
const cabecera = enviado.headers.get("set-cookie");
for (const flag of ["__Host-taller-enlace=", "Secure", "HttpOnly", "SameSite=Strict", "Path=/"])
  assert.ok(cabecera.includes(flag),flag);
const temporal = cabecera.split(";")[0];
assert.equal((await enviar(correo)).status,429);
const retorno = await pedir(vuelta);
assert.equal(retorno.headers.get("set-cookie"),null);
assert.ok(!(await retorno.text()).includes(codigo));
const accionCorreo = { accion:"confirmarEnlace", datos:{ codigo } };
assert.equal((await pedir("/api/taller",accionCorreo)).status,409);
assert.equal((await pedir("/api/taller",accionCorreo,temporal,"https://otro.invalid")).status,403);
assert.equal((await pedir(vuelta,undefined,temporal)).headers.get("set-cookie"),null);
assert.equal(canjes,0);
assert.equal((await pedir("/admin", undefined, temporal)).status,303);
for (const caso of ["otro", "inhabilitado", "titular", "repetido"]) {
  if(caso !== "repetido") canjes=0;
  uid = caso === "otro" ? crypto.randomUUID() : titular;
  autorizado = caso !== "inhabilitado";
  const resp = await pedir("/api/taller",accionCorreo,temporal);
  assert.match(resp.headers.get("cache-control"),/no-store/);
  if(caso !== "titular") {
    assert.equal(resp.headers.get("set-cookie"), null,caso);
    assert.equal(resp.status,caso==="repetido"?401:403);
  } else {
    assert.equal(resp.status,200);
    const cookies = resp.headers.get("set-cookie");
    assert.match(cookies,/__Host-taller=segundo/);
    assert.match(cookies,/SameSite=Strict/);
    assert.equal((await pedir("/admin",undefined,"__Host-taller=segundo")).status,200);
    autorizado=false;
    assert.equal((await pedir("/admin",undefined,"__Host-taller=segundo")).status,303);
  }
}
const guardar = (token, password=nueva, desde=origin)=>pedir("/api/taller",
  {accion:"guardarClave",datos:{password,email:"otro@example.invalid"}},token && "__Host-taller="+token,desde);
const aceptar = invitacion=>pedir("/api/taller",{accion:"guardarClave",datos:{password:nueva,invitacion}});
const entrar = (password,email=correo)=>pedir("/api/taller",{accion:"ingresarConClave",datos:{email,password}});
assert.equal((await guardar(enlaceNuevo)).status,404);
assert.equal((await entrar(password)).status,404);
process.env.TALLER_ACCESO="clave-titular";
const pagina=await (await pedir("/admin/ingreso")).text();
assert.match(pagina,/Crear o recuperar contraseña/);
assert.doesNotMatch(pagina,/demo@example|Código del autenticador|Perfil de prueba/);
assert.equal((await entrar(password,"otro@example.invalid")).status,401);
assert.equal(intentos,0);
assert.equal((await guardar()).status,401);
autorizado=false;
assert.equal((await guardar(enlaceNuevo)).status,401);
assert.equal((await entrar(password)).status,401);
autorizado=true;
uid=crypto.randomUUID();
assert.equal((await entrar(password)).status,401);
assert.equal((await guardar(enlaceNuevo)).status,401);
uid=titular;
assert.equal((await guardar(enlaceNuevo,nueva,"https://otro.invalid")).status,403);
assert.equal((await guardar(enlaceViejo)).status,403);
assert.equal((await guardar(porClave)).status,403);
assert.equal((await guardar(enlaceNuevo,"corta")).status,422);
assert.equal((await guardar(enlaceNuevo,"á".repeat(37))).status,422);
assert.equal((await entrar("esperar")).status,429);
assert.equal(cambios,0);
const anterior=password;
assert.equal((await guardar(enlaceNuevo)).status,200);
assert.equal(cambios,1);
assert.equal((await entrar(anterior)).status,401);
const acceso=await entrar(nueva," DEMO@example.invalid ");
assert.equal(acceso.status,200);
assert.deepEqual(await acceso.json(),{});
for(const flag of ["Secure","HttpOnly","SameSite=Strict","Max-Age=3600"])
  assert.ok(acceso.headers.get("set-cookie").includes(flag));
assert.equal((await pedir("/admin",undefined,"__Host-taller="+porClave)).status,200);
process.env.TALLER_INVITADO=invitacion;
assert.equal((await aceptar(enlaceNuevo)).status,403);
delete process.env.TALLER_INVITADO;
uid=invitado;
assert.equal((await entrar(nueva,invitacion)).status,401);
process.env.TALLER_INVITADO=invitacion;
assert.equal((await entrar(nueva,invitacion)).status,401); // Nunca aceptar un segundo titular.
rolAdmin=false;
assert.equal((await aceptar(porClave)).status,403);
assert.equal((await aceptar(enlaceViejo)).status,403);
assert.equal((await aceptar("invalido")).status,401);
assert.equal((await aceptar(enlaceNuevo)).status,200);
const invitadoActivo=await entrar(nueva,invitacion);
assert.equal(invitadoActivo.status,200);
const paseInvitado=invitadoActivo.headers.get("set-cookie").split(";")[0];
assert.equal((await pedir("/admin",undefined,paseInvitado)).status,200);
assert.equal((await pedir("/api/taller",{accion:"hoy",datos:{seccion:"inicio"}},paseInvitado)).status,200);
for(const accion of ["altaTecnico","asignar","habilitarTecnico","recibir","equipos","borrador"])
  assert.equal((await pedir("/api/taller",{accion},paseInvitado)).status,403);
assert.equal((await pedir("/api/taller",{accion:"hoy",datos:{seccion:"clientes"}},paseInvitado)).status,403);
assert.equal((await pedir("/api/trabajos",{accion:"ver"},paseInvitado)).status,403);
assert.equal((await pedir("/api/trabajos",undefined,paseInvitado)).status,403);
const directorio = () => pedir("/api/taller",{accion:"hoy",datos:{seccion:"clientes"}},paseInvitado);
adminDelegado=true;
assert.equal((await directorio()).status,200);
assert.equal((await pedir("/api/taller",{accion:"altaTecnico"},paseInvitado)).status,403);
assert.equal((await pedir("/api/taller",{accion:"habilitarTecnico"},paseInvitado)).status,403);
adminDelegado=false;
assert.equal((await directorio()).status,403);
// La sesión sigue en el navegador cuando el taller revoca al técnico.
autorizado=false;
assert.equal((await pedir("/api/taller",{accion:"hoy",datos:{seccion:"inicio"}},paseInvitado)).status,401);
assert.equal((await pedir("/admin",undefined,paseInvitado)).status,303);
autorizado=true;
delete process.env.TALLER_INVITADO;
assert.equal((await pedir("/admin",undefined,paseInvitado)).status,303);
uid=titular;
rolAdmin=true;
const previo = intentos;
controlDisponible=false;
const sinControl = await entrar(nueva);
assert.equal(sinControl.status,503);
assert.equal(sinControl.headers.get("set-cookie"),null);
assert.equal(intentos,previo);
controlDisponible=true;
const fallosClave = await Promise.all(Array.from({length: 6}, () => entrar("inválida")));
assert.deepEqual(fallosClave.map(r => r.status).sort(), [401,401,429,429,429,429]);
assert.equal(intentos - previo, 3);
const bloqueado = await entrar(nueva, " DEMO@example.invalid ");
assert.equal(bloqueado.status,429);
assert.ok(Number(bloqueado.headers.get("retry-after")) > 0);
assert.equal(bloqueado.headers.get("set-cookie"), null);
assert.equal(intentos - previo, 3);
await vencer();
assert.equal((await entrar(nueva)).status,200);
assert.deepEqual(inesperadas, []);
console.log("Netlify local · sin demo, origen, titular, MFA, enlace, reintentos, sesiones, cierre y permisos con Auth simulado OK");

if (process.argv.includes("--navegador")) {
  const {chromium}=await import("playwright");
  autorizado=true;
  const browser=await chromium.launch({channel:process.platform==="win32"?"msedge":undefined});
  try {
    const casos = process.argv.includes("--delegacion") ? [[390,true,true]] : process.argv.includes("--atajos")
      ? [[390,true]]
      : [[1366,false],[390,false],[360,true],[390,true],[768,true],[1440,true],[390,true,true]];
    for(const [w,clave,visita] of casos){
      process.env.TALLER_ACCESO=clave?"clave-titular":"correo-titular";
      password=anterior;
      const movil=w<=390;
      const ctx=await browser.newContext({baseURL:origin,viewport:{width:w,height:movil?844:768},isMobile:movil,hasTouch:movil,reducedMotion:'reduce'});
      const page=await ctx.newPage();
      envios=0;canjes=0;
      page.setDefaultTimeout(6500);
      const errores=[];
      page.on("pageerror",e=>errores.push(e.name));
      await ctx.route('**/*',async route=>{
        const req=route.request(),addr=new URL(req.url());
        if(addr.origin==='https://correo.invalid')return route.fulfill({contentType:'text/html',body:'<a href="'+origin+'/admin/confirmar?code='+codigo+'">Sign in</a>'});
        if(addr.origin!==origin)return route.abort();
        if(/^\/(brand|_astro)\/[a-zA-Z0-9_.-]+$/.test(addr.pathname))return route.fulfill({path:'dist'+addr.pathname});
        if(!['/admin','/api/taller','/admin/ingreso','/admin/confirmar'].includes(addr.pathname))return route.abort();
        const headers=await req.allHeaders();
        // El salto externo puede llegar sin cookies aunque la sesión esté en el mismo navegador.
        if (addr.pathname==='/admin/confirmar') delete headers.cookie;
        const r=await handler(new Request(addr,{method:req.method(),headers,body:req.postData()??undefined}),{ip:"127.0.0.1"});
        const hs=Object.fromEntries(r.headers);
        if(r.headers.has('set-cookie'))hs['set-cookie']=r.headers.getSetCookie().join('\n');
        if(r.status>=400)errores.push([addr.pathname,r.status]);
        return route.fulfill({status:r.status,headers:hs,body:await r.text()});
      });
      await page.goto('/admin/ingreso');
      const mail=page.getByLabel("Correo del taller");
      if(visita){
        uid=invitado;
        rolAdmin=false;
        process.env.TALLER_INVITADO=invitacion;
        await page.goto("/admin/confirmar#type=invite&access_token="+enlaceNuevo+"&refresh_token=ficticio");
        await page.getByRole("heading",{name:"Invitación al taller"}).waitFor();
        assert.equal(page.url(),origin+"/admin/confirmar");
        assert.equal(await page.evaluate(()=>sessionStorage.length+localStorage.length),0);
        assert.equal((await ctx.cookies()).length,0);
        await shot(page,"activar-invitado",w);
        await page.getByLabel("Contraseña nueva").fill(nueva);
        await page.getByLabel("Repetí la contraseña").fill(nueva);
        await page.keyboard.press("Enter");
        await page.waitForURL(origin+"/admin");
        await page.getByText("A tu cargo",{exact:true}).waitFor();
        await page.getByRole("button",{name:"Salir",exact:true}).click();
        await page.waitForURL(origin+"/admin/ingreso");
        assert.equal(envios,0);
        assert.equal(password,nueva);
        await mail.fill(invitacion);
        await page.getByLabel("Contraseña",{exact:true}).fill(password);
        await page.keyboard.press("Enter");
        await page.waitForURL(origin+"/admin");
        await page.getByRole("button",{name:"Órdenes",exact:true}).waitFor();
        assert.equal(await page.getByRole("button",{name:/Mostrador|Clientes|Equipo|Recibir equipo/i}).count(),0);
        await shot(page,"invitado",w);
        adminDelegado=true;
        await page.reload();
        const clientes=page.getByRole("button",{name:"Clientes",exact:true});
        await clientes.waitFor();
        await page.getByRole("button",{name:"Mostrador",exact:true}).waitFor();
        assert.equal(await page.getByRole("button",{name:"Equipo",exact:true}).count(),0);
        await clientes.press("Enter");
        await page.getByRole("button",{name:"Mostrador",exact:true}).press("Enter");
        await page.getByRole("button",{name:"Desde WhatsApp",exact:true}).waitFor();
        await shot(page,"administracion-delegada",w);
        adminDelegado=false;
        await page.reload();
        await page.getByText("A tu cargo",{exact:true}).waitFor();
        assert.equal(await clientes.count(),0);
        assert.deepEqual(errores,[]);
        await ctx.close();
        console.log(w,"px - técnico, administración delegada y revocación OK");
        continue;
      }
      const foco=loc=>loc.evaluate(el=>el===document.activeElement);
      const comprobar=async nombre=>{
        await shot(page,nombre,w);
        await page.addScriptTag({path:"node_modules/axe-core/axe.min.js"});
        assert.deepEqual(await page.evaluate(async ()=>(await window.axe.run()).violations.map(v=>v.id)),[]);
      };
      if(clave){
        await comprobar("ingreso-clave");
        const recuperar=page.getByRole("button",{name:"Crear o recuperar contraseña"});
        for(const control of [mail,page.getByLabel("Contraseña",{exact:true}),
          page.getByRole("button",{name:"Entrar al taller"}),recuperar]){
          await page.keyboard.press("Tab");
          assert.ok(await foco(control));
          assert.ok((await control.boundingBox()).height>=44);
        }
        if(w===390){
          await mail.fill(correo);
          const input=page.getByLabel("Contraseña",{exact:true});
          await input.fill("Inválida de prueba");
          for(let i=0;i<3;i++){
            await Promise.all([page.waitForResponse(r=>r.url()===origin+"/api/taller"),input.press("Enter")]);
            await page.getByText(i===2?/pausamos el ingreso/:/Revisá el correo y la contraseña/).waitFor();
          }
          await comprobar("ingreso-pausado");
          assert.deepEqual(errores.splice(0),[401,401,429].map(status=>["/api/taller",status]));
        }
        if(movil) await recuperar.tap();
        else await page.keyboard.press("Enter");
        assert.ok(await foco(mail));
        assert.ok(await page.locator('[name="password"]').isDisabled());
      }
      await mail.fill(correo);
      await page.getByRole('button',{name:'Recibir enlace por mail'}).click();
      await page.getByText('Revisá tu correo').waitFor();
      await page.goto('https://correo.invalid/');
      await page.getByRole('link',{name:'Sign in'}).click();
      if(clave){
        await page.getByRole("heading",{name:"Nueva contraseña"}).waitFor();
        assert.equal(page.url(),origin+"/admin/confirmar");
        await comprobar("ingreso-recuperar");
        const repetir=page.getByLabel("Repetí la contraseña");
        await page.keyboard.press("Tab");
        assert.ok(await foco(page.getByLabel("Contraseña nueva")));
        await page.keyboard.type(nueva);
        await repetir.fill("distinta");
        await page.keyboard.press("Enter");
        await page.getByText("Las contraseñas no coinciden.").waitFor();
        assert.ok(await foco(repetir));
        await repetir.fill(nueva);
        if(movil) await page.getByRole("button",{name:"Guardar y entrar"}).tap();
        else await page.keyboard.press("Enter");
        await page.waitForURL(origin+"/admin");
        assert.equal(password,nueva);
        await page.getByRole("button",{name:"Desde WhatsApp",exact:true}).waitFor({timeout:10000});
        await page.getByRole("button",{name:"Salir",exact:true}).click();
        await page.waitForURL(origin+"/admin/ingreso");
        assert.ok((await ctx.cookies()).every(c=>!c.name.startsWith("__Host-taller")));
        await mail.fill(correo);
        await page.getByLabel("Contraseña",{exact:true}).fill(nueva);
        if(movil) await page.getByRole("button",{name:"Entrar al taller"}).tap();
        else await page.keyboard.press("Enter");
        assert.equal(envios,1);
      }
      await page.waitForURL(origin+'/admin');
      await page.getByText('Mostrador',{exact:true}).first().waitFor({timeout:10000});
      await page.getByRole('button',{name:'Desde WhatsApp',exact:true}).waitFor({timeout:10000});
      assert.equal(await page.locator('.producto').count(),142);
      const cookies=await ctx.cookies();
      assert.ok(cookies.some(c=>c.name==='__Host-taller'&&c.secure&&c.httpOnly&&c.sameSite==='Strict'));
      assert.ok(cookies.every(c=>c.name!=='__Host-taller-enlace'));
      assert.deepEqual(errores,[]);
      assert.equal(await page.evaluate(()=>sessionStorage.length+localStorage.length),0);
      if (w === 390 && clave) {
        const boton = name => page.getByRole("button", { name, exact: true });
        const activar = boton("Mostrar atajos en Todo");
        const fila = page.getByRole("group", { name: "Accesos rápidos" });
        await boton("Favoritos").press("Enter");
        assert.equal(await activar.getAttribute("aria-pressed"), "false");
        await activar.press("Space");
        await boton("Todo").press("Enter");
        await fila.waitFor();
        await page.reload();
        await fila.waitFor();
        await boton("Favorito · Cambio de batería").press("Space");
        await fila.getByRole("button", { name: "Atajo · Cambio de batería" }).waitFor();
        await boton("PC de escritorio").press("Enter");
        assert.equal(await page.locator(".producto.equipo").count(), 0);
        assert.equal(await boton("Atajo · Cambio de batería").count(), 0);
        assert.equal(await boton("Cambio de vibrador").count(), 0);
        await fila.getByRole("button", { name: "Solo diagnóstico" }).press("Enter");
        await page.screenshot({ path: "privado/pruebas/atajos-netlify.png" });
        await page.setViewportSize({ width: 768, height: 844 });
        assert.equal(await fila.isVisible(), false);
        await page.setViewportSize({ width: 390, height: 844 });
        await boton("Favoritos").press("Enter");
        await activar.press("Space");
        await boton("Todo").press("Enter");
        assert.equal(await fila.count(), 0);
        assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).sort()),
          ["tubit.mostrador.atajos.v1", "tubit.mostrador.favoritos.v1"]);
        assert.deepEqual(errores, []);
        console.log("Atajos opcionales · teclado, recarga, ancho y desactivación OK");
      }
      console.log(w,clave?'px - recuperación y contraseña hasta Mostrador OK':'px - ingreso desde correo externo simulado hasta Mostrador OK');
      await ctx.close();
    }
  }finally{await browser.close()}
  assert.deepEqual(inesperadas,[]);
}
await control.close();
