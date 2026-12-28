import assert from "node:assert/strict";
import { open, host, output } from "./browser.mjs";

assert.equal(host, "http://127.0.0.1:4331");
const { browser, page } = await open();
const boton = name => page.getByRole("button", { name, exact: true });
const consulta = page.getByRole("searchbox");
async function api(accion, datos, status = 200) {
  const r = await page.request.post("/api/taller", {
    headers: { Origin: host }, data: { accion, datos },
  });
  assert.equal(r.status(), status);
  return r.json();
}
async function capturas(vista) {
  await page.evaluate(() => document.fonts.ready);
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: output + "/rendimiento-despues-" + vista + "-" + width + ".png" });
  }
}
try {
  const errores = [];
  page.on("pageerror", e => errores.push(e.message));
  await page.addInitScript(() => { window.print = () => {}; });
  await page.goto("/admin");
  await boton("Entrar al taller de prueba").click();
  await boton("Notebook").waitFor({ timeout: 15000 });
  const sufijo = Date.now();
  const cliente = "Paginación ficticia " + sufijo;
  const orden = await api("recibir", {
    cliente, equipo: "PC de prueba", falla: "Reimpresión de prueba", intento: crypto.randomUUID(),
  });
  const { constancia, revisionEstado } = await api("ficha", orden);
  await api("estado", { ...orden, estado: "Entregado", intento: crypto.randomUUID(), revisionEstado });
  for (const datos of [
    { seccion: "otro" }, { seccion: "cerradas", responsable: {} },
    { seccion: "clientes", cursor: { nombre: 8 } }, { seccion: "cerradas", cursor: { folio: -1 } },
    { seccion: "inicio", consulta: "a".repeat(281) },
  ]) await api("hoy", datos, 422);
  const inicio = await api("hoy", { seccion: "inicio" });
  assert.equal(inicio.clientes.length, 0);
  assert.ok(inicio.cerradas && !inicio.ordenes.some(o => o.id === orden.id));

  await page.reload();
  await boton("Órdenes").focus();
  await page.keyboard.press("Enter");
  await consulta.waitFor();
  await page.keyboard.press("Tab");
  assert.ok(await boton("Recibir equipo").evaluate(el => el === document.activeElement));
  await capturas("Órdenes");
  const fila = page.locator(".renglon").filter({ hasText: cliente });
  await boton("Cerradas").click();
  await fila.waitFor();
  await boton("Activas").click();
  await fila.waitFor({ state: "hidden" });
  // Un fallo del historial no debe ocultar las activas ni simular una búsqueda vacía.
  await page.route("**/api/taller", route => route.abort(), { times: 1 });
  await consulta.fill("#1");
  await boton("Reintentar búsqueda").click();
  await page.getByText("Buscando órdenes cerradas…").waitFor({ state: "hidden" });
  const exactas = await page.locator(".renglon .folio").allTextContents();
  assert.ok(exactas.every(folio => folio === "#1") && exactas.length <= 1);
  if (inicio.ordenes.some(o => o.folio === 1) || (await api("hoy", { seccion: "cerradas", consulta: "#1" })).filas.length)
    assert.deepEqual(exactas, ["#1"]);
  await consulta.fill("#" + constancia.folio);
  await fila.focus();
  await page.keyboard.press("Enter");
  await boton("Reimprimir").click();
  await page.locator(".copia").first().waitFor();
  assert.ok((await page.locator(".copia").first().textContent()).includes(cliente));
  await boton("Volver a la orden").click();
  await boton("Clientes").focus();
  await page.keyboard.press("Enter");
  await page.locator(".directorio article").first().waitFor();
  await page.keyboard.press("Tab");
  assert.ok(await consulta.evaluate(el => el === document.activeElement));
  await capturas("Clientes");
  if (await boton("Ver más clientes").count()) {
    assert.equal(await page.locator(".directorio article").count(), 50);
    await boton("Ver más clientes").click();
    await page.locator(".directorio article").nth(50).waitFor();
  }
  await consulta.fill("paginacion ficticia " + sufijo);
  const tarjeta = page.locator(".directorio article").filter({ hasText: cliente });
  await tarjeta.getByRole("button", { name: "Buscar órdenes" }).click();
  await fila.waitFor();
  assert.deepEqual(errores, []);
  console.log("Inicio, búsqueda de cerradas, reimpresión, directorio, validación y teclado OK");
} finally {
  await browser.close();
}
