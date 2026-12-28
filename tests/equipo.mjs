import { open, shot, host } from "./browser.mjs";
import assert from "node:assert/strict";
import sharp from "sharp";
assert.equal(host, "http://127.0.0.1:4331");

// Dos sesiones simultáneas. El titular y el colaborador no comparten cookies.
const { browser, page: a } = await open();
const segundo = await open();
const b = segundo.page;
const boton = (p, name) => p.getByRole("button", { name, exact: true });
const api = (p, accion, datos = {}) =>
  p.request.post("/api/taller", { headers: { Origin: host }, data: { accion, datos } });
const ok = async (promesa) => {
  const r = await promesa;
  assert.equal(r.status(), 200);
  return r.json();
};
const fallos = [];
const axe = async (p) => {
  await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  fallos.push(
    ...(await p.evaluate(async () =>
      (await window.axe.run()).violations.map((v) => [v.id, v.nodes[0].target]),
    )),
  );
};
const tecnico = "Alex Demo " + Date.now().toString().slice(-6);
const cliente = "Prueba de equipo " + Date.now().toString().slice(-7);
const crear = (nombre) =>
  ok(
    api(a, "recibir", {
      cliente: nombre,
      telefono: "0000004582",
      equipo: "PC de escritorio",
      falla: "Solo diagnóstico",
      intento: crypto.randomUUID(),
    }),
  );
try {
  for (const p of [a, b]) {
    p.on("pageerror", (e) => fallos.push(e.message));
    await p.setViewportSize({ width: 390, height: 844 });
  }
  assert.equal((await api(b, "altaTecnico", { nombre: tecnico })).status(), 401);
  await a.goto("/admin");
  await boton(a, "Entrar al taller de prueba").click();
  await boton(a, "Equipo").waitFor({ timeout: 15000 });
  const propia = await crear(cliente);
  const ajena = await crear(cliente + " B");
  await boton(a, "Equipo").click();
  await a.getByLabel("Nombre del técnico").fill(tecnico);
  await a.keyboard.press("Tab");
  assert.ok(await boton(a, "Agregar técnico").evaluate((el) => el.matches(":focus-visible")));
  await a.keyboard.press("Enter");
  await boton(a, "Pausar " + tecnico).waitFor();
  const usuario = (await ok(api(a, "hoy"))).tecnicos.find((t) => t.nombre === tecnico);
  assert.ok(usuario && !usuario.administrador);
  assert.equal((await api(a, "altaTecnico", { nombre: tecnico.toUpperCase() })).status(), 409);
  await a.reload();
  await boton(a, "Órdenes").click();
  await a.getByRole("searchbox").fill(cliente);
  const primera = a.locator(".renglon").filter({ has: a.getByText(cliente, { exact: true }) });
  await primera.click();
  const aCargo = a.getByRole("combobox", { name: "Técnico a cargo" });
  await aCargo.selectOption({ label: tecnico });
  await boton(a, "Asignar").click();
  await a.getByText("Ahora a cargo de " + tecnico + ".").waitFor();
  await shot(a, "asignada", 390);
  await boton(a, "Historial").click();
  await a.locator(".evento").filter({ hasText: tecnico }).waitFor();
  await boton(a, "Volver a órdenes").click();
  await a.getByLabel("Filtrar por técnico").selectOption(usuario.id);
  assert.equal(await a.locator(".renglon").count(), 1);
  await boton(a, "Equipo").click();
  await a.getByRole("button", { name: "1 activa Ver órdenes de " + tecnico }).waitFor();
  for (const w of [360, 390, 768, 1440]) await shot(a, "equipo", w);
  await axe(a);
  await b.goto("/admin/ingreso");
  await b.keyboard.press("Tab");
  const selector = b.getByRole("combobox", { name: "Perfil de prueba" });
  assert.ok(await selector.evaluate((el) => el.matches(":focus-visible")));
  await selector.selectOption({ label: tecnico });
  await shot(b, "perfil", 390);
  await boton(b, "Entrar al taller de prueba").click();
  await b.locator(".renglon").waitFor();
  for (const name of ["Equipo", "Mostrador", "Clientes", "Recibir equipo"])
    assert.equal(await boton(b, name).count(), 0);
  assert.deepEqual(
    (await ok(api(b, "hoy"))).ordenes.map((o) => o.id),
    [propia.id],
  );
  assert.equal((await ok(api(a, "ficha", propia))).telefono, "0000004582");
  assert.equal((await ok(api(b, "ficha", propia))).telefono, "•••• •• 4582");
  assert.equal((await ok(api(b, "hoy", { seccion: "inicio" }))).ordenes[0].telefono, "•••• •• 4582");
  for (const [accion, datos] of [
    ["ficha", ajena],
    ["estado", { ...ajena, estado: "Listo" }],
    ["altaTecnico", { nombre: "Intruso" }],
    ["asignar", { ...ajena, tecnico: usuario.id, anterior: null }],
    ["habilitarTecnico", { id: usuario.id, habilitado: false }],
    ["equipos", { clienteId: crypto.randomUUID() }],
  ])
    assert.equal((await api(b, accion, datos)).status(), 403);
  assert.equal((await api(b, "verInforme", ajena)).ok(), false);
  for (const accion of ["publicar", "retirar", "borrar"]) {
    const r = await b.request.post("/api/trabajos", {
      headers: { Origin: host },
      data: { accion, orden: propia.id },
    });
    assert.equal(r.status(), 403);
  }
  for (const w of [1440, 390]) await shot(b, "mis-ordenes", w);
  await axe(b);
  await b.locator(".renglon").click();
  assert.equal(await b.getByLabel("Técnico a cargo").count(), 0);
  await b.getByRole("combobox", { name: "Estado" }).selectOption("Pruebas");
  await boton(b, "Guardar cambios").click();
  await b.locator('.ficha .estado[data-estado="Pruebas"]').waitFor();
  await boton(b, "Fotos y trabajo").click();
  const bytes = await sharp({ create: { width: 80, height: 60, channels: 3, background: "#06282b" } })
    .jpeg()
    .toBuffer();
  await b
    .locator('input[type="file"]')
    .last()
    .setInputFiles({ buffer: bytes, name: "ficticia.jpg", mimeType: "image/jpeg" });
  const mini = b.locator(".miniaturas img").first();
  await mini.waitFor();
  const enlace = await mini.getAttribute("src");
  assert.equal((await b.request.get(enlace)).status(), 200);
  assert.equal(await boton(b, "Eliminar").count(), 0);
  await boton(b, "Crear borrador de trabajo").click();
  assert.equal(await boton(b, "Publicar trabajo").count(), 0);
  await boton(b, "Informe").click();
  await b
    .getByRole("textbox", { name: "Resultado de la revisión" })
    .fill("Se verificó la falla de prueba.");
  await boton(b, "Guardar borrador").click();
  await b.getByText("Borrador guardado en la orden.").waitFor();
  assert.match((await ok(api(a, "verInforme", propia))).borrador.resultado, /verificó/);
  const pausar = async () => {
    a.once("dialog", (d) => d.accept());
    await boton(a, "Pausar " + tecnico).click();
    await boton(a, "Reactivar " + tecnico).waitFor();
  };
  await pausar();
  assert.equal((await api(b, "ficha", propia)).status(), 401);
  assert.equal((await b.request.get(enlace)).status(), 401);
  assert.equal((await api(b, "ingresar", { modo: "prueba", perfil: usuario.id })).status(), 401);
  const ficha = await ok(api(a, "ficha", propia));
  assert.equal(ficha.tecnico, null);
  assert.equal(ficha.estado, "Pruebas");
  assert.ok(ficha.eventos.some((v) => v.responsable === tecnico));
  await boton(a, "Reactivar " + tecnico).click();
  await boton(a, "Pausar " + tecnico).waitFor();
  assert.equal((await api(b, "hoy")).status(), 401);
  await pausar();
  assert.deepEqual(fallos, []);
  console.log("Dos sesiones · alta, teclado, axe, asignación, permisos, fotos, informe y pausa OK");
} finally {
  await browser.close();
  await segundo.browser.close();
}
