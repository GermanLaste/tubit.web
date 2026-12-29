import assert from "node:assert/strict";
import { open, host, output } from "./browser.mjs";

assert.equal(host, "http://127.0.0.1:4331");
const { browser, page } = await open();
const boton = name => page.getByRole("button", { name, exact: true });
const campo = name => page.getByLabel(name, { exact: true });
const foto = name => page.screenshot({ path: output + "/atajos-" + name + ".png", animations: "disabled" });
const clave = Date.now();
const tiempos = [[], []];
try {
  await page.addInitScript(() => { window.print = () => {}; });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  await boton("Entrar al taller de prueba").click();
  await boton("Favorito · Sin imagen").waitFor({ timeout: 15000 });
  await boton("Favorito · Sin imagen").focus();
  await page.keyboard.press("Space");
  await page.reload();
  await boton("PC de escritorio").waitFor();
  await foto("sin-fila");
  assert.equal(await boton("Atajo · Sin imagen").count(), 0);

  // Pares alternados para repartir la carga. Sólo se mide desde la elección de PC.
  for (let i = 0; i < 20; i++) {
    if (i) await boton("Mostrador").click();
    const variante = i % 2;
    if (i) {
      await boton("Favoritos").click();
      await boton("Mostrar atajos en Todo").focus();
      await page.keyboard.press("Space");
      await boton("Todo").click();
      if (i === 1) {
        await page.reload();
        await boton("Atajo · Sin imagen").waitFor();
        await foto("fila");
      }
    }
    await boton("PC de escritorio").waitFor();
    const inicio = performance.now();
    await page.locator(".producto").filter({ hasText: "PC de escritorio" }).click();
    if (!variante) {
      await page.locator(".soloFavoritos").click();
      await page.locator(".producto").filter({ hasText: "Sin imagen" }).click();
    } else {
      await page.locator(".atajosCatalogo button").filter({ hasText: "Sin imagen" }).click();
    }
    await page.locator(".accionesMovil .principal").click();
    await campo("Cliente").fill("Prueba de atajos " + clave + " " + i);
    assert.equal(await campo("Equipo").inputValue(), "PC de escritorio");
    assert.equal(await campo("Falla o pedido").inputValue(), "Sin imagen");
    await boton("Confirmar e imprimir").click();
    await page.getByRole("heading", { name: "Constancia", exact: true }).waitFor();
    tiempos[variante].push(Math.round(performance.now() - inicio));
    await boton("Volver a la orden").click();
    await boton("Volver a órdenes").click();
  }
  for (const [indice, serie] of tiempos.entries()) {
    serie.sort((a, b) => a - b);
    console.log(indice ? "Atajos" : "Favoritos", "· 10 altas de prueba, mediana en ms", (serie[4] + serie[5]) / 2);
  }
  await boton("Mostrador").click();
  await boton("Solo diagnóstico").focus();
  await page.keyboard.press("Space");
  await boton("PC de escritorio").click();
  await boton("Atajo · Sin imagen").focus();
  await page.keyboard.press("Enter");
  await foto("seleccion");
  await boton("Servicios para PC").focus();
  await page.keyboard.press("Enter");
  await boton("Cambio de fuente").waitFor();
  assert.equal(await boton("Cambio de batería").count(), 0);
  assert.equal(await campo("Cambiar equipo").inputValue(), "pc");
  assert.ok(await boton("Servicios").evaluate(el => el === document.activeElement));
  await boton("Limpiar filtros").click();
  assert.equal(await page.locator(".producto.equipo").count(), 0);
  assert.equal(await boton("Cambio de batería").count(), 0);
  assert.equal(await boton("Cambio de fuente").count(), 1);
  await boton("Recibir equipo").click();
  assert.equal(await campo("Falla o pedido").inputValue(), "Solo diagnóstico, Sin imagen");
  await boton("Volver al catálogo").click();
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.equal(await boton("Servicios para PC").isVisible(), width <= 760);
  }
} finally {
  await browser.close();
}
