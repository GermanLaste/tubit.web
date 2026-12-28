import assert from "node:assert/strict";
import { open, host, output } from "./browser.mjs";

assert.equal(host, "http://127.0.0.1:4331");
const { browser, page } = await open();
const cliente = "Prueba papelera " + Date.now();
const boton = name => page.getByRole("button", { name, exact: true });
const pulsar = async name => {
  await boton(name).focus();
  await page.keyboard.press("Enter");
};
async function captura(nombre) {
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: output + "/papelera-ordenes-" + nombre + ".png" });
}
async function dialogo(texto, aceptar = true) {
  const mensaje = page.waitForEvent("dialog").then(async d => {
    const mostrado = d.message();
    if (aceptar) await d.accept();
    else await d.dismiss();
    return mostrado;
  });
  await pulsar("Eliminar orden");
  assert.match(await mensaje, texto);
}
try {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  await boton("Entrar al taller de prueba").click();
  await boton("Notebook").waitFor({ timeout: 15000 });
  const res = await page.request.post("/api/taller", {
    headers: { Origin: host },
    data: { accion: "recibir", datos: {
      cliente, equipo: "Notebook de ensayo", falla: "Solo diagnóstico", intento: crypto.randomUUID(),
    } },
  });
  assert.equal(res.status(), 200);
  const { id } = await res.json();
  await pulsar("Órdenes");
  await pulsar("Actualizar órdenes");
  const fila = page.locator("#orden-" + id);
  const folio = await fila.locator(".folio").innerText();
  await page.getByRole("searchbox").fill(folio);
  await captura("lista");
  await fila.focus();
  await page.keyboard.press("Enter");
  await boton("Eliminar orden").waitFor();
  await captura("ficha");
  await dialogo(new RegExp(folio), false);
  const diagnostico = page.getByRole("textbox", { name: "Diagnóstico privado" });
  await diagnostico.fill("Conservar al restaurar");
  await dialogo(/Guardá los cambios/);
  assert.equal(await diagnostico.inputValue(), "Conservar al restaurar");
  await pulsar("Guardar cambios");
  await page.getByText("Cambios guardados", { exact: true }).waitFor();
  await dialogo(new RegExp(folio));
  await boton("Eliminar orden").waitFor({ state: "detached" });
  await fila.waitFor({ state: "detached" });
  await pulsar("Papelera");
  const restaurar = "Restaurar orden " + folio;
  await boton(restaurar).waitFor();
  await captura("telefono");
  await page.setViewportSize({ width: 1280, height: 900 });
  await captura("escritorio");
  await pulsar(restaurar);
  await page.getByText("Orden " + folio + " restaurada.", { exact: false }).waitFor();
  await boton(restaurar).waitFor({ state: "detached" });
  await pulsar("Papelera");
  await fila.click();
  assert.equal(await diagnostico.inputValue(), "Conservar al restaurar");
  await captura("restaurada");
  console.log("Papelera de órdenes, teclado, cancelación, cambios pendientes y restauración verificados.");
} finally {
  await browser.close();
}
