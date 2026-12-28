import assert from "node:assert/strict";
import { open, host, output } from "./browser.mjs";

assert.equal(host, "http://127.0.0.1:4331");
const { browser, page } = await open();
const boton = name => page.getByRole("button", { name, exact: true });
const api = async (accion, datos) => {
  const r = await page.request.post("/api/taller", {
    headers: { Origin: host }, data: { accion, datos },
  });
  assert.equal(r.status(), 200);
  return r.json();
};
try {
  const cliente = "Seguimiento ficticio " + Date.now();
  await page.goto("/admin");
  await boton("Entrar al taller de prueba").click();
  await boton("Órdenes").waitFor({ timeout: 15000 });
  const orden = await api("recibir", {
    cliente, equipo: "PC ficticia", falla: "Prueba", intento: crypto.randomUUID(),
  });
  const leer = () => api("ficha", orden);
  assert.equal((await leer()).revisionEstado, 0, "Reiniciá el servidor de pruebas para aplicar 011");
  await page.reload();
  await boton("Órdenes").click();
  await page.getByRole("searchbox").fill(cliente);
  await page.locator(".renglon").filter({ hasText: cliente }).click();
  const texto = page.getByLabel("Diagnóstico privado");
  await texto.fill("Diagnóstico ficticio");
  await page.keyboard.press("Tab");
  assert.ok(await boton("Guardar cambios").evaluate(el => el === document.activeElement));
  await page.evaluate(() => document.fonts.ready);
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.equal(await page.locator(".clienteFicha .estado").evaluate(el => {
      const texto = document.createRange();
      texto.selectNodeContents(el);
      return texto.getClientRects().length;
    }), 1, "El estado Recibido debe entrar en una línea");
    await page.screenshot({ path: output + "/estado-despues-" + width + ".png" });
  }

  await page.route("**/api/taller", async route => {
    await route.fetch();
    await route.abort();
  }, { times: 1 });
  await page.keyboard.press("Enter");
  await boton("Reintentar").waitFor();
  const guardada = await leer();
  assert.equal(guardada.revisionEstado, 1);
  await boton("Reintentar").click();
  await page.locator("main[aria-busy=false]").waitFor();
  assert.equal(await page.getByRole("alert").count(), 0);
  assert.deepEqual(await leer(), guardada);

  // Un segundo dispositivo guarda mientras el primero edita la misma revisión.
  await page.setViewportSize({ width: 390, height: 844 });
  await texto.fill("Texto pendiente de comparar");
  await api("estado", {
    ...orden, estado: "Listo", diagnostico: "Otro dispositivo",
    revisionEstado: guardada.revisionEstado, intento: crypto.randomUUID(),
  });
  await boton("Guardar cambios").click();
  const alerta = page.getByRole("alert");
  await page.getByText(/La ficha cambió/).waitFor();
  assert.ok(await alerta.evaluate(el => el === document.activeElement));
  assert.equal(await boton("Reintentar").count(), 0);
  assert.equal(await texto.inputValue(), "Texto pendiente de comparar");
  const final = await leer();
  assert.equal(final.revisionEstado, 2);
  assert.equal(final.diagnostico, "Otro dispositivo");
  await page.screenshot({ path: output + "/estado-conflicto-390.png" });
  console.log("Seguimiento · respuesta perdida, reintento, edición en conflicto y foco OK");
} finally {
  await browser.close();
}
