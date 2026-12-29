import assert from "node:assert/strict";
import { open, host, output } from "./browser.mjs";
import { opciones, buscarOpciones } from "../src/components/taller/catalogo.js";

assert.equal(host, "http://127.0.0.1:4331");
const ids = (q) => buscarOpciones("todo", q, []).map((o) => o[2]);
assert.deepEqual(ids("agregar ram"), ["ram"]);
assert.ok(ids("iphone pantalla").includes("moduloCel"));
assert.ok(ids("macbook disco").includes("cambiarDisco"));
assert.ok(!ids("cambio de disco").includes("cambiarRam"));
assert.ok(ids("no carga").includes("nocarga"));

const ejemplo = {
  equipo: "notebook", modelo: "Lenovo IdeaPad",
  fallas: [{id:"lento", cita:"Está lenta"}, {id:"fan", cita:"Levanta temperatura"}],
  servicios: [{id:"ram", cita:"sumale memoria"}, {id:"limpieza", cita:"limpiala"}],
  accesorios: [{id:"cargador", cita:"te dejo el cargador"}],
  detalle: "Ampliar a 16 GB", preservar:["Fotos"], dudas:["¿Qué capacidad tiene ahora?"],
};
const json = JSON.stringify(ejemplo);
const { browser, page } = await open();
const boton = (name) => page.getByRole("button",{name,exact:true});
const campo = (name) => page.getByLabel(name,{exact:true});
const fallos = [];
async function captura(nombre) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const dialogo = page.getByRole("dialog");
  if (await dialogo.isVisible()) {
    assert.ok(await dialogo.evaluate(e => e.scrollWidth <= e.clientWidth));
    const avisos = await page.evaluate(async () => (await window.axe.run(document.querySelector("dialog")))
      .violations.map(v => [v.id, v.nodes[0].target]));
    assert.deepEqual(avisos,[]);
  }
  await page.screenshot({path:output + "/" + nombre + "-" + page.viewportSize().width + ".png", animations:"disabled"});
}
try {
  page.on("pageerror",e=>fallos.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {value:{writeText:async t=>{window.copiado=t}}});
  });
  await page.goto("/admin");
  await boton("Entrar al taller de prueba").click();
  await boton("Notebook").waitFor({timeout:15000});
  await page.addScriptTag({path:"node_modules/axe-core/axe.min.js"});
  await campo("Cliente").fill("Cliente ficticio local");
  await campo("Costo de revisión en ARS").fill("990");
  const pedidos = [];
  page.on("request",r=>{ if(r.method()==="POST") pedidos.push(new URL(r.url()).pathname); });
  await boton("Desde WhatsApp").click();
  await boton("Copiar prompt").click();
  const prompt = await page.evaluate(()=>window.copiado);
  for (const [,texto,id] of opciones) assert.ok(prompt.includes(id+"="+texto));
  assert.ok(!prompt.includes("Cliente ficticio local"));
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({state:"hidden"});
  assert.ok(await boton("Desde WhatsApp").evaluate(e=>e===document.activeElement));
  await page.setViewportSize({width:390,height:844});
  await campo("Tarjetas por fila").selectOption("3");
  await captura("catalogo-nuevo");
  await boton("Desde WhatsApp").click();
  await captura("chat-prompt");
  const respuesta = campo("2. Pegá el JSON de ChatGPT");
  await respuesta.fill('{"costo":"0"}');
  await boton("Revisar sugerencias").click();
  await page.getByText(/campos fuera/).waitFor();
  await respuesta.fill("Texto suelto");
  await boton("Revisar sugerencias").click();
  await page.getByText(/Pegá sólo la respuesta/).waitFor();
  // Formato anterior. Un preparativo sin servicio no debe terminar impreso por defecto.
  await respuesta.fill(JSON.stringify({equipo:"pc", detalle:"Respaldo pendiente.", dudas:["¿Traés las piezas?"]}));
  await boton("Revisar sugerencias").click();
  assert.equal(await campo("Respaldo pendiente.").isChecked(),false);
  await boton("Aplicar a la orden (1)").waitFor();
  await boton("Volver").click();
  await respuesta.fill('{"coordinacion":"retiro"}');
  await boton("Revisar sugerencias").click();
  await boton("Entendido").click();
  await boton("Desde WhatsApp").click();
  const ingreso = prompt.split("\n").find(linea=>linea.startsWith("{") && linea.includes('"coordinacion":"ingreso"'));
  await respuesta.fill(ingreso);
  await boton("Revisar sugerencias").focus();
  await page.keyboard.press("Enter");
  await page.getByText(/Quiere coordinar cuándo dejar/).waitFor();
  await page.getByText(/Ya tiene el disco y la memoria/).waitFor();
  assert.equal(await page.getByRole("dialog").getByRole("checkbox").count(),1);
  await page.evaluate(()=>document.fonts.ready);
  for(const width of [360,390,768,1440]){
    await page.setViewportSize({width,height:844});
    await captura("chat-coordinacion");
  }
  await boton("Aplicar a la orden (1)").focus();
  await page.keyboard.press("Enter");
  assert.equal(await campo("Equipo").inputValue(),"PC de escritorio");
  for(const nombre of ["Falla o pedido","Accesorios","Archivos a preservar · privado"])
    assert.equal(await campo(nombre).inputValue(),"");
  await campo("Equipo").fill("");
  await page.setViewportSize({width:390,height:844});
  await boton("Desde WhatsApp").click();
  await respuesta.fill("```json\n"+json+"\n```");
  await boton("Revisar sugerencias").click();
  await campo("Está lenta").uncheck();
  await campo("Ampliar a 16 GB").check();
  await captura("chat-revision");
  await boton("Aplicar a la orden (7)").click();
  assert.equal(await campo("Equipo").inputValue(),"Notebook · Lenovo IdeaPad");
  assert.equal(await campo("Falla o pedido").inputValue(),"Se recalienta, Agregar RAM, Limpieza interna, Ampliar a 16 GB");
  assert.equal(await campo("Accesorios").inputValue(),"Cargador");
  assert.equal(await campo("Cliente").inputValue(),"Cliente ficticio local");
  assert.equal(await campo("Costo de revisión en ARS").inputValue(),"990");
  await boton("Volver al catálogo").click();
  assert.equal(await campo("Cambiar equipo").inputValue(),"notebook");
  assert.equal(await page.locator(".producto.equipo").count(),0);
  for(const nombre of ["Agregar RAM","Limpieza interna","Se recalienta","Cargador"])
    assert.equal(await boton(nombre).getAttribute("aria-pressed"),"true");
  assert.equal(await boton("Está lenta").getAttribute("aria-pressed"),"false");
  await boton("Se recalienta").click();
  await boton("Sin imagen").click();
  await boton("Recibir equipo").click();
  assert.equal(await campo("Falla o pedido").inputValue(),"Agregar RAM, Limpieza interna, Ampliar a 16 GB, Sin imagen");
  await boton("Desde WhatsApp").click();
  assert.equal(await respuesta.inputValue(),"");
  await page.locator('input[type="file"]').setInputFiles({
    name:"ejemplo.json",mimeType:"application/json",buffer:Buffer.from('{"equipo":"iphone","servicios":[{"id":"bateria","cita":"cambiar batería"}]}')
  });
  await boton("Revisar sugerencias").click();
  assert.equal(await campo("iPhone").isChecked(),false);
  await boton("Cerrar sin aplicar").click();
  assert.equal(await campo("Equipo").inputValue(),"Notebook · Lenovo IdeaPad");
  await page.setViewportSize({width:1440,height:900});
  await campo("Tarjetas por fila").selectOption("6");
  await captura("catalogo-nuevo");
  assert.deepEqual(pedidos,[]);
  assert.deepEqual(fallos,[]);
  console.log("WhatsApp · prompt local, revisión, archivo, edición, foco, axe y cero envíos OK");
} finally { await browser.close(); }
