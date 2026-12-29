import assert from "node:assert/strict";
import { host, open } from "./browser.mjs";

assert.equal(host, "http://127.0.0.1:4331");
const sesiones = [];
try {
  for (let i = 0; i < 2; i++) {
    const { page, browser } = await open();
    sesiones.push({ page, browser });
    await page.goto("/admin");
    await page.getByRole("button", { name: "Entrar al taller de prueba" }).click();
    await page.getByRole("button", { name: "Órdenes", exact: true }).waitFor({ timeout: 15000 });
  }
  const api = (i, accion, datos) => sesiones[i].page.request.post("/api/taller", {
    headers: { Origin: host }, data: { accion, datos },
  });
  const leer = async respuesta => {
    const r = await respuesta;
    assert.equal(r.status(), 200);
    return r.json();
  };
  const orden = await leer(api(0, "recibir", {
    cliente: "Simultáneo ficticio " + Date.now(), equipo: "PC ficticia",
    falla: "Solo diagnóstico", intento: crypto.randomUUID(),
  }));
  const ficha = i => leer(api(i, "ficha", orden));
  const antes = await Promise.all([ficha(0), ficha(1)]);
  assert.equal(antes[0].revisionEstado, 0);
  assert.equal(antes[1].revisionEstado, 0);
  const cambios = antes.map(({ revisionEstado }, i) => ({
    ...orden, revisionEstado, intento: crypto.randomUUID(),
    diagnostico: "Prueba " + i, estado: "Pruebas",
  }));
  const respuestas = await Promise.all(cambios.map((c, i) => api(i, "estado", c)));
  const estados = respuestas.map(r => r.status());
  assert.deepEqual([...estados].sort(), [200, 409]);
  const ganador = estados.indexOf(200);
  const reintento = await api(ganador, "estado", cambios[ganador]);
  assert.equal(reintento.status(), 200);
  for (const actual of await Promise.all([ficha(0), ficha(1)])) {
    assert.equal(actual.revisionEstado, 1);
    assert.equal(actual.eventos.length, antes[0].eventos.length + 1);
    assert.equal(actual.diagnostico, cambios[ganador].diagnostico);
  }
  console.log("Dos sesiones independientes · un guardado, un conflicto y un único evento tras reintentar");
} finally {
  await Promise.all(sesiones.map(s => s.browser.close()));
}
