import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { comprobarSalida } from "../scripts/salida-segura.mjs";

test("Vercel · dirigir sólo las rutas públicas de la dirección anterior", async () => {
  const { redirects } = JSON.parse(await readFile("vercel.json", "utf8"));
  const origen = "https://tubit-tecnico.netlify.app";
  const paginas = ["armado-de-pc", "reparacion-de-pc", "mantenimiento-de-pc", "reparacion-de-notebooks", "contacto", "trabajos", "servicios"];
  const rutas = new Map([["/", origen + "/"]]);
  for (const pagina of paginas) {
    for (const sufijo of ["", "/"]) rutas.set("/" + pagina + sufijo, origen + "/" + pagina + "/");
  }
  // Inspeccionar la lista finita de rutas sin intentar emular el servidor de Vercel.
  for (const regla of redirects) {
    assert.equal(regla.permanent, true);
    assert.deepEqual(regla.has, [{ type: "host", value: "tubit-web\\.vercel\\.app" }]);
    const grupo = regla.source.match(/^\/:pagina\(([a-z|-]+)\)(\/?)$/);
    if (!grupo) {
      assert.equal(regla.source, "/");
      assert.equal(regla.destination, rutas.get("/"));
      rutas.delete("/");
    } else {
      for (const slug of grupo[1].split("|")) {
        const ruta = "/" + slug + grupo[2];
        assert.equal(regla.destination.replace(":pagina", slug), rutas.get(ruta));
        rutas.delete(ruta);
      }
    }
  }
  assert.equal(rutas.size, 0);
});

test("Compilado · la salida pública exige páginas conocidas y excluye copias y datos privados", async t => {
  const dir = await mkdtemp(join(tmpdir(), "tubit-salida-"));
  t.after(() => rm(dir, { recursive:true, force:true }));
  await assert.rejects(comprobarSalida(dir), /Faltan páginas/);
  for (const carpeta of ["", "servicios", "contacto", "reparacion-de-pc", "mantenimiento-de-pc", "armado-de-pc", "reparacion-de-notebooks"]) {
    await mkdir(join(dir, carpeta), { recursive:true });
    await writeFile(join(dir, carpeta, "index.html"), "<h1>Prueba</h1>");
  }
  await mkdir(join(dir, "_astro"));
  await comprobarSalida(dir, { galeriaDinamica: true });
  await assert.rejects(comprobarSalida(dir), /Faltan páginas/);
  await mkdir(join(dir, "trabajos"));
  await writeFile(join(dir, "trabajos/index.html"), "<h1>Prueba</h1>");
  await assert.rejects(comprobarSalida(dir), /Faltan páginas/);
  await writeFile(join(dir, "404.html"), "<h1>Página no encontrada</h1>");
  await assert.rejects(comprobarSalida(dir, { galeriaDinamica: true }), /archivo no permitido/);
  await comprobarSalida(dir);
  for (const [nombre, contenido] of [
    ["Banner.png","viejo"], ["antigua.html","plantilla"],
    ["privado.tubit","prueba"], ["base.sql","prueba"], ["archivo.key","prueba"],
    ["_astro/panel.js","sb_secret_simulada"], ["_astro/app.js","TALLER_CORREO"],
    ["_astro/invitado.js","TALLER_INVITADO"],
  ]) {
    const ruta = join(dir, nombre);
    await writeFile(ruta, contenido);
    await assert.rejects(comprobarSalida(dir), e => e.message.startsWith("Publicación detenida")
      && !e.message.includes(contenido) && !e.message.includes(nombre));
    await rm(ruta);
  }
});
