import test from "node:test";
import assert from "node:assert/strict";
import { buscarOpciones, equipos, opciones, rubrosPara } from "../src/components/taller/catalogo.js";
import { coincide } from "../src/components/taller/util.js";

const ids = (...filtros) => buscarOpciones(...filtros).map((opcion) => opcion[2]);

test("Un equipo elegido acota búsqueda, rubros y favoritos sin ofrecer otros equipos", () => {
  for (const equipo of equipos) {
    const visibles = buscarOpciones("todo", "", [], "", "", equipo);
    assert.ok(visibles.every(([categoria]) => categoria !== "equipo"));
    assert.deepEqual(rubrosPara("", equipo), [...new Set(visibles.map(o => o[5]).filter(Boolean))]);
    const favoritos = opciones.map(o => o[2]);
    assert.deepEqual(buscarOpciones("favoritos", "", favoritos, "", "", equipo), visibles);
  }
  const para = (id, q = "") => ids("todo", q, [], "", "", equipos.find(op => op[2] === id));
  assert.deepEqual(para("pc", "batería"), []);
  assert.ok(para("pc").includes("psu"));
  assert.ok(para("notebook").includes("flex"));
  assert.ok(!para("notebook").includes("gabinete"));
  assert.ok(para("iphone").includes("lightning"));
  assert.ok(!para("android").includes("lightning"));
  assert.ok(para("ipad").includes("lapiz"));
  assert.ok(!para("ipad").includes("vibrador"));
  assert.ok(para("iphone").includes("vibrador"));
  assert.ok(!para("macbook").includes("azul"));
  assert.ok(para("aio").includes("display"));
});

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
