// Content-Length puede faltar. Contar bytes antes de decodificar o parsear.
export class EntradaInvalida extends Error {
  constructor(estado = 400) {
    super("Solicitud no válida");
    this.estado = estado;
  }
}

async function leerBytes(request, maximo) {
  if (Number(request.headers.get("content-length")) > maximo) throw new EntradaInvalida(413);
  if (!request.body) throw new EntradaInvalida();
  let total = 0;
  const bloques = [];
  for await (const bloque of request.body) {
    total += bloque.byteLength;
    if (total > maximo) throw new EntradaInvalida(413);
    bloques.push(bloque);
  }
  return Buffer.concat(bloques, total);
}

const objeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
export async function leerJSON(request) {
  if (request.headers.get("content-type") !== "application/json") throw new EntradaInvalida(415);
  const bytes = await leerBytes(request, 50000);
  let datos;
  try {
    datos = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new EntradaInvalida();
  }
  if (!objeto(datos) || typeof datos.accion !== "string" ||
      (datos.datos !== undefined && !objeto(datos.datos))) throw new EntradaInvalida();
  return datos;
}

export async function leerFoto(request, limite) {
  const bytes = await leerBytes(request, limite + 8192);
  try {
    const cuerpo = new Response(bytes, { headers: { "content-type": request.headers.get("content-type") } });
    return await cuerpo.formData();
  } catch {
    throw new EntradaInvalida();
  }
}
