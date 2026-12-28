import assert from "node:assert/strict";
import { host, open, shot } from "./browser.mjs";

assert.equal(host, "http://127.0.0.1:4331");
const { browser, page } = await open();
const cliente = "Máscara ficticia " + Date.now();
const telefono = "000 000 4582";
const boton = name => page.getByRole("button", { name, exact: true });
const oculto = async () => {
  await page.getByText(/•••• •• 4582/).first().waitFor();
  assert.ok(!(await page.locator("body").innerText()).includes(telefono));
};
try {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  await boton("Entrar al taller de prueba").click();
  await boton("Órdenes").waitFor({ timeout: 15000 });
  const r = await page.request.post("/api/taller", { headers: { Origin: host },
    data: { accion: "recibir", datos: {
      intento: crypto.randomUUID(), cliente, telefono, equipo: "PC de prueba", falla: "Solo diagnóstico",
    } },
  });
  assert.equal(r.status(), 200);
  await boton("Clientes").click();
  await page.getByLabel("Buscar cliente").fill(cliente);
  await page.locator(".directorio article").filter({ hasText: cliente }).waitFor();
  await oculto();
  await boton("Mostrar teléfono").press("Enter");
  await page.getByText(telefono, { exact: false }).first().waitFor();
  await page.keyboard.press("Tab");
  await oculto();
  await shot(page, "telefono-directorio", 390);
  await boton("Buscar órdenes").click();
  await page.locator(".renglon").first().waitFor();
  await oculto();
  await page.locator(".renglon").first().click();
  await page.locator(".ficha .telefonoPrivado").waitFor();
  await oculto();
  await boton("Mostrar teléfono").press("Space");
  await boton("Ocultar teléfono").waitFor();
  await page.keyboard.press("Enter");
  await oculto();
  await boton("Mostrar teléfono").press("Enter");
  await boton("Ocultar teléfono").waitFor();
  await boton("Mostrar teléfono").waitFor({ timeout: 18000 });
  await oculto();
  await boton("Mostrador").click();
  await boton("Recibir equipo").click();
  await page.getByLabel("Cliente", { exact: true }).fill(cliente);
  await page.locator(".sugerencias button").first().waitFor();
  await oculto();
  await page.locator(".sugerencias button").first().click();
  const campo = page.locator("#telefonoRecepcion");
  assert.equal(await campo.inputValue(), "•••• •• 4582");
  for (const w of [360,390,768,1440]) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({path: "privado/pruebas/telefono-editar-" + w + ".png"});
    assert.ok(await campo.evaluate(e => e.scrollWidth <= e.clientWidth + 1));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await boton("Editar teléfono").press("Enter");
  assert.equal(await campo.inputValue(), telefono);
  await campo.fill("0000000011");
  await page.keyboard.press("Tab");
  assert.equal(await campo.inputValue(), "•••• •• 0011");
  console.log("Teléfono · directorio, historial, ficha, sugerencias, edición y teclado OK");
} finally {
  await browser.close();
}
