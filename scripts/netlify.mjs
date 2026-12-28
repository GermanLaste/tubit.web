import { readFile, writeFile } from "node:fs/promises";
import { build } from "astro";
import { comprobarSalida } from "./salida-segura.mjs";

if (process.env.CONTEXT && process.env.CONTEXT !== "production")
  throw Error("Este compilado requiere el contexto de producción de Netlify.");
process.env.TUBIT_NETLIFY = "1";
if (!["solo-titular", "correo-titular", "clave-titular"].includes(process.env.TALLER_ACCESO))
  process.env.TUBIT_SITIO_ESTATICO = "1";
const sitio = new URL(process.env.URL || "https://tubit.invalid");
if (sitio.protocol !== "https:" || (process.env.NETLIFY && !process.env.URL))
  throw Error("Falta el origen HTTPS del sitio en Netlify.");
process.env.URL = sitio.origin;
await build({});
if (sitio.origin === "https://tubit.invalid") for (const archivo of ["dist/robots.txt", "dist/sitemap.xml"]) {
  const contenido = await readFile(archivo, "utf8");
  await writeFile(archivo, contenido.replaceAll("https://tubit-tecnico.netlify.app", sitio.origin));
}
await comprobarSalida("dist", { galeriaDinamica: true });
