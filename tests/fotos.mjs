import { open, host, shot } from "./browser.mjs";
import assert from "node:assert/strict";
import sharp from "sharp";
assert.equal(host, "http://127.0.0.1:4331");
const { browser, page } = await open();
const btn = (name) => page.getByRole("button", { name, exact: true });
const campo = (name) => page.getByLabel(name, { exact: true });
const entrada = await sharp({ create: { width: 480, height: 300, channels: 3, background: "#06282b" } })
  .withMetadata({ orientation: 6 })
  .jpeg()
  .toBuffer();
const foto = { buffer: entrada, mimeType: "image/jpeg", name: "prueba.jpg" };
const post = (url, data) => page.request.post(url, { headers: { Origin: host }, data });
const visita = async (path) => fetch(host + path);
const publico = async () => await (await visita("/api/galeria")).json();
let id;
try {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  await btn("Entrar al taller de prueba").click();
  await btn("Recibir equipo").waitFor({ timeout: 15000 });
  const r = await post("/api/taller", {
    accion: "recibir",
    datos: {
      intento: crypto.randomUUID(),
      cliente: "Privado " + Date.now(),
      equipo: "Equipo ficticio",
      falla: "Falla privada",
    },
  });
  assert.equal(r.status(), 200);
  id = (await r.json()).id;
  const api = (accion, extra) => post("/api/trabajos", { orden: id, accion, ...extra });
  await page.reload();
  await btn("Órdenes").click();
  await page.locator(".renglon").filter({ hasText: "Equipo ficticio" }).first().click();
  await btn("Fotos y trabajo").click();
  await btn("Crear borrador de trabajo").waitFor();
  const input = page.locator("input[type=file]").last();
  await input.setInputFiles({ ...foto, buffer: Buffer.from("imagen inválida") });
  await btn("Reintentar foto").waitFor();
  await btn("Quitar").click();
  await input.setInputFiles([foto, foto]);
  await page.getByText("La foto ya estaba en esta orden.").first().waitFor();
  await page.locator(".miniaturas img").first().waitFor();
  const datos = await (await api("ver")).json();
  assert.equal(datos.fotos.length, 1);
  const f = datos.fotos[0];
  const url = "/api/trabajos?pase=" + f.pase;
  assert.equal((await visita(url)).status, 401);
  assert.equal((await visita(url + "&original")).status, 401);
  assert.equal((await page.request.get("/api/trabajos?pase=expirado")).status(), 410);
  const thumb = await sharp(await (await page.request.get(url)).body()).metadata();
  assert.equal(thumb.height, 480);
  assert.equal(thumb.width, 300);
  assert.equal(thumb.exif, undefined);
  await page.locator(".miniaturas").getByText("Resultado", { exact: true }).click();
  await page.locator(".miniaturas button[aria-pressed=true]").filter({ hasText: "Resultado" }).waitFor();
  await btn("Crear borrador de trabajo").click();
  await page.getByText("Incluir foto 1 en el trabajo").click();
  await campo("Texto alternativo 1").fill("Rectángulo de prueba");
  await page.locator("input[type=range]").first().press("ArrowRight");
  const titulo = "Muestra local " + Date.now().toString().slice(-4);
  await campo("Título").fill(titulo);
  await page.getByRole("combobox", { name: /Servicio/ }).selectOption("Mantenimiento");
  await campo("Síntoma general").fill("Ruido");
  await campo("Intervención").fill("Limpieza");
  await campo("Resultado verificable").fill("Prueba sin ruido");
  await btn("Guardar borrador").click();
  await page.getByText("Borrador guardado. Sigue privado.").first().waitFor();
  assert.ok(!(await publico()).some((x) => x.titulo === titulo));
  assert.ok(!(await (await visita("/trabajos")).text()).includes(titulo));
  const draft = await (await api("ver")).json();
  assert.equal((await api("publicar", { revision: draft.revision })).status(), 422);
  await page.reload();
  await btn("Órdenes").click();
  await page.locator(".renglon").filter({ hasText: "Equipo ficticio" }).first().click();
  await btn("Fotos y trabajo").click();
  await campo("Título").waitFor();
  assert.equal(await campo("Título").inputValue(), titulo);
  await campo("Fecha del permiso").fill("2025-01-01");
  await campo("Alcance del permiso").fill("Sólo para el ensayo privado");
  await page.getByText("Tengo permiso", { exact: false }).click();
  await page.getByText("Revisé el texto", { exact: false }).click();
  await shot(page, "trabajo", 390);
  await btn("Guardar borrador").click();
  page.on("dialog", (d) => d.accept());
  await btn("Publicar trabajo").click();
  await btn("Retirar publicación").waitFor();
  const trabajo = (await publico()).find((x) => x.titulo === titulo);
  assert.deepEqual(Object.keys(trabajo).sort(), [
    "imagenes",
    "intervencion",
    "resultado",
    "servicio",
    "sintoma",
    "titulo",
  ]);
  assert.doesNotMatch(JSON.stringify(trabajo), /Privado|ensayo|Falla privada/);
  assert.ok(!JSON.stringify(trabajo).includes(id));
  const publica = "/api/galeria?imagen=" + trabajo.imagenes[0].id;
  const bytes = await (await visita(publica)).arrayBuffer();
  const meta = await sharp(Buffer.from(bytes)).metadata();
  assert.equal(meta.width, 297);
  assert.equal(meta.exif, undefined);
  const otra = await browser.newPage();
  for (const path of ["/", "/trabajos"]) {
    await otra.goto(host + path);
    await otra.getByText(titulo, { exact: true }).waitFor({ timeout: 5000 });
    await shot(otra, path === "/" ? "caso" : "galeria", 390);
  }
  await btn("Retirar publicación").click();
  await btn("Guardar borrador").waitFor();
  assert.equal((await visita(publica)).status, 404);
  assert.ok(!(await publico()).some((x) => x.titulo === titulo));
  await page.getByText("Incluir foto 1 en el trabajo").click();
  await btn("Guardar borrador").click();
  await page.getByText("Borrador guardado. Sigue privado.").first().waitFor();
  await btn("Eliminar").click();
  await page.locator(".miniaturas img").waitFor({ state: "detached" });
  assert.equal((await page.request.get(url)).status(), 404);
  await otra.route("**/api/galeria", (r) => r.abort());
  await otra.goto(host + "/");
  await otra.locator("#mensaje").fill("Prueba sin galería");
  assert.equal(
    new URL(await otra.locator("#enviar").getAttribute("href")).searchParams.get("text"),
    "Prueba sin galería",
  );
  console.log(
    "Privacidad, formato, duplicado, orientación, borrador, permiso, recorte, retiro y consulta OK",
  );
} finally {
  if (id) await post("/api/trabajos", { orden: id, accion: "retirar" });
  await browser.close();
}
