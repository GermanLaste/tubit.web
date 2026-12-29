import test from "node:test";
import assert from "node:assert/strict";
import { leerFoto, leerJSON } from "../src/server/entrada.js";

function pedido(body, headers = {}) {
  return new Request("https://tubit.invalid", {
    method: "POST", duplex: "half", headers: { "content-type": "application/json", ...headers }, body,
  });
}

test("La API limita bytes aunque el tamaño no se declare o sea incorrecto", async () => {
  const json = JSON.stringify({ accion: "hoy" });
  assert.deepEqual(await leerJSON(pedido(json.padEnd(50000))), { accion: "hoy" });
  await assert.rejects(leerJSON(pedido(json.padEnd(50001))), { estado: 413 });
  await assert.rejects(leerJSON(pedido("á".repeat(25001), { "content-length": "1" })), { estado: 413 });
  await assert.rejects(leerJSON(pedido(json, { "content-length": "60000" })), { estado: 413 });
  let cancelado = false;
  const body = new ReadableStream({
    pull(controller) { controller.enqueue(new Uint8Array(4096)); },
    cancel() { cancelado = true; },
  });
  await assert.rejects(leerFoto(pedido(body), 1000), { estado: 413 });
  assert.ok(cancelado);
});

test("La API rechaza formatos inválidos sin imprimir su contenido", async () => {
  for (const cuerpo of ["", "{", "null", "[]", "{}", '{"accion":"hoy","datos":null}', new Uint8Array([255])])
    await assert.rejects(leerJSON(pedido(cuerpo)), { estado: 400, message: "Solicitud no válida" });
  await assert.rejects(leerJSON(pedido("{}", { "content-type": "text/plain" })), { estado: 415 });
  await assert.rejects(leerFoto(pedido("incompleta", { "content-type": "multipart/form-data" }), 300), { estado: 400 });
});

test("La foto del formulario conserva sus bytes y campos", async () => {
  const form = new FormData();
  form.set("orden", "prueba");
  form.set("foto", new Blob([new Uint8Array([1,2,3])]), "prueba.jpg");
  const recibida = await leerFoto(new Request("https://tubit.invalid", { method: "POST", body: form }), 3);
  assert.equal(recibida.get("orden"), "prueba");
  assert.deepEqual([...new Uint8Array(await recibida.get("foto").arrayBuffer())], [1,2,3]);
});
