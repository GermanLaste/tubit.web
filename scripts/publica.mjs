import { build } from "astro";
import { comprobarSalida } from "./salida-segura.mjs";
import { copyFile, mkdir, mkdtemp, readdir, readFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";

// Sólo se compilan las páginas y recursos públicos. El taller y sus API no
// entran en el grafo de módulos del sitio, aunque haya credenciales en el host.
const salida = "dist/publica";
await mkdir(".astro", { recursive: true });
const srcDir = await mkdtemp(".astro/sitio-");
for (const file of [
  "pages/index.astro",
  "pages/servicios.astro",
  "pages/trabajos.astro",
  "pages/contacto.astro",
  "pages/reparacion-de-pc.astro",
  "pages/mantenimiento-de-pc.astro",
  "pages/armado-de-pc.astro",
  "layouts/Publica.astro",
  "components/CabeceraPublica.astro",
  "components/PiePublico.astro",
  "components/MetricasPublicas.astro",
  "components/ServicioPublico.astro",
  "components/TrabajosPublicos.astro",
  "components/Trazo.astro",
  "components/Galeria.astro",
  "styles/tubit.css",
  "styles/marca.css",
  "lib/contacto.js",
  "lib/consulta-publica.js",
  "lib/seo-publico.js",
]) {
  const destino = join(srcDir, file);
  await mkdir(dirname(destino), { recursive: true });
  // Esta variante nunca importa la API ni toma instantáneas de publicaciones.
  const fuente = file === "pages/trabajos.astro" ? "estatico/trabajos.astro" : file;
  await copyFile(join("src", fuente), destino);
}
process.env.TUBIT_SITIO_ESTATICO = "1";
await build({ configFile: false, srcDir, output: "static", outDir: salida });

// Fallar antes de publicar si aparecen archivos privados o rutas inesperadas.
await comprobarSalida(salida);
for (const ruta of await readdir(salida, { recursive: true, withFileTypes: true })) {
  if (ruta.isDirectory()) continue;
  const archivo = join(ruta.parentPath, ruta.name);
  const nombre = relative(salida, archivo).replaceAll("\\", "/");
  if (/\.(html|css|js)$/i.test(nombre)) {
    if (
      /TALLER_UID|SUPABASE_STORAGE_SECRET|taller_privado|Entrar al taller de prueba|\/api\/(taller|trabajos)/.test(
        await readFile(archivo, "utf8"),
      )
    )
      throw Error("Referencia al taller en " + nombre);
  }
}
console.log("Portada, servicios y trabajos listos. Sin panel ni API privadas.");
