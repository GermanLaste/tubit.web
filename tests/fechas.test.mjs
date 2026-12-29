import test from "node:test";
import assert from "node:assert/strict";
import { dia, fecha, fechaCorta, hoy } from "../src/components/taller/util.js";

test("La ficha, la constancia y el historial respetan el cambio de día en Buenos Aires", () => {
  const timeZone = "America/Argentina/Buenos_Aires";
  for (const instante of ["2026-01-01T02:59:00Z", "2026-01-01T03:00:00Z", "fecha inválida"]) {
    const valor = new Date(instante);
    const corta = { timeZone, dateStyle: "short" };
    assert.equal(fechaCorta(instante), valor.toLocaleString("es-AR", corta));
    assert.equal(fecha(instante), valor.toLocaleString("es-AR", { ...corta, timeStyle: "short" }));
  }
  assert.equal(dia("2026-01-01"), "jueves, 1 de enero");
  assert.equal(hoy(), new Date().toLocaleDateString("sv-SE", { timeZone }));
});
