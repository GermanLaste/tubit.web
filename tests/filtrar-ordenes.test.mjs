import assert from "node:assert/strict";
import test from "node:test";
import { agruparOrdenes, buscarOrdenes, unirOrdenes } from "../src/components/taller/filtrarOrdenes.js";

const hoy = "2026-02-03";
const lista = { id: "a", folio: 1, estado: "Listo", tecnico: "t", contacto: hoy, equipo: "PC Ágil" };
const pendiente = { id: "b", folio: 10, estado: "Recibido", contacto: "2026-02-04" };
const cerrada = { id: "c", folio: 11, estado: "Entregado", contacto: "2026-02-01" };

test("Los filtros respetan el técnico, las fechas y los totales del archivo paginado", () => {
  const inicio = { ordenes: [lista, pendiente], cerradas: { t: 3, sin: 8 } };
  const todos = agruparOrdenes(inicio, "", hoy);
  assert.deepEqual(todos.cantidades, { Activas: 2, Contactar: 1, Listas: 1, Cerradas: 11 });
  assert.deepEqual(todos.grupos.Contactar, [lista]);
  const sinTecnico = agruparOrdenes(inicio, "sin", hoy);
  assert.deepEqual(sinTecnico.asignadas, [pendiente]);
  assert.deepEqual(sinTecnico.cantidades, { Activas: 1, Contactar: 0, Listas: 0, Cerradas: 8 });
});

test("El listado completo separa las cerradas aunque tengan contacto vencido", () => {
  const { grupos } = agruparOrdenes({ ordenes: [lista, cerrada] }, "", hoy);
  assert.deepEqual(grupos.Cerradas, [cerrada]);
  assert.deepEqual(grupos.Contactar, [lista]);
});

test("La búsqueda por folio es exacta y una orden recién cerrada aparece una sola vez", () => {
  const filas = [lista, pendiente];
  assert.deepEqual(buscarOrdenes(filas, "#1"), [lista]);
  assert.deepEqual(buscarOrdenes(filas, "agil"), [lista]);
  assert.deepEqual(unirOrdenes(filas, [{ ...lista, estado: "Entregado" }, cerrada]), [...filas, cerrada]);
});
