import { createClient } from "@supabase/supabase-js";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { ficticio, supabase } from "./acceso";
import { uuid } from "./imagenes";

export async function archivo(clase, id, accion, bytes) {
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
  // Esta credencial nunca se usa para consultar tablas ni viaja al cliente.
  const bucket = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_STORAGE_SECRET, {
    auth: { autoRefreshToken: false, persistSession: false },
  }).storage.from("taller-privado");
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
export async function purgar(rpc) {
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
