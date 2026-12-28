import assert from "node:assert/strict";
import { host, open, output } from "./browser.mjs";

assert.equal(host, "http://127.0.0.1:4331");
const { browser, page } = await open();
const boton = name => page.getByRole("button", { name, exact: true });
const campo = name => page.getByLabel(name, { exact: true });
const cliente = "Recepción directa ficticia " + Date.now();
const verificarFoco = async nombre => {
  await page.getByRole("heading", { name: "Nueva orden" }).waitFor();
  await page.locator(".resumen [required]:focus").waitFor();
  assert.ok(await campo(nombre).evaluate(el => document.activeElement === el), nombre);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
};
const captura = async nombre => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: output + "/recepcion-directa-" + nombre + ".png", animations: "disabled" });
};

try {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  await boton("Entrar al taller de prueba").click();
  await boton("Notebook").waitFor({ timeout: 15000 });
  const respuesta = await page.request.post("/api/taller", {
    headers: { Origin: host },
    data: {
      accion: "recibir",
      datos: { cliente, equipo: "PC ficticia", falla: "Solo diagnóstico", intento: crypto.randomUUID() },
    },
  });
  assert.equal(respuesta.status(), 200);

  await boton("Órdenes").click();
  await boton("Recibir equipo").focus();
  await page.keyboard.press("Enter");
  await verificarFoco("Cliente");
  await captura("nueva-390");
  await campo("Cliente").fill("Visita de ensayo");
  await campo("Equipo").fill("PC de ensayo");
  await boton("Órdenes").click();
  await boton("Recibir equipo").click();
  await verificarFoco("Falla o pedido");
  assert.equal(await campo("Equipo").inputValue(), "PC de ensayo");
  await boton("Volver al catálogo").click();
  await boton("Notebook").waitFor();
  await boton("Recibir equipo").click();
  assert.equal(await campo("Cliente").inputValue(), "Visita de ensayo");

  await boton("Clientes").click();
  await campo("Buscar cliente").fill(cliente);
  const recibir = page.locator(".directorio article").filter({ hasText: cliente })
    .getByRole("button", { name: "Recibir", exact: true });
  page.once("dialog", dialogo => dialogo.dismiss());
  await recibir.click();
  await recibir.waitFor();
  page.once("dialog", dialogo => dialogo.accept());
  await recibir.click();
  await verificarFoco("Equipo");
  assert.equal(await campo("Cliente").inputValue(), cliente);
  assert.equal(await campo("Equipo").inputValue(), "");
  await captura("recurrente-390");

  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await boton("Órdenes").click();
    await boton("Recibir equipo").click();
    await verificarFoco("Equipo");
    assert.equal(await boton("Notebook").isVisible(), width > 760);
    assert.equal(await campo("Cliente").inputValue(), cliente);
    await captura("recurrente-" + width);
  }
  console.log("Recepción directa · órdenes, clientes, foco, edición en curso y catálogo OK");
} finally {
  await browser.close();
}
