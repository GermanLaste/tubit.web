import { open, output, host } from "./browser.mjs";
import assert from "node:assert/strict";
assert.equal(host, "http://127.0.0.1:4331");
const { browser, page } = await open();
const boton = (name) => page.getByRole("button", { name, exact: true });
const campo = (name) => page.getByLabel(name, { exact: true });
const errores = [];
const anchos = [360, 390, 768, 1024, 1280, 1440];
async function captura(nombre, width) {
  const height = width === 1280 ? 720 : width === 1440 ? 900 : 844;
  await page.setViewportSize({ width, height });
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  await page.screenshot({ path: output + "/" + nombre + "-" + width + ".png", animations: "disabled" });
}
async function accesibilidad() {
  const v = await page.evaluate(async () =>
    (await window.axe.run(document.querySelector(".panel"))).violations.map((x) => [
      x.id,
      x.nodes[0].target,
    ]),
  );
  errores.push(...v);
}
try {
  page.on("pageerror", (e) => errores.push(e.message));
  await page.goto("/admin");
  await boton("Entrar al taller de prueba").click();
  await boton("PC gamer").waitFor({ timeout: 15000 });
  assert.equal(await page.locator(".producto").count(), 142);
  await boton("Favorito · PC gamer").click();
  await boton("Favorito · Se reinicia").click();
  await boton("Favorito · Pendrive").click();
  await page.reload();
  await boton("Favoritos").click();
  assert.equal(await page.locator(".producto").count(), 3);
  assert.equal(await campo("Equipo").inputValue(), "");
  assert.equal(await campo("Falla o pedido").inputValue(), "");
  await captura("favoritos", 390);
  await boton("Todo").click();
  await campo("Buscar en el catálogo").fill("se tilda");
  await boton("Se congela").waitFor();
  await campo("Buscar en el catálogo").fill("no prende");
  await boton("No enciende").waitFor();
  await campo("Buscar en el catálogo").fill("");
  await boton("Accesorios").click();
  assert.equal(await page.locator(".producto").count(), 30);
  await captura("accesorios", 360);
  await boton("Todo").click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  await accesibilidad();
  for (const width of anchos) {
    await captura("mostrador", width);
    const alturas = await page
      .locator(".catalogo .filtros button")
      .evaluateAll((botones) => botones.map((b) => b.getBoundingClientRect().height));
    assert.ok(
      alturas.every((h) => h >= 44 && h <= 46),
      "Filtros táctiles en una línea a " + width,
    );
    if (width > 760) {
      const caja = await boton("Confirmar e imprimir").boundingBox();
      assert.ok(caja.y + caja.height <= page.viewportSize().height, "Impresión a la vista en " + width);
    }
  }
  await boton("Equipos").click();
  assert.equal(await page.locator(".producto").count(), 16);
  await boton("PC gamer").focus();
  await page.keyboard.press("Space");
  assert.equal(await campo("Equipo").inputValue(), "PC gamer");
  await boton("Fallas").click();
  assert.equal(await page.locator(".producto").count(), 20);
  assert.equal(await boton("No carga la batería").count(), 0);
  await captura("fallas", 1440);
  await boton("Sin imagen").click();
  await boton("No enciende").click();
  await boton("No enciende").click();
  assert.equal(await campo("Falla o pedido").inputValue(), "Sin imagen");
  await boton("Todo").click();
  await campo("Buscar en el catálogo").fill("cable");
  assert.equal(await page.locator(".producto").count(), 4);
  assert.equal(await boton("Cable Lightning").count(), 0);
  await boton("Cable HDMI").click();
  await boton("Todo").click();
  await boton("Teclado").click();
  page.once("dialog", (d) => d.dismiss());
  await boton("Sin accesorios").click();
  assert.equal(await campo("Accesorios").inputValue(), "Cable HDMI, Teclado");
  page.once("dialog", (d) => d.accept());
  await boton("Sin accesorios").click();
  assert.equal(await campo("Accesorios").inputValue(), "Ninguno");
  await boton("Cable HDMI").click();
  await boton("Teclado").click();
  await campo("Cliente").fill("Ejemplo ficticio");
  await campo("Falla o pedido").fill("Sin imagen, incluso al reiniciar");
  assert.equal(await campo("Accesorios").inputValue(), "Cable HDMI, Teclado");
  await campo("Costo de revisión en ARS").fill("0");
  await campo("Costo de revisión en ARS").blur();
  await page.evaluate(() => window.scrollTo(0, 0));
  await captura("seleccion", 1440);
  await boton("Clientes").click();
  await campo("Buscar cliente").fill("Ejemplo");
  await captura("clientes", 390);
  await boton("Mostrador").click();
  await boton("Recibir equipo").click();
  assert.equal(await campo("Cliente").inputValue(), "Ejemplo ficticio");
  assert.equal(await campo("Falla o pedido").inputValue(), "Sin imagen, incluso al reiniciar");
  await captura("detalle", 390);
  await page.locator("summary").first().click();
  await boton("Rayones").click();
  await boton("Tapa floja").click();
  await boton("Documentos").click();
  await boton("Escritorio").click();
  assert.equal(await campo("Daños visibles").inputValue(), "Rayones, Tapa floja");
  assert.equal(await campo("Archivos a preservar · privado").inputValue(), "Documentos, Escritorio");
  await boton("Mañana").click();
  assert.ok(await campo("Próximo contacto").inputValue());
  await boton("Mañana").click();
  assert.equal(await campo("Próximo contacto").inputValue(), "");
  await page.locator("summary").first().click();
  await accesibilidad();
  await boton("Volver al catálogo").click();
  await boton("Mouse").click();
  await boton("Recibir equipo").click();
  assert.equal(await campo("Accesorios").inputValue(), "Cable HDMI, Teclado, Mouse");
  await boton("Órdenes").click();
  await boton("Contactar").click();
  await boton("Activas").click();
  await accesibilidad();
  if (await page.locator(".renglon").count()) {
    await page.locator(".renglon").first().click();
    await boton("Guardar cambios").waitFor();
    await captura("orden", 390);
    await captura("orden", 1440);
    await accesibilidad();
    await boton("Historial").click();
    await page.locator(".evento").first().waitFor();
    await boton("Fotos y trabajo").click();
    await boton("Tomar foto").waitFor();
    await accesibilidad();
  }
  assert.deepEqual(errores, []);
  console.log("Catálogo, filtros, selección, edición, navegación, teclado, axe y anchos OK");
} finally {
  await browser.close();
}
