import assert from "node:assert/strict";
import { host, open, output } from "./browser.mjs";
import { opciones } from "../src/components/taller/catalogo.js";

assert.equal(host, "http://127.0.0.1:4331");
assert.equal(new Set(opciones.map(([, , id]) => id)).size, opciones.length, "IDs de favoritos únicos");
const { browser, page } = await open();
const boton = (name) => page.getByRole("button", { name, exact: true });
const campo = (name) => page.getByLabel(name, { exact: true });
const familia = campo("Tipo de equipo");
const rubro = campo("Rubro de servicio");
const filas = campo("Tarjetas por fila");
const motivo = campo("Falla o pedido");
const cliente = "Ejemplo catálogo " + Date.now().toString().slice(-7);
const fallos = [];
const verColumnas = async (columnas) => {
  await page.waitForFunction((n) => {
    const grid = document.querySelector(".productos");
    return grid && getComputedStyle(grid).gridTemplateColumns.split(" ").length === n;
  }, columnas);
  assert.equal(await filas.inputValue(), String(columnas));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), page.viewportSize().width);
  const minimos = await page.locator(".producto, .estrella, .porFila, .refinar select").evaluateAll((botones) =>
    botones.every((el) => {
      const { width, height } = el.getBoundingClientRect();
      return width >= 44 && height >= 44;
    }),
  );
  assert.ok(minimos, "Tarjetas, favoritos y selectores de al menos 44 × 44 px");
};
try {
  page.on("pageerror", (e) => fallos.push(e.message));
  await page.addInitScript(() => { window.print = () => { window.impresiones = (window.impresiones || 0) + 1; }; });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin");
  await boton("Entrar al taller de prueba").click();
  await boton("Notebook").waitFor({ timeout: 15000 });
  await filas.selectOption("6");
  await verColumnas(6);
  await boton("Favorito · Agregar RAM").click();
  await boton("Favorito · Cambio de batería").click();
  await page.reload();
  await boton("Notebook").waitFor();
  await verColumnas(6);
  await boton("Favoritos").click();
  await familia.selectOption("celular");
  assert.equal(await boton("Agregar RAM").count(), 0);
  assert.equal(await boton("Cambio de batería").getAttribute("aria-pressed"), "false");
  await boton("Limpiar filtros").click();
  assert.equal(await motivo.inputValue(), "");

  // La fila se ajusta en el teléfono y recupera la preferencia en la computadora.
  await page.setViewportSize({ width: 360, height: 844 });
  await verColumnas(3);
  await page.setViewportSize({ width: 1440, height: 900 });
  await verColumnas(6);
  await page.setViewportSize({ width: 390, height: 844 });
  await verColumnas(3);
  await filas.selectOption("2");
  await verColumnas(2);
  await filas.selectOption("3");
  await verColumnas(3);
  await campo("Buscar en el catálogo").fill("escritorio");
  await boton("PC de escritorio").press("Enter");
  const cambiarEquipo = campo("Cambiar equipo");
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Cambiar equipo");
  assert.equal(await campo("Buscar en el catálogo").inputValue(), "");
  assert.equal(await page.locator(".producto.equipo").count(), 0);
  for (const nombre of ["Equipos", "Cambio de flex de pantalla", "Cambio de vibrador", "Cargador", "No carga la batería"])
    assert.equal(await boton(nombre).count(), 0, nombre);
  await boton("Favoritos").click();
  assert.equal(await boton("Agregar RAM").count(), 1);
  assert.equal(await boton("Cambio de batería").count(), 0);
  await cambiarEquipo.selectOption("notebook");
  await boton("Cambio de flex de pantalla").waitFor();
  await cambiarEquipo.selectOption("");
  assert.equal(await page.locator(".producto.equipo").count(), 16);
  await boton("Celular Android").click();
  assert.equal(await cambiarEquipo.inputValue(), "android");
  await rubro.selectOption({ label: "Energía y carga" });
  assert.equal(await boton("Servicios").getAttribute("aria-pressed"), "true");
  assert.equal(await boton("Cambio de fuente").count(), 0);
  await boton("Cambio de batería").click();
  await boton("Reparación de pin de carga").click();
  await boton("Fallas").click();
  await boton("Carga intermitente").click();
  await boton("Recibir equipo").click();
  assert.equal(await campo("Equipo").inputValue(), "Celular Android");
  assert.equal(await motivo.inputValue(), "Cambio de batería, Reparación de pin de carga, Carga intermitente");
  page.once("dialog", (d) => d.accept());
  await boton("Vaciar orden").click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await verColumnas(3);
  await filas.selectOption("6");
  await verColumnas(6);
  assert.equal(await motivo.inputValue(), "");

  await familia.selectOption("notebook");
  await boton("Notebook").click();
  await boton("Solo diagnóstico").click();
  await rubro.selectOption({ label: "Discos y RAM" });
  await boton("Agregar RAM").focus();
  await page.keyboard.press("Space");
  await boton("Cambio de disco").click();
  await rubro.selectOption({ label: "Mantenimiento" });
  await boton("Limpieza interna").click();
  await boton("Accesorios").click();
  await boton("Cargador").click();
  const pedido = "Diagnóstico, Agregar RAM, Cambio de disco, Limpieza interna";
  assert.equal(await motivo.inputValue(), pedido);
  await boton("Limpiar filtros").click();
  await boton("Está lenta").click();
  await boton("Está lenta").click();
  assert.equal(await motivo.inputValue(), pedido);
  assert.equal(await campo("Accesorios").inputValue(), "Cargador");
  assert.equal(await campo("Costo de revisión en ARS").inputValue(), "");
  await campo("Cliente").fill(cliente);
  await boton("Confirmar e imprimir").click();
  await page.waitForFunction(() => window.impresiones === 1);
  assert.equal(await page.getByRole("combobox", { name: /Formato/ }).inputValue(), "a4");
  assert.equal(await page.locator(".papel .hoja").count(), 1);
  const copias = await page.locator(".papel .copia").evaluateAll((items) => items.map((el) => el.innerText));
  assert.equal(copias.length, 2);
  for (const copia of copias) {
    for (const dato of [cliente, "Notebook", pedido, "Cargador", "A acordar"])
      assert.ok(copia.includes(dato), "Falta en la copia " + dato);
    assert.ok(!copia.includes("Está lenta") && !copia.includes("Celular Android"));
  }
  await page.pdf({ path: output + "/catalogo-a4.pdf", preferCSSPageSize: true });
  assert.deepEqual(fallos, []);
  console.log("Catálogo · equipo, servicios, rubro, favoritos, tarjetas por fila, edición y dos copias A4 OK");
} finally {
  await browser.close();
}
