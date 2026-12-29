import { lstat, readdir } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { verificarCopia } from "./copia-completa.mjs";

// La fecha y el orden provienen del contenido autenticado. Si una copia está
// dañada no se puede probar su antigüedad. No ocultarla detrás de otra válida.
export async function verificarRespaldos({ carpeta, clave, horas, ahora }) {
  const plazo = horas * 3600000;
  if (!carpeta || !clave || typeof horas !== "number" || !Number.isSafeInteger(plazo) || plazo <= 0
    || (ahora !== undefined && !Number.isSafeInteger(ahora)) || !(await lstat(carpeta)).isDirectory())
    throw Error("Revisá la carpeta de copias, la clave y el plazo.");
  const fechas = new Set();
  let revisadas = 0, sinVerificar = 0;
  for (const nombre of await readdir(carpeta)) {
    if (!nombre.toLowerCase().endsWith(".tubit")) continue;
    revisadas++;
    try {
      const copia = await verificarCopia({ archivo: join(carpeta, nombre), clave });
      fechas.add(Date.parse(copia.fecha));
    } catch {
      sinVerificar++;
    }
  }
  const referencia = ahora ?? Date.now();
  const ordenadas = [...fechas].sort((a,b) => b - a);
  const [ultima, anterior] = ordenadas.filter(fecha => fecha <= referencia);
  const vigente = ultima !== undefined && referencia - ultima < plazo;
  const estado = !revisadas ? "sin_copias" : sinVerificar ? "fallo_integridad"
    : ordenadas[0] > referencia ? "fecha_futura" : vigente ? "vigente" : "vencida";
  const iso = fecha => fecha === undefined ? null : new Date(fecha).toISOString();
  return {
    ok: estado === "vigente", estado, revisadas, sinVerificar,
    ultimaIntegra: iso(ultima), vigente,
    alternativaIntegra: iso(sinVerificar || estado === "fecha_futura" ? ultima : anterior),
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [, , carpeta, plazo, extra] = process.argv;
  try {
    if (extra !== undefined || !/^\d+(?:\.\d+)?$/.test(plazo)) throw Error();
    const resultado = await verificarRespaldos({
      carpeta, clave: process.env.TUBIT_CLAVE_ARCHIVO, horas: Number(plazo),
    });
    console.log(JSON.stringify(resultado));
    if (!resultado.ok) process.exitCode = 1;
  } catch {
    console.error(JSON.stringify({ ok:false, estado:"error_configuracion" }));
    process.exitCode = 2;
  }
}
