import { build } from "astro";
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
  "components/Trazo.astro",
  "components/Galeria.astro",
  "styles/tubit.css",
  "styles/marca.css",
  "lib/contacto.js",
]) {
  const destino = join(srcDir, file);
  await mkdir(dirname(destino), { recursive: true });
  await copyFile(join("src", file), destino);
}
process.env.TUBIT_SITIO_ESTATICO = "1";
await build({ configFile: false, srcDir, output: "static", outDir: salida });

// Fallar antes de publicar si aparecen archivos privados o rutas inesperadas.
const paginas = new Set(["index.html", "servicios/index.html", "trabajos/index.html"]);
for (const ruta of await readdir(salida, { recursive: true, withFileTypes: true })) {
  if (ruta.isDirectory()) continue;
  const archivo = join(ruta.parentPath, ruta.name);
  const nombre = relative(salida, archivo).replaceAll("\\", "/");
  if (
    !paginas.has(nombre) &&
    !/^(?:_astro\/[\w.-]+\.(?:css|js)|brand\/[\w.-]+\.(?:woff2|svg|png|txt)|Banner\.png|favicon\.(?:ico|svg)|robots\.txt|site\.webmanifest|sitemap\.xml)$/.test(
      nombre,
    )
  )
    throw Error("Archivo fuera de la publicación permitida: " + nombre);
  if (/\.(html|css|js)$/i.test(nombre)) {
    if (nombre.endsWith(".html") && !paginas.delete(nombre)) throw Error("Página inesperada: " + nombre);
    if (
      /TALLER_UID|SUPABASE_STORAGE_SECRET|taller_privado|Entrar al taller de prueba|\/api\/(taller|trabajos)/.test(
        await readFile(archivo, "utf8"),
      )
    )
      throw Error("Referencia al taller en " + nombre);
  }
}
if (paginas.size) throw Error("Faltan páginas públicas");
console.log("Portada, servicios y trabajos listos. Sin panel ni API privadas.");
