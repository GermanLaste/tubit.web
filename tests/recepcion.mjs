import { open, shot, output, host } from "./browser.mjs";
import assert from "node:assert/strict";
assert.equal(host, "http://127.0.0.1:4331");
const { browser, page: p } = await open();
const btn = (name) => p.getByRole("button", { name, exact: true });
const label = (name) => p.getByLabel(name, { exact: true });
const titulo = (name) => p.getByRole("heading", { name, exact: true }).waitFor();
const ejemplo = "Ejemplo " + Date.now().toString().slice(-7);
const medidas = [];
const fallos = [];
const axe = async () => {
  await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const v = await p.evaluate(async () =>
    (await window.axe.run(document.querySelector(".panel"))).violations.map((x) => [
      x.id,
      x.nodes[0].target,
    ]),
  );
  if (v.length) fallos.push(v);
};
const formato = async (name) => {
  await p.pdf({ path: output + "/" + name + ".pdf", preferCSSPageSize: true });
};
const hoy = async () => {
  await btn("Mostrador").click();
  if (p.viewportSize().width <= 760) await btn("Recibir equipo").click();
  await titulo("Nueva orden");
};
const volver = async () => {
  await btn("Volver a la orden").click();
  await btn("Volver a órdenes").click();
  await btn("Recibir equipo").waitFor();
};
const completar = async (i, largo = false) => {
  await label("Cliente").fill(ejemplo + " " + i);
  await label("Equipo").fill("PC de prueba " + i);
  await label("Falla o pedido").fill(
    largo
      ? "El equipo se apaga cuando abro un programa y vuelve a iniciar. ".repeat(12) + "FINDEPRUEBA"
      : "No da video",
  );
};
try {
  p.on("pageerror", (e) => fallos.push(e.message.slice(0, 100)));
  await p.addInitScript(() => {
    window.print = () => {
      window.impresiones = (window.impresiones || 0) + 1;
    };
  });
  const r = await p.request.get("/admin", { maxRedirects: 0 });
  assert.equal(r.status(), 303);
  assert.match(r.headers()["cache-control"], /no-store/);
  assert.equal((await p.request.get("/privado/prueba/postgres/PG_VERSION")).status(), 403);
  const api = (datos) => p.request.post("/api/taller", { headers: { Origin: host }, data: datos });
  assert.equal((await api({ accion: "hoy" })).status(), 401);
  assert.equal((await p.request.get("/api/taller")).status(), 401);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("/admin");
  await btn("Entrar al taller de prueba").click();
  await btn("Recibir equipo").waitFor({ timeout: 15000 });
  const mala = await p.request.post("/api/taller", {
    headers: { Origin: "https://example.invalid" },
    data: { accion: "hoy" },
  });
  assert.equal(mala.status(), 403);
  assert.match((await p.request.get("/admin")).headers()["cache-control"], /no-store/);
  await hoy();
  await p.keyboard.press("Tab");
  assert.ok(await label("Cliente").evaluate((e) => e.matches(":focus-visible")));
  await label("Cliente").fill(ejemplo);
  await btn("Borrador").click();
  await btn(ejemplo).waitFor();
  await p.reload();
  await btn("Órdenes").click();
  await btn(ejemplo).click();
  await titulo("Editar borrador");
  await completar(0, true);
  await p.getByLabel(/Teléfono/).fill("0000001234");
  await btn("Sin cargo").click();
  await p.locator("summary").first().click();
  await label("Archivos a preservar · privado").fill("INTERNO");
  for (const w of [360, 390, 768, 1440]) await shot(p, "recibir", w);
  await axe();
  const total = (await (await api({ accion: "hoy" })).json()).ordenes.length;
  await p.route(
    "**/api/taller",
    async (route) => {
      await route.fetch(); // perder la respuesta después de la transacción
      await route.abort();
    },
    { times: 1 },
  );
  await btn("Confirmar e imprimir").click();
  await btn("Reintentar").waitFor();
  assert.equal(await label("Cliente").inputValue(), ejemplo + " 0");
  await btn("Reintentar").click();
  await titulo("Constancia");
  const lista = await (await api({ accion: "hoy" })).json();
  assert.equal(lista.ordenes.length, total + 1);
  const orden = lista.ordenes.find((x) => x.cliente === ejemplo + " 0");
  const papel = () => p.locator(".papel").innerText();
  const texto = await papel();
  assert.ok(!texto.includes("INTERNO") && texto.includes("FINDEPRUEBA") && texto.includes("Sin cargo"));
  await formato("largo");
  await p.getByRole("combobox", { name: /Formato/ }).selectOption("a5");
  await formato("a5");
  await volver();
  await p.reload();
  await btn("Órdenes").click();
  const search = p.getByRole("searchbox");
  for (const clave of ["PC de prueba 0", "0000001234", ejemplo, "#" + orden.folio]) {
    await search.fill(clave);
    await p
      .locator(".renglon")
      .filter({ hasText: ejemplo + " 0" })
      .waitFor();
  }
  await p
    .locator(".renglon")
    .filter({ hasText: ejemplo + " 0" })
    .click();
  await p.getByRole("combobox", { name: /Estado/ }).selectOption("Listo");
  await label("Diagnóstico privado").fill("NO IMPRIMIR");
  await btn("Guardar cambios").click();
  await p.locator('.ficha .estado[data-estado="Listo"]').waitFor();
  await btn("Reimprimir").click();
  await titulo("Constancia");
  assert.equal(await papel(), texto);
  await volver();
  await hoy();
  await label("Cliente").fill(ejemplo + " 0");
  await p.locator(".sugerencias button").first().click();
  assert.equal(await p.getByLabel(/Teléfono/).inputValue(), "•••• •• 1234");
  await btn("Editar teléfono").press("Enter");
  assert.equal(await p.getByLabel(/Teléfono/).inputValue(), "0000001234");
  await p.keyboard.press("Tab");
  assert.equal(await p.getByLabel(/Teléfono/).inputValue(), "•••• •• 1234");
  await p.getByRole("combobox", { name: "Equipos anteriores" }).selectOption("PC de prueba 0");
  assert.equal(await label("Equipo").inputValue(), "PC de prueba 0");
  assert.equal(await label("Falla o pedido").inputValue(), "");
  assert.equal(await label("Costo de revisión en ARS").inputValue(), "");
  await label("Equipo").fill("PC blanca");
  await label("Falla o pedido").fill("No inicia");
  await btn("Confirmar e imprimir").click();
  await titulo("Constancia");
  await p.waitForFunction(() => window.impresiones > 0);
  assert.ok((await papel()).includes("A acordar"));
  await formato("normal");
  await volver();
  await p.setViewportSize({ width: 360, height: 800 });
  for (let i = 1; i <= 10; i++) {
    const t = Date.now();
    await hoy();
    await completar(i);
    await btn("Confirmar e imprimir").evaluate((el) => {
      el.click();
      el.click();
    });
    await titulo("Constancia");
    medidas.push(Date.now() - t);
    await volver();
  }
  medidas.sort((a, b) => a - b);
  console.log("10 altas móviles automatizadas, mediana en ms", (medidas[4] + medidas[5]) / 2);
  assert.equal((await (await api({ accion: "hoy" })).json()).ordenes.length, total + 12);
  await axe();
  for (const w of [360, 390, 768, 1440]) await shot(p, "hoy", w);
  await btn("Salir").click();
  await p.waitForURL("**/admin/ingreso");
  assert.equal((await api({ accion: "ficha", datos: { id: orden.id } })).status(), 401);
  assert.deepEqual(fallos, []);
  console.log(
    "Acceso, origen, teclado, axe, borrador, pérdida de respuesta, reimpresión, búsqueda y doble toque OK",
  );
} finally {
  await browser.close();
}
