// Prueba aislada del compilado Netlify. No hay conexiones externas.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const origen = "https://tubit.invalid";
Object.assign(process.env, {
  TALLER_ORIGIN: origen, TALLER_UID: crypto.randomUUID(), TALLER_ACCESO: "solo-titular",
  SUPABASE_URL: "https://prueba.invalid", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_prueba",
  CONTEXT: "production",
});
const caso = {
  titulo: "Prueba de ventilación", servicio: "Mantenimiento", sintoma: "Ruido",
  intervencion: "Limpieza", resultado: "Funcionamiento revisado",
  imagenes: [{ id: crypto.randomUUID(), alt: "Muestra", interno: "dato excluido" }],
  privado: "dato excluido",
};
let publicados = [caso];
const pedidos = [];
globalThis.fetch = async (input, init) => {
  const req = new Request(input, init);
  pedidos.push(req.url);
  if (req.url !== "https://prueba.invalid/rest/v1/rpc/galeria") throw Error("Solicitud inesperada");
  return Response.json(publicados);
};
const { default: handler } = await import("../.netlify/v1/functions/ssr/ssr.mjs");
const visitar = (ruta, opciones) => handler(new Request(origen + ruta, opciones), { ip: "127.0.0.1" });
const ausente = await visitar("/pagina-no-existe-tubit");
assert.equal(ausente.status, 404);
const errorHtml = await ausente.text();
assert.match(errorHtml, /Volver al inicio/);
assert.match(errorHtml, /content="noindex"/);
assert.doesNotMatch(errorHtml, /pagina-no-existe-tubit/);
const modo = process.env.TALLER_ACCESO;
delete process.env.TALLER_ACCESO;
for (const ruta of ["/api/galeria", "/admin"]) {
  const cerrada = await visitar(ruta);
  assert.equal(cerrada.status, 404);
  assert.doesNotMatch(await cerrada.text(), /Volver al inicio|<html/i);
}
process.env.TALLER_ACCESO = modo;
assert.equal(pedidos.length, 0);
for (const cantidad of [1, 0]) {
  const res = await visitar("/trabajos/?imagen=ignorada");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control"), /no-store/);
  const html = await res.text();
  assert.match(html, /rel="canonical" href="https:\/\/tubit\.invalid\/trabajos\/"/);
  assert.equal(html.includes(caso.titulo), Boolean(cantidad));
  assert.equal(html.includes(caso.imagenes[0].id), Boolean(cantidad));
  assert.equal(html.includes('content="noindex"'), !cantidad);
  assert.ok(!html.includes("dato excluido"));
  publicados = [];
}
assert.equal(pedidos.length, 2);
const click = (valor, origin = origen) => visitar("/api/metricas-publicas", {
  method: "POST", headers: { origin, "x-tubit-click": valor },
});
delete process.env.TUBIT_MEDIR_CONSULTAS;
assert.equal((await click("inicio.menu")).status, 404);
process.env.TUBIT_MEDIR_CONSULTAS = "1";
assert.equal((await click("inicio.contenido", "https://otro.invalid")).status, 403);
assert.equal((await click("inicio.mensaje-de-prueba")).status, 400);
assert.equal((await click("contacto.pie")).status, 204);
assert.equal((await click("reparacion-de-notebooks.selector")).status, 204);
const rutas = ["", "reparacion-de-pc/", "mantenimiento-de-pc/", "armado-de-pc/", "reparacion-de-notebooks/", "contacto/"];
const sitemap = await readFile("dist/sitemap.xml", "utf8");
assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]), rutas.map(r => origen + "/" + r));
assert.ok((await readFile("dist/robots.txt", "utf8")).includes(origen + "/sitemap.xml"));
for (const ruta of rutas) {
  const html = await readFile("dist/" + ruta + "index.html", "utf8");
  assert.ok(html.includes('rel="canonical" href="' + origen + "/" + ruta + '"'));
}
console.log("Netlify · galería pública, retiro, privacidad, métricas opcionales y SEO OK");
// Verificar el clic desde el navegador. No abrir WhatsApp ni usar una red real.
const browser = await chromium.launch({ channel: process.platform === "win32" ? "msedge" : undefined });
try {
  const page = await browser.newPage({ serviceWorkers: "block" });
  const recibidos = [];
  await page.route("**/*", async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origen) return route.abort();
    if (url.pathname === "/trabajos/") {
      const respuesta = await visitar("/trabajos/");
      return route.fulfill({ contentType: "text/html", body: await respuesta.text() });
    }
    if (url.pathname === "/api/metricas-publicas") {
      recibidos.push(req);
      return route.fulfill({ status: 204 });
    }
    if (/^\/_astro\/[\w.-]+\.(js|css)$/.test(url.pathname)) {
      return route.fulfill({ path: "dist" + url.pathname });
    }
    return route.abort();
  });
  await page.goto(origen + "/trabajos/?prueba=descartar");
  await page.evaluate(() => {
    // Impedir la acción predeterminada después del manejador de medición.
    window.addEventListener("click", e => e.preventDefault());
  });
  const medida = page.waitForRequest(origen + "/api/metricas-publicas", { timeout: 5000 });
  await page.locator("footer a[href^='https://wa.me/']").click();
  const req = await medida;
  assert.equal(req.method(), "POST");
  assert.equal(req.postData(), null);
  assert.equal(req.headers()["x-tubit-click"], "trabajos.pie");
  assert.equal(req.headers().origin, origen);
  assert.equal(req.headers().referer, origen + "/");
  assert.equal(recibidos.length, 1);
  console.log("Medición opcional en navegador · categoría sin mensaje ni parámetros OK");
} finally {
  await browser.close();
}
