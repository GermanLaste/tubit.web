import { createHash } from "node:crypto";
import sharp from "sharp";

export const limite = (import.meta.env?.TUBIT_FOTO_MB ?? 12) * 1024 * 1024;
export const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

// Firmas de https://mimesniff.spec.whatwg.org/#matching-an-image-type-pattern
function formatoInicial(bytes) {
  const coincide = (firma, inicio = 0) => firma.every((b, i) => bytes[inicio + i] === b);
  if (coincide([0xff, 0xd8, 0xff])) return "jpeg";
  if (coincide([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (coincide(Buffer.from("RIFF")) && coincide(Buffer.from("WEBPVP"), 8)) return "webp";
  throw Error("Cabecera de imagen no admitida.");
}

async function abrir(bytes) {
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > limite)
    throw Error("Tamaño o contenido de imagen no válido.");
  const formato = formatoInicial(bytes);
  const imagen = sharp(bytes, { limitInputPixels: 40000000, failOn: "warning" });
  const meta = await imagen.metadata();
  if (meta.format !== formato || meta.pages > 1) throw Error();
  return imagen;
}
export async function preparar(bytes) {
  const imagen = await abrir(bytes);
  // La recodificación completa comprueba que el contenido se puede decodificar.
  const mini = await imagen
    .rotate()
    .resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true })
    .jpeg()
    .toBuffer();
  return { mini, huella: createHash("sha256").update(bytes).digest("hex") };
}
export async function derivar(bytes, recorte) {
  const imagen = await abrir(bytes);
  const { data, info } = await imagen
    .rotate()
    .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const [x, y, w, h] = recorte;
  return sharp(data, { raw: { width, height, channels } })
    .extract({
      left: Math.floor((width * x) / 100),
      top: Math.floor((height * y) / 100),
      width: Math.max(1, Math.floor((width * w) / 100)),
      height: Math.max(1, Math.floor((height * h) / 100)),
    })
    .resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 86 })
    .toBuffer();
}
export function limpiar(datos) {
  const out = {};
  for (const key of ["titulo", "servicio", "sintoma", "intervencion", "resultado", "fecha", "alcance"]) {
    if (typeof datos[key] !== "string" || datos[key].length > 500) return null;
    out[key] = datos[key].trim();
  }
  if (!Array.isArray(datos.seleccion) || datos.seleccion.length > 8) return null;
  out.seleccion = [];
  for (const s of datos.seleccion) {
    if (
      !uuid.test(s.id) ||
      typeof s.alt !== "string" ||
      s.alt.length > 240 ||
      !Array.isArray(s.recorte) ||
      s.recorte.length !== 4 ||
      s.recorte.some((n) => !Number.isInteger(n) || n < 0)
    )
      return null;
    const [x, y, w, h] = s.recorte;
    if (w < 10 || h < 10 || x + w > 100 || y + h > 100 || out.seleccion.some((a) => a.id === s.id))
      return null;
    out.seleccion.push({ id: s.id, recorte: s.recorte, alt: s.alt.trim() });
  }
  out.permiso = datos.permiso === true;
  out.revisado = datos.revisado === true;
  return out;
}
export function publicable(d) {
  if (!d?.permiso || !d.revisado || !d.fecha || !d.alcance || !d.seleccion.length) return false;
  const campos = [
    d.titulo,
    d.servicio,
    d.sintoma,
    d.intervencion,
    d.resultado,
    ...d.seleccion.map((s) => s.alt),
  ];
  return campos.every(
    (x) => x && !/(?:\d[\s().+-]*){7}|@|https?:|\$|\b(?:ARS|DNI|whatsapp|teléfono)\b/i.test(x),
  );
}
