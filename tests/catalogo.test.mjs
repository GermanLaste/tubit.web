import test from "node:test";
import assert from "node:assert/strict";
import { buscarOpciones, opciones, rubrosPara } from "../src/components/taller/catalogo.js";
import { coincide } from "../src/components/taller/util.js";

const ids = (...filtros) => buscarOpciones(...filtros).map((opcion) => opcion[2]);

test("la búsqueda compartida solo une cifras separadas con tres o más dígitos", () => {
  assert.ok(coincide("00 (12) 34-56", "2-34"));
  assert.ok(!coincide("00 (12) 34-56", "23"));
  assert.ok(!coincide("00 (12) 34-56", "abc234"));
});

test("el mostrador normaliza tildes y espacios y busca términos cortos completos", () => {
  assert.deepEqual(buscarOpciones("todo", "  ", []), opciones);
  assert.deepEqual(ids("todo", "  CáMBIo   dE   DÍSCO ", []), ["cambiarDisco"]);
  assert.deepEqual(ids("equipo", "telefono", []), ["android", "iphone"]);
  assert.deepEqual(ids("equipo", "no", []), []); // «Notebook» no lleva la palabra «no».
  assert.deepEqual(ids("todo", "agregar ram", []), ["ram"]);
  assert.deepEqual(ids("todo", "220", []), ["cable"]);
});

test("los sinónimos de equipo filtran por compatibilidad al combinar palabras", () => {
  assert.ok(ids("servicio", "iphone pantalla", []).includes("moduloCel"));
  assert.ok(!ids("servicio", "macbook pantalla", []).includes("moduloCel"));
  assert.ok(ids("servicio", "macbook disco", [], "", "Discos y RAM").includes("cambiarDisco"));
  assert.ok(!rubrosPara("celular").includes("Discos y RAM"));
});

test("los favoritos conservan el orden del catálogo al filtrar por familia y rubro", () => {
  const favoritos = ["ssd", "ram", "moduloCel", "cambiarDisco", "limpieza"];
  assert.deepEqual(ids("favoritos", "", favoritos, "notebook", "Discos y RAM"), ["cambiarDisco", "ram", "ssd"]);
  assert.deepEqual(ids("favoritos", "ram", favoritos, "celular"), []);
});
