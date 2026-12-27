import { readFile, writeFile } from "node:fs/promises";
import { build } from "astro";

if (process.env.CONTEXT && process.env.CONTEXT !== "production")
  throw Error("Este compilado requiere el contexto de producción de Netlify.");
process.env.TUBIT_NETLIFY = "1";
if (!["solo-titular", "correo-titular"].includes(process.env.TALLER_ACCESO))
  process.env.TUBIT_SITIO_ESTATICO = "1";
const sitio = new URL(process.env.URL || "https://tubit.invalid");
if (sitio.protocol !== "https:" || (process.env.NETLIFY && !process.env.URL))
  throw Error("Falta el origen HTTPS del sitio en Netlify.");
process.env.URL = sitio.origin;
await build({});
for (const archivo of ["dist/robots.txt", "dist/sitemap.xml"]) {
  const contenido = await readFile(archivo, "utf8");
  await writeFile(archivo, contenido.replaceAll("https://tubit-web.vercel.app", sitio.origin));
}
