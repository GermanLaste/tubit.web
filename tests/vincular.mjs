import assert from "node:assert/strict";
import { once } from "node:events";
import { vincular } from "../scripts/vincular.mjs";
import { open, shot } from "./browser.mjs";

const uid = crypto.randomUUID();
const url = "https://xxxxxxxxxxxxxxxxxxxx.supabase.co";
const key = "sb_publishable_simulada";
assert.throws(() => vincular({url, key: "sb_secret_rechazada", uid}, 0));
const server = vincular({url, key, uid}, 0);
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
const { browser, page } = await open();
try {
  assert.equal((await fetch(base + "/privado/conexion.json")).status, 404);
  assert.equal((await fetch(base, {method:"POST"})).status, 403);
  let actor = crypto.randomUUID();
  const factor = crypto.randomUUID();
  let altas = 0;
  const fallas = [];
  const token = () => ({
    access_token:"local", refresh_token:"prueba", expires_in:3600,
    token_type:"bearer", user:{id:actor, factors:[]},
  });
  page.on("pageerror", err => fallas.push(err.name));
  await page.route(base + "/**", (route) => route.continue());
  await page.route(url + "/**", async (route) => {
    const req = route.request(), path = new URL(req.url()).pathname;
    const responder = (json, status = 200) =>
      route.fulfill({status, headers:{"Access-Control-Allow-Origin":base}, json});
    if (path === "/auth/v1/token") return responder(token());
    if (path === "/auth/v1/logout") return responder({});
    if (path === "/auth/v1/factors") {
      altas++;
      return responder({id:factor, type:"totp", totp:{
        secret: "SOLODEMOSTRACION",
        qr_code:'<svg xmlns="http://www.w3.org/2000/svg" width="210" height="210"><rect width="210" height="210" fill="#ffffff"/><text x="26" y="109">Ejemplo de prueba</text></svg>',
      }});
    }
    if (path.endsWith("/challenge")) return responder({id:"prueba"});
    if (path.endsWith("/verify")) return req.postDataJSON().code === "123456"
      ? responder(token()) : responder({message:"código inválido"}, 422);
    fallas.push(path);
    await route.abort();
  });
  await page.goto(base);
  const boton = page.getByRole("button");
  await page.keyboard.press("Tab");
  const foco = () => page.evaluate(() => document.activeElement.id);
  assert.equal(await foco(), "correo");
  await shot(page,"vincular-cuenta",390);
  await shot(page,"vincular-cuenta",1280);
  await page.fill("#correo","prueba@example.invalid");
  await page.fill("#clave","ficticia");
  await boton.click();
  await page.getByText(/Revisá el correo/).waitFor();
  assert.equal(altas,0);
  actor = uid;
  await page.fill("#clave","ficticia");
  await boton.click();
  await page.locator("#codigo").waitFor();
  assert.equal(await foco(),"codigo");
  await page.locator("#qr").evaluate(img => img.decode());
  await shot(page,"vincular-autenticador",390);
  assert.equal(await page.locator("#manual").textContent(), "");
  await page.locator("summary").click();
  await page.getByText("SOLODEMOSTRACION").waitFor();
  await page.locator("summary").click();
  await page.waitForFunction(() => !document.getElementById("manual").textContent);
  await page.fill("#codigo","000000");
  await boton.click();
  await page.getByText(/Esperá a que cambie/).waitFor();
  await page.fill("#codigo","123456");
  await page.keyboard.press("Enter");
  await page.getByText(/Ya podés cerrar/).waitFor();
  assert.equal(await page.locator("#qr").getAttribute("src"), null);
  assert.equal(await page.locator("#manual").textContent(), "");
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length),0);
  assert.equal(altas,1);
  assert.deepEqual(fallas,[]);
  console.log("Vinculación local simulada · titular, código, foco, celular y PC OK");
} finally {
  await browser.close();
  server.close();
}
