import { createServer } from "node:http";
import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import assert from "node:assert/strict";

// Servir exclusivamente el contenido del directorio que publica Vercel.
const dir = "dist/publica";
const archivos = new Map();
for (const ruta of await readdir(dir, { recursive: true })) {
  const url = "/" + ruta.replaceAll("\\", "/");
  assert.doesNotMatch(url, /^\/(admin|api|privado|demo|supabase|server)(\/|$)|\/Panel\./i);
  if (extname(ruta)) archivos.set(url, join(dir, ruta));
}
const tipos = {
  ".css": "text/css",
  ".js": "text/javascript",
  ".html": "text/html; charset=utf-8",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};
const servidor = createServer(async (req, res) => {
  const ruta = new URL(req.url, "http://127.0.0.1").pathname;
  const archivo = archivos.get(ruta) || archivos.get(ruta.replace(/\/$/, "") + "/index.html");
  if (!archivo) return res.writeHead(404, { "Content-Type": tipos[".html"] })
    .end(await readFile(archivos.get("/404.html")));
  res.setHeader("Content-Type", tipos[extname(archivo)] || "application/octet-stream");
  res.end(await readFile(archivo));
});
await new Promise((resolve) => servidor.listen(0, "127.0.0.1", resolve));
try {
  const base = "http://127.0.0.1:" + servidor.address().port;
  process.env.TEST_ORIGIN = base;
  for (const ruta of ["/", "/servicios", "/trabajos"])
    assert.equal((await fetch(base + ruta)).status, 200);
  for (const ruta of [
    "/admin",
    "/admin/",
    "/admin/ingreso",
    "/api/taller",
    "/api/trabajos",
    "/api/galeria",
    "/Banner.png",
  ])
    assert.equal((await fetch(base + ruta)).status, 404);
  await import("./auditoria.mjs");
  await import("./paginas-publicas.mjs");
  console.log("Web estática verificada. Panel, ingreso y API ausentes.");
} finally {
  servidor.close();
}
