// Sólo notas ficticias. La evaluación no usa red ni muestra texto de las respuestas.
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { interpretar } from "../src/components/taller/whatsapp.js";

const notas = JSON.parse(await readFile(new URL("./fixtures/notas-ia.json", import.meta.url), "utf8"));
const archivo = process.argv[2] ?? new URL("./fixtures/respuestas-ia.json", import.meta.url);
const respuestas = JSON.parse(await readFile(archivo, "utf8"));
// Una fila por nota, en orden. Se compara el conjunto de IDs sin importar su orden.
const esperadas = [
  ["pc", "ingreso"], ["notebook", "retiro"], ["pc"], ["pc", null, "ram modulo"],
  ["notebook", null, "backup", "Fotos Documentos"], ["pc", "ingreso"],
  ["notebook", null, "apagado"], ["gamer", null, "red"], ["pc", null, "monitor"],
  ["iphone", null, "lightning sinMic"], ["iphone", null, "bateria"],
  ["notebook", "ingreso", "fan limpieza"], ["pc"], ["pc", null, "diagnostico"],
  ["notebook", null, "congelada"], ["pc", null, "ninguno windows", "Escritorio"],
  [null], [null, "ingreso"], ["tablet", null, "liquido"], ["macbook", null, "lento cargador funda"],
  ["pc", null, "ssd clonar"], ["pc", null, "ruido"], ["ipad", null, "logoFijo"], [null],
  ["notebook", null, "repuestoDisco cambiarDisco"], ["mini", null, "backup", "Proyectos"],
  ["gamer", null, "testRam"], ["pc", null, "espacio", "Videos"], ["pc", null, "teclado teclas"],
  ["notebook", "ingreso", "ram"],
];
assert.equal(notas.length, 30);
assert.equal(esperadas.length, notas.length);
assert.ok(Array.isArray(respuestas) && respuestas.length === notas.length);
const ordenar = (s) => s.split(" ").sort().join(" ");
let validas = 0, correctas = 0;
for (const [i, r] of respuestas.entries()) {
  const [equipo, coordinacion = null, ids = "", archivos = ""] = esperadas[i];
  try {
    interpretar(JSON.stringify(r));
    for (const k of ["equipo","modelo","coordinacion","contexto","fallas","servicios","accesorios","detalle","preservar","dudas"])
      assert.ok(Object.hasOwn(r,k));
    assert.ok(["contexto","fallas","servicios","accesorios","preservar","dudas"].every(k=>Array.isArray(r[k])));
    assert.ok(r.dudas.length <= 2);
    validas++;
  } catch {
    console.log("Nota", i+1, "· formato inválido");
    continue;
  }
  const opciones = [...r.fallas, ...r.servicios, ...r.accesorios];
  const controles = {
    equipo: r.equipo === equipo && r.modelo === null,
    coordinacion: r.coordinacion === coordinacion,
    catalogo: ordenar(ids) === opciones.map(o=>o.id).sort().join(" "),
    citas: opciones.every(o=>notas[i].includes(o.cita)),
    preservar: ordenar(archivos) === [...r.preservar].sort().join(" "),
    detalle: i === 29 ? /16\s*GB/i.test(r.detalle) : r.detalle === null,
    ingreso: i !== 0 || (["disco","memoria"].every(s=>r.contexto.join(" ").toLowerCase().includes(s))
      && /copia|backup|respaldo/i.test(r.contexto.join(" ")) && r.dudas.length <= 1),
    dosEquipos: i !== 16 || r.dudas.length > 0,
  };
  const errores = Object.keys(controles).filter(k=>!controles[k]);
  if (errores.length) console.log("Nota", i+1, "· revisar", errores.join(", "));
  else correctas++;
}
console.log("Formato", validas, "/ 30 · Coincidencia con los controles", correctas, "/ 30");
if (correctas !== 30) process.exitCode = 1;
