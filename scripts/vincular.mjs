import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

// Sólo archivos explícitos y configuración publicable. La contraseña y el segundo
// factor se transmiten desde el navegador directamente a Auth por HTTPS.
const archivos = new Map([
  ["/", ["scripts/vincular.html", "text/html; charset=utf-8"]],
  ["/vincular.js", ["scripts/vincular.js", "text/javascript"]],
  ["/vincular.css", ["scripts/vincular.css", "text/css"]],
  ["/supabase.js", ["node_modules/@supabase/supabase-js/dist/umd/supabase.js", "text/javascript"]],
  ["/panel.css", ["src/styles/panel.css", "text/css"]],
  ["/marca.css", ["src/styles/marca.css", "text/css"]],
  ["/brand/marca.svg", ["public/brand/marca.svg", "image/svg+xml"]],
  ...["titulo", "texto", "texto-bold"].map((f) =>
    ["/brand/" + f + ".woff2", ["public/brand/" + f + ".woff2", "font/woff2"]]),
]);
export function vincular({ url, key, uid }, port = 4332) {
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url) ||
      !/^sb_publishable_[\w-]+$/.test(key) ||
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(uid))
    throw Error("Revisá el proyecto, la clave publicable y el identificador del titular.");
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'self'; connect-src " + url +
      " 'self'; img-src 'self' data:; form-action 'none'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
    if (req.headers.host !== "127.0.0.1:" + server.address().port || req.method !== "GET" ||
        req.headers["sec-fetch-site"] === "cross-site") return res.writeHead(403).end();
    if (req.url === "/config.json")
      return res.writeHead(200, {"Content-Type":"application/json"}).end(JSON.stringify({url,key,uid}));
    const archivo = archivos.get(req.url);
    if (!archivo) return res.writeHead(404).end();
    try {
      const bytes = await readFile(archivo[0]);
      res.writeHead(200, {"Content-Type": archivo[1]}).end(bytes);
    } catch {
      res.writeHead(500).end();
    }
  });
  return server.listen(port, "127.0.0.1");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = await readFile("privado/conexion.json", "utf8").catch(() => null);
  if (!config) throw Error("Falta la configuración local de Supabase. Consultá README.md.");
  const server = vincular(JSON.parse(config));
  server.on("listening", () => console.log("Abrí http://127.0.0.1:4332/ en tu PC. Se cierra en 15 minutos."));
  setTimeout(() => server.close(), 900000).unref();
}
