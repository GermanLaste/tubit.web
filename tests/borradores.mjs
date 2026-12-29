import assert from "node:assert/strict";
import { host, open, output } from "./browser.mjs";

assert.equal(host, "http://127.0.0.1:4331");
const { browser, page: a } = await open();
const cliente = "Borrador ficticio " + Date.now();
const boton = (p, name) => p.getByRole("button", { name, exact: true });
const campo = (p, name) => p.getByLabel(name, { exact: true });
const activar = async (p, name) => {
  await boton(p, name).focus();
  await p.keyboard.press("Enter");
};
const captura = async (p, nombre) => {
  await p.evaluate(() => document.fonts.ready);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.screenshot({ path: output + "/borrador-" + nombre + "-390.png", animations: "disabled" });
};
const abrir = async p => {
  await activar(p, cliente);
  await p.getByRole("heading", { name: "Editar borrador" }).waitFor();
};

try {
  await a.setViewportSize({ width: 390, height: 844 });
  await a.goto("/admin");
  await boton(a, "Entrar al taller de prueba").click();
  await boton(a, "Notebook").waitFor({ timeout: 15000 });
  await activar(a, "Órdenes");
  await activar(a, "Recibir equipo");
  await campo(a, "Cliente").fill(cliente);
  await campo(a, "Equipo").fill("PC ficticia");
  await activar(a, "Solo diagnóstico");
  await activar(a, "Borrador");
  await boton(a, cliente).waitFor();
  const b = await browser.newPage({ baseURL: host, reducedMotion: "reduce" });
  await b.route("**/*", route => new URL(route.request().url()).origin === host ? route.continue() : route.abort());
  b.setDefaultTimeout(8000);
  await b.setViewportSize({ width: 390, height: 844 });
  await b.goto(host + "/admin");
  await boton(b, "Entrar al taller de prueba").click();
  await boton(b, "Notebook").waitFor({ timeout: 15000 });
  await activar(b, "Órdenes");
  await abrir(b);
  await abrir(a);
  for (const width of [360, 390]) {
    await b.setViewportSize({ width, height: 844 });
    await b.evaluate(() => document.fonts.ready);
    assert.ok(await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.equal(await b.locator(".tituloOrden .botonChat").evaluate(el => {
      const texto = document.createRange();
      texto.selectNodeContents(el.lastChild);
      return texto.getClientRects().length;
    }), 1, "WhatsApp debe leerse en una línea");
  }
  await campo(a, "Accesorios").fill("Cable");
  await activar(a, "Borrador");
  await boton(a, cliente).waitFor();
  const fila = boton(a, cliente).locator("..");
  await fila.getByText(/Guardado .*v2/).waitFor();
  await boton(a, cliente).focus();
  await captura(a, "vigente");

  await campo(b, "Accesorios").fill("Mouse");
  for (const nombre of ["Borrador", "Confirmar e imprimir"]) {
    await activar(b, nombre);
    const aviso = b.getByRole("alert").filter({ hasText: "Este borrador cambió" });
    await aviso.waitFor();
    await b.locator(".error:focus").waitFor();
    assert.equal(await campo(b, "Accesorios").inputValue(), "Mouse");
    await captura(b, "conflicto");
    b.once("dialog", d => d.dismiss());
    await activar(b, "Descartar mi edición");
    assert.equal(await campo(b, "Accesorios").inputValue(), "Mouse");
  }
  b.once("dialog", d => d.accept());
  await activar(b, "Descartar mi edición");
  await abrir(b);
  assert.equal(await campo(b, "Accesorios").inputValue(), "Cable");
  await activar(b, "Órdenes");
  b.once("dialog", d => d.accept());
  await activar(b, "Eliminar borrador de " + cliente);
  await boton(b, cliente).waitFor({ state: "detached" });
  console.log("Borradores · dos pestañas, guardar, confirmar, foco, cancelar y descartar sin pisar cambios OK");
} finally {
  await browser.close();
}
