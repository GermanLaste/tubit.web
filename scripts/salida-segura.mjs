import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";

// En Netlify el directorio servido también contiene el JS del panel. Ningún
// archivo de base, foto de taller o contenido de servidor debe llegar allí.
const permitidos = /^(?:_astro\/[\w.-]+\.(?:css|js)|brand\/[\w.-]+\.(?:woff2|svg|png|txt)|favicon\.(?:ico|svg)|24335a65fb48404ca522e647ed1cc1b8\.txt|robots\.txt|site\.webmanifest|sitemap\.xml)$/;
const reservado = /sb_secret_|SUPABASE_SERVICE_ROLE|TALLER_CORREO|TALLER_INVITADO|TALLER_UID|TUBIT_CLAVE_ARCHIVO|taller_privado|respaldo_pc|-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/;

export async function comprobarSalida(directorio, { galeriaDinamica = false } = {}) {
  const paginas = new Set(["index.html", "servicios/index.html", "contacto/index.html",
    "reparacion-de-pc/index.html", "mantenimiento-de-pc/index.html", "armado-de-pc/index.html",
    "reparacion-de-notebooks/index.html"]);
  if (!galeriaDinamica) {
    paginas.add("trabajos/index.html");
    paginas.add("404.html");
  }
  for (const item of await readdir(directorio, { recursive: true, withFileTypes: true })) {
    if (item.isDirectory()) continue;
    const ruta = join(item.parentPath, item.name);
    const nombre = relative(directorio, ruta).replaceAll("\\", "/");
    if (!item.isFile() || (!paginas.has(nombre) && !permitidos.test(nombre)))
      throw Error("Publicación detenida por archivo no permitido.");
    paginas.delete(nombre);
    if (!/\.(?:ico|png|woff2)$/.test(nombre) && reservado.test(await readFile(ruta, "utf8")))
      throw Error("Publicación detenida por contenido reservado.");
  }
  if (paginas.size) throw Error("Faltan páginas públicas.");
}
