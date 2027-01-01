import { build } from "astro";
import { comprobarSalida } from "./salida-segura.mjs";
import { copyFile, mkdir, mkdtemp, readdir, readFile, realpath, rm } from "node:fs/promises";
import { basename, dirname, join, relative, resolve } from "node:path";

// Sólo se compilan las páginas y recursos públicos. El taller y sus API no
// entran en el grafo de módulos del sitio, aunque haya credenciales en el host.
const salida = "dist/publica";
const fuentes = [
  "pages/index.astro",
  "pages/404.astro",
  "pages/servicios.astro",
  "pages/trabajos.astro",
  "pages/contacto.astro",
  "pages/reparacion-de-pc.astro",
  "pages/mantenimiento-de-pc.astro",
  "pages/armado-de-pc.astro",
  "pages/reparacion-de-notebooks.astro",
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
];
const cache = resolve(".astro");
await mkdir(cache, { recursive: true });
if (await realpath(cache) !== cache) throw Error("Caché fuera del proyecto.");
const srcDir = await mkdtemp(".astro/sitio-");
try {
  for (const file of fuentes) {
    const destino = join(srcDir, file);
    await mkdir(dirname(destino), { recursive: true });
    // No importar la API ni tomar instantáneas de publicaciones.
    const fuente = ["pages/trabajos.astro", "pages/404.astro"].includes(file)
      ? file.replace("pages/", "estatico/") : file;
    await copyFile(join("src", fuente), destino);
  }
  process.env.TUBIT_SITIO_ESTATICO = "1";
  await build({ configFile: false, srcDir, output: "static", outDir: salida });
} finally {
  // Sólo la carpeta temporal creada por esta ejecución.
  const temporal = await realpath(srcDir);
  if (temporal !== resolve(srcDir) || dirname(temporal) !== cache || !/^sitio-[a-zA-Z0-9]{6}$/.test(basename(temporal)))
    throw Error("Directorio temporal inesperado.");
  await rm(temporal, { recursive: true });
}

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
