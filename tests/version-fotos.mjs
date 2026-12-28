import assert from "node:assert/strict";
import sharp from "sharp";
import { open, host, output } from "./browser.mjs";

assert.equal(host, "http://127.0.0.1:4331");
const { browser, page } = await open();
const boton = (name) => page.getByRole("button", { name, exact: true });
const post = (url, data) => page.request.post(url, { headers: { Origin: host }, data });
try {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  await boton("Entrar al taller de prueba").click();
  await boton("Recibir equipo").waitFor({ timeout: 15000 });
  const cliente = "Prueba de versiones " + Date.now();
  const { id } = await (await post("/api/taller", {
    accion: "recibir",
    datos: { intento: crypto.randomUUID(), cliente, equipo: "PC ficticia", falla: "Prueba" },
  })).json();
  assert.ok(id);
  const api = (accion, extra) => post("/api/trabajos", { orden: id, accion, ...extra });
  await page.reload();
  await boton("Órdenes").click();
  await page.locator(".renglon").filter({ hasText: cliente }).click();
  await boton("Fotos y trabajo").click();
  await boton("Crear borrador de trabajo").waitFor();
  await page.locator(".fotos input[type=file]").last().setInputFiles({
    name: "prueba.jpg", mimeType: "image/jpeg",
    buffer: await sharp({ create: { width: 480, height: 300, channels: 3, background: "#06282b" } }).jpeg().toBuffer(),
  });
  await page.locator(".miniaturas img").waitFor();
  const [foto] = (await (await api("ver")).json()).fotos;
  const datos = {
    titulo: "Primera versión", servicio: "Mantenimiento", sintoma: "Ruido", intervencion: "Limpieza",
    resultado: "Prueba sin ruido", fecha: "2025-01-01", alcance: "Sólo ensayo ficticio",
    permiso: true, revisado: true, seleccion: [{ id: foto.id, alt: "Prueba", recorte: [0, 0, 90, 100] }],
  };
  const uno = await (await api("guardar", { datos })).json();
  assert.ok(uno.revision);
  await page.reload();
  await boton("Órdenes").click();
  await page.locator(".renglon").filter({ hasText: cliente }).click();
  await boton("Fotos y trabajo").click();
  const publicar = boton("Publicar trabajo");
  await publicar.waitFor();
  assert.ok(await publicar.isEnabled());
  const segunda = { ...datos, titulo: "Segunda versión" };
  const dos = await (await api("guardar", { datos: segunda, revision: uno.revision })).json();
  assert.ok(dos.revision && dos.revision !== uno.revision);
  assert.equal((await api("guardar", { datos, revision: uno.revision })).status(), 409);
  assert.equal((await api("publicar", { revision: uno.revision })).status(), 409);
  await page.locator(".miniaturas").getByText("Proceso", { exact: true }).click();
  const cargar = boton("Cargar última versión");
  await cargar.waitFor();
  assert.ok(await publicar.isDisabled());
  const titulo = page.getByLabel("Título", { exact: true });
  assert.equal(await titulo.inputValue(), datos.titulo);
  await page.screenshot({ path: output + "/version-fotos-conflicto.png" });
  await cargar.focus();
  await page.keyboard.press("Enter");
  await cargar.waitFor({ state: "hidden" });
  assert.equal(await titulo.inputValue(), segunda.titulo);
  assert.ok(await publicar.isDisabled());
  await page.getByText("Revisé el texto", { exact: false }).click();
  await boton("Guardar borrador").click();
  await page.getByText("Borrador guardado. Sigue privado.").first().waitFor();
  assert.ok(await publicar.isEnabled());
  const previa = page.locator(".fotos article");
  assert.ok((await previa.textContent()).includes(segunda.titulo));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await previa.scrollIntoViewIfNeeded();
  await page.screenshot({ path: output + "/version-fotos-previa.png" });
  assert.equal((await (await api("ver")).json()).publicado, null);
  console.log("Fotos · revisión al guardar y publicar, conflicto, recarga, teclado y vista previa OK");
} finally {
  await browser.close();
}
