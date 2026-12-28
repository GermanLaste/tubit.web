import assert from "node:assert/strict";
import { host, open, output } from "./browser.mjs";

assert.equal(host, "http://127.0.0.1:4331");
const { browser, page } = await open();
const boton = name => page.getByRole("button", { name, exact: true });
const encabezado = name => page.getByRole("heading", { name, exact: true });
const busqueda = page.getByRole("searchbox");
const tecnico = page.getByLabel("Filtrar por técnico");
const diagnostico = page.getByLabel("Diagnóstico privado");
const lote = "Recorrido ficticio " + Date.now();
const cliente = lote + " A";
const fila = page.locator(".renglon").filter({ hasText: cliente });

async function activar(elemento) {
  await elemento.focus();
  await page.keyboard.press("Enter");
}
async function verificarPanel() {
  assert.equal(page.url(), host + "/admin", "El recorrido debe seguir dentro del taller");
  const estado = await page.evaluate(() => JSON.stringify(history.state));
  assert.ok(!estado.includes(lote), "La búsqueda y el nombre deben quedar fuera del historial");
}
async function captura(nombre) {
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: output + "/navegacion-" + nombre + "-390.png", animations: "disabled" });
}
async function comprobarLista() {
  await encabezado("Órdenes").waitFor();
  await verificarPanel();
  assert.equal(await busqueda.inputValue(), lote);
  assert.equal(await tecnico.inputValue(), "sin");
  await fila.waitFor();
}
try {
  const errores = [];
  page.on("pageerror", e => errores.push(e.message));
  await page.addInitScript(() => { window.print = () => {}; });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  await activar(boton("Entrar al taller de prueba"));
  await boton("Notebook").waitFor({ timeout: 15000 });
  for (const letra of "ABCDEFGHIJ") {
    const respuesta = await page.request.post("/api/taller", {
      headers: { Origin: host },
      data: {
        accion: "recibir",
        datos: {
          cliente: lote + " " + letra, equipo: "PC ficticia", falla: "Solo diagnóstico",
          intento: crypto.randomUUID(),
        },
      },
    });
    assert.equal(respuesta.status(), 200);
  }

  // Reproducir el acceso desde la web pública con sesión iniciada.
  await page.goto("/");
  await page.goto("/admin");
  await boton("Notebook").waitFor();
  await activar(boton("Órdenes"));
  await busqueda.fill(lote);
  await tecnico.selectOption("sin");
  await page.getByText("Buscando órdenes cerradas…").waitFor({ state: "hidden" });
  await fila.focus();
  await page.waitForFunction(() => scrollY > 0);
  const posicion = await page.evaluate(() => scrollY);
  await page.keyboard.press("Enter");
  await diagnostico.waitFor();
  await verificarPanel();
  await page.goBack();
  await comprobarLista();
  await page.waitForFunction(y => Math.abs(scrollY - y) <= 1, posicion);
  assert.ok(await fila.evaluate(el => document.activeElement === el));
  await captura("lista");
  await page.goBack();
  await boton("Notebook").waitFor();
  await verificarPanel();
  await page.goForward();
  await comprobarLista();
  await page.goForward();
  await diagnostico.waitFor();
  await verificarPanel();

  // Cancelar Atrás debe dejar otro Atrás disponible, sin perder lo escrito.
  await diagnostico.fill("Texto ficticio pendiente");
  await page.goBack();
  await boton("Seguir editando").waitFor();
  await captura("edicion");
  await page.keyboard.press("Escape");
  await boton("Seguir editando").waitFor({ state: "hidden" });
  assert.equal(await diagnostico.inputValue(), "Texto ficticio pendiente");
  await page.goBack();
  await activar(boton("Guardar y salir"));
  await comprobarLista();
  await page.goForward();
  await diagnostico.waitFor();
  assert.equal(await diagnostico.inputValue(), "Texto ficticio pendiente");
  await activar(boton("Reimprimir"));
  await encabezado("Constancia").waitFor();
  assert.ok((await page.locator(".copia").first().innerText()).includes(cliente));
  await page.goBack();
  await diagnostico.waitFor();
  await verificarPanel();
  assert.equal(await diagnostico.inputValue(), "Texto ficticio pendiente");
  await page.goBack();
  await comprobarLista();

  await activar(boton("Clientes"));
  await page.getByLabel("Buscar cliente").fill(cliente);
  const tarjeta = page.locator(".directorio article").filter({ hasText: cliente });
  await activar(tarjeta.getByRole("button", { name: "Buscar órdenes" }));
  await encabezado("Historial de órdenes").waitFor();
  await activar(fila);
  await diagnostico.waitFor();
  await page.goBack();
  await encabezado("Historial de órdenes").waitFor();
  await fila.waitFor();
  await verificarPanel();
  await page.goBack();
  await tarjeta.waitFor();
  assert.equal(await busqueda.inputValue(), cliente);
  await captura("clientes");
  await page.goBack();
  await comprobarLista();
  await page.goBack();
  await boton("Notebook").waitFor();
  await activar(boton("Recibir equipo"));
  const campoCliente = page.getByLabel("Cliente", { exact: true });
  await campoCliente.fill("Nueva recepción ficticia");
  await page.goBack();
  await boton("Notebook").waitFor();
  await verificarPanel();
  await page.goForward();
  await campoCliente.waitFor();
  assert.equal(await campoCliente.inputValue(), "Nueva recepción ficticia");
  assert.deepEqual(errores, []);
  console.log("Navegación · Atrás y Adelante, filtros, posición, edición y clientes OK");
} finally {
  await browser.close();
}
