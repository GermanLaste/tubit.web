import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { ficticio, supabase } from "./acceso";
import { uuid } from "./imagenes";

export function archivosDe(client) {
  return (clase, id, accion, bytes) => archivo(clase, id, accion, bytes, client);
}

export async function archivo(clase, id, accion, bytes, client) {
  if (!uuid.test(id) || !["original", "mini", "publico"].includes(clase)) throw Error();
  const path = clase + "/" + id;
  if (ficticio) {
    const { carpeta } = await import("./local.mjs");
    const dir = join(carpeta, "archivos", clase);
    const file = join(dir, id);
    if (accion === "leer") return readFile(file);
    if (accion === "borrar") return rm(file, { force: true });
    await mkdir(dir, { recursive: true });
    return writeFile(file, bytes, { flag: "wx" });
  }
  // Sin clave de servicio. Storage verifica la misma identidad y MFA que las órdenes.
  if (!client && (clase !== "publico" || accion !== "leer")) throw Error();
  const bucket = (client ?? supabase()).storage.from(
    clase === "publico" ? "taller-publicaciones" : "taller-privado",
  );
  const res =
    accion === "leer"
      ? await bucket.download(path)
      : accion === "borrar"
        ? await bucket.remove([path])
        : await bucket.upload(path, bytes, {
            cacheControl: "0",
            contentType: "application/octet-stream",
          });
  if (res.error) throw Error();
  if (accion === "leer") return Buffer.from(await res.data.arrayBuffer());
}
export async function purgar(rpc, archivo) {
  for (const { id, clase } of await rpc("purgas", {})) {
    await archivo(clase, id, "borrar");
    if (clase === "original") await archivo("mini", id, "borrar");
    await rpc("purgado", { id });
  }
}
export async function galeria() {
  if (ficticio) return (await import("./local.mjs")).local("", {}, "galeria");
  const res = await supabase().rpc("galeria");
  if (res.error) throw Error();
  return res.data;
}
