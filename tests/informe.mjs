import { open, shot, output, host } from "./browser.mjs";
import assert from "node:assert/strict";

assert.equal(host, "http://127.0.0.1:4331");
const { browser, page: p } = await open();
const boton = (name) => p.getByRole("button", { name, exact: true });
const campo = (name) => p.getByLabel(name, { exact: true });
const titular = (name) => p.getByRole("heading", { name, level: 1, exact: true }).waitFor();
const errores = [];
const api = (accion, datos) =>
  p.request.post("/api/taller", {
    headers: { Origin: host },
    data: { accion, datos },
  });
const papel = p.locator(".diagnosticoA4");
const axe = async () => {
  await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const problemas = await p.evaluate(async () =>
    (await window.axe.run(document.querySelector(".panel"))).violations.map((x) => [
      x.id,
      x.nodes[0].target,
    ]),
  );
  errores.push(...problemas);
};
const pdf = async (nombre) => p.pdf({ path: output + "/" + nombre + ".pdf", preferCSSPageSize: true });
try {
  p.on("pageerror", (e) => errores.push(e.message));
  await p.addInitScript(() => {
    window.impresiones = 0;
    window.print = () => window.impresiones++;
  });
  for (const accion of ["verInforme", "guardarInforme", "emitirInforme"]) {
    assert.equal((await api(accion, {})).status(), 401);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("/admin");
  await boton("Entrar al taller de prueba").click();
  await boton("Recibir equipo").click({ timeout: 15000 });
  await campo("Cliente").fill("Cliente de ejemplo");
  await campo("Equipo").fill("PC de escritorio · Gabinete negro");
  await boton("Solo diagnóstico").click();
  assert.equal(await campo("Falla declarada").inputValue(), "Solo diagnóstico");
  await campo("Falla declarada").fill("Solo diagnóstico, se apaga al jugar");
  await boton("Solo diagnóstico").click();
  assert.equal(await campo("Falla declarada").inputValue(), "se apaga al jugar");
  await boton("Solo diagnóstico").click();
  await shot(p, "solo-diagnostico", 390);
  await boton("Confirmar e imprimir").click();
  await titular("Constancia");
  await p.waitForFunction(() => window.impresiones === 1);
  assert.match(await p.locator(".papel").innerText(), /Solo diagnóstico/);
  await boton("Volver a la orden").click();
  const nro = (await p.locator(".ficha h2").first().innerText()).split("#")[1];
  const orden = (await (await api("hoy")).json()).ordenes.find((o) => String(o.folio) === nro);
  const { id } = orden;
  const ver = async () => (await api("verInforme", { id })).json();
  assert.equal(
    (
      await api("emitirInforme", {
        id,
        intento: crypto.randomUUID(),
        revision: 0,
        pruebas: "",
        resultado: "   ",
        recomendacion: "",
      })
    ).status(),
    422,
  );
  await campo("Diagnóstico privado").fill("INTERNO · referencia de prueba");
  await boton("Guardar cambios").click();
  await p.locator("main[aria-busy=false]").waitFor();
  await boton("Informe").focus();
  await p.keyboard.press("Enter");
  await titular("Informe de diagnóstico");
  await p.waitForSelector(".informe h1:focus");
  await p.keyboard.press("Tab");
  assert.ok(await boton("Volver a la orden").evaluate((el) => el.matches(":focus-visible")));
  await boton("Vista previa").click();
  const resultado = p.getByRole("textbox", { name: "Resultado de la revisión" });
  assert.ok(await resultado.evaluate((el) => el.matches(":focus")));
  const pruebas = p.locator('[name="pruebas"]');
  await pruebas.fill(
    "Revisé el ventilador del procesador y controlé la temperatura con la PC en reposo y durante una prueba de carga.",
  );
  await boton("Guardar borrador").click();
  await p.getByText("Borrador guardado en la orden.").waitFor();
  await p.reload();
  const reabrir = async () => {
    await boton("Órdenes").click();
    await p.getByRole("searchbox").fill("#" + nro);
    await p
      .locator(".renglon")
      .filter({ has: p.getByText("#" + nro, { exact: true }) })
      .click();
    await boton("Informe").click();
  };
  await reabrir();
  assert.match(await pruebas.inputValue(), /temperatura/);
  assert.equal(await resultado.inputValue(), "");
  await resultado.fill(
    "El ventilador del procesador se detuvo dos veces durante la prueba. En ambos casos, la temperatura subió rápidamente y la PC se apagó.\n\nNo observé apagados mientras el ventilador funcionaba.",
  );
  await p
    .locator('[name="recomendacion"]')
    .fill(
      "Recomiendo reemplazar el ventilador y repetir la prueba de carga antes de volver a usar la PC para jugar.",
    );
  p.once("dialog", (dialog) => dialog.dismiss());
  await boton("Mostrador").click();
  await titular("Informe de diagnóstico");
  for (const w of [360, 390, 768, 1024, 1440]) await shot(p, "redaccion", w);
  await axe();
  await boton("Vista previa").click();
  await titular("Vista previa");
  assert.doesNotMatch(await papel.innerText(), /INTERNO|Solo diagnóstico|se apaga al jugar/);
  assert.equal(await p.locator(".papel").count(), 0);
  assert.equal((await ver()).versiones.length, 0);
  await shot(p, "previa-informe", 360);
  await boton("Editar").click();
  assert.match(await resultado.inputValue(), /se detuvo dos veces/);
  await boton("Vista previa").click();
  await p.route(
    "**/api/taller",
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  await boton("Emitir e imprimir A4").click();
  await boton("Reintentar").waitFor();
  assert.equal(await p.evaluate(() => window.impresiones), 0);
  await boton("Reintentar").click();
  await p.waitForFunction(() => window.impresiones === 1);
  assert.equal((await ver()).versiones.length, 1);
  await titular("Informe emitido");
  const original = await papel.innerText();
  assert.doesNotMatch(original, /INTERNO|Solo diagnóstico|se apaga al jugar|Borrador/);
  assert.match(original, /se detuvo dos veces/);
  await pdf("informe");
  await axe();
  for (const w of [360, 390, 768, 1440]) await shot(p, "emitido", w);
  await boton("Nueva versión").click();
  const largo =
    "Hice una segunda prueba de encendido. La PC completó el arranque y registré la temperatura.\n";
  await resultado.fill(largo.repeat(48) + "A".repeat(345) + " FINDELRESULTADO");
  await p.locator('[name="recomendacion"]').fill(largo.repeat(25) + " FINDELINFORME");
  await boton("Vista previa").click();
  await boton("Emitir e imprimir A4").evaluate((el) => {
    el.click();
    el.click();
  });
  await p.waitForFunction(() => window.impresiones === 2);
  assert.match(await papel.innerText(), /FINDELINFORME/);
  await pdf("informe-largo");
  assert.equal((await ver()).versiones.length, 2);
  await p.reload();
  await reabrir();
  await titular("Informe emitido");
  await campo("Versión del informe").selectOption("1");
  assert.equal(await papel.innerText(), original);
  await boton("Reimprimir A4").click();
  await p.waitForFunction(() => window.impresiones === 1);
  assert.equal((await ver()).versiones.length, 2);
  await boton("Volver a la orden").click();
  assert.match(await p.getByRole("textbox", { name: "Diagnóstico privado" }).inputValue(), /INTERNO/);
  await boton("Reimprimir").click();
  await titular("Constancia");
  assert.doesNotMatch(await p.locator(".papel").innerText(), /INTERNO|se detuvo dos veces/);
  await boton("Salir").click();
  await p.waitForURL("**/admin/ingreso");
  assert.equal((await api("verInforme", { id })).status(), 401);
  assert.deepEqual(errores, []);
  console.log(
    "Informe A4 · ingreso, teclado, privacidad, borrador, reintento, versiones, reimpresión y axe OK",
  );
} finally {
  await browser.close();
}
