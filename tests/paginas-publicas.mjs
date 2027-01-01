// Por defecto local. --publicado sólo permite GET de recursos públicos sin sesión.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { host as local, open, output } from "./browser.mjs";
import { mkdir } from "node:fs/promises";

const origen = "https://tubit-tecnico.netlify.app";
const servicios = ["/reparacion-de-pc/", "/mantenimiento-de-pc/", "/armado-de-pc/", "/reparacion-de-notebooks/"];
const rutas = ["/", ...servicios, "/contacto/"];
const produccion = process.argv.includes("--publicado");
const host = produccion ? origen : local;
const rutasPublicas = new Set([...rutas, "/trabajos/", "/servicios/", "/api/galeria", "/pagina-no-existe-tubit",
  "/favicon.ico", "/favicon.svg", "/site.webmanifest"]);
function filtrar(route) {
  const req = route.request();
  const url = new URL(req.url());
  const permitida = rutasPublicas.has(url.pathname) || /^\/(brand|_astro)\//.test(url.pathname);
  return req.method() === "GET" && url.origin === host && permitida ? route.continue() : route.abort();
}
async function abrirPublicado() {
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "msedge" : undefined });
  const page = await browser.newPage({ baseURL: host, reducedMotion: "reduce", serviceWorkers: "block" });
  await page.route("**/*", filtrar);
  return { browser, page };
}
const titulos = new Set(), descripciones = new Set();
const { browser, page } = await (produccion ? abrirPublicado() : open());
try {
  const robots = await (await fetch(host + "/robots.txt")).text();
  assert.ok(robots.includes("Sitemap: " + origen + "/sitemap.xml"));
  const xml = await (await fetch(host + "/sitemap.xml")).text();
  assert.deepEqual([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]), rutas.map(r => origen + r));
  const errores = [];
  page.on("pageerror", e => errores.push(e.message));
  let descargasChip = 0;
  page.on("request", req => {
    if (new URL(req.url()).pathname === "/brand/chip.svg") descargasChip++;
  });
  let motivos = 0;
  for (const ruta of [...rutas, "/trabajos/"]) {
    await page.setViewportSize({ width: 390, height: 844 });
    descargasChip = 0;
    const respuesta = await page.goto(ruta);
    assert.equal(respuesta.status(), 200);
    if (produccion && ruta === "/trabajos/") assert.match(respuesta.headers()["cache-control"], /no-store/);
    if (ruta !== "/trabajos/") assert.doesNotMatch(respuesta.headers()["x-robots-tag"] || "", /noindex/i);
    await page.evaluate(() => document.fonts.ready);
    if (produccion && ruta !== "/trabajos/") {
      const nombre = ruta.split("/")[1] || "inicio";
      await page.screenshot({ path: output + "/produccion-" + nombre + ".png" });
    }
    const seo = await page.evaluate(() => ({
      titulo: document.title,
      descripcion: document.querySelector('meta[name="description"]').content,
      url: document.querySelector('link[rel="canonical"]').href,
      social: document.querySelector('meta[property="og:url"]').content,
      imagen: document.querySelector('meta[property="og:image"]').content,
      schema: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => JSON.parse(s.textContent)),
      noindex: document.querySelector('meta[name="robots"]')?.content === "noindex",
      idioma: document.documentElement.lang,
    }));
    assert.equal(seo.url, origen + ruta);
    assert.equal(seo.social, seo.url);
    assert.equal(seo.idioma, "es-AR");
    assert.equal(seo.noindex, ruta === "/trabajos/" && !await page.locator(".casos article").count());
    assert.ok(seo.titulo.includes("TuBit Técnico") && seo.descripcion.includes("Villa Adelina"));
    titulos.add(seo.titulo);
    descripciones.add(seo.descripcion);
    assert.equal(await page.locator("h1").count(), 1);
    assert.equal(await page.locator("[data-metrica-publica]").count(), 0);
    const compartir = page.locator("footer a.recomendar");
    const urlCompartida = new URL(await compartir.getAttribute("href"));
    assert.equal(urlCompartida.origin + urlCompartida.pathname, "https://api.whatsapp.com/send");
    assert.deepEqual([...urlCompartida.searchParams.keys()], ["text"]);
    assert.equal(urlCompartida.searchParams.get("text").split(" ").at(-1), seo.noindex ? origen + "/" : seo.url);
    if (ruta === "/") {
      assert.deepEqual(seo.schema.map(d => d["@type"]), ["LocalBusiness", "WebSite"]);
      assert.equal(seo.schema[1].alternateName, "TuBit");
      assert.deepEqual(seo.schema[0].hasOfferCatalog.itemListElement.map(o => o.itemOffered.url), servicios.map(s => origen + s));
      for (const servicio of servicios)
        assert.equal(await page.locator('.guias a[href="' + servicio + '"]').count(), 1);
    }
    const menu = page.locator(".menu-boton");
    await menu.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    assert.equal(await page.locator("#menu-publico a:focus-visible").count(), 1);
    await page.keyboard.press("Escape");
    assert.equal(await menu.getAttribute("aria-expanded"), "false");
    assert.ok(await menu.evaluate(el => el === document.activeElement));
    if (servicios.includes(ruta)) {
      assert.equal(descargasChip, 0, ruta + " · la ilustración oculta no debe descargarse en móvil");
      assert.equal(seo.schema[0].mainEntity["@type"], "Service");
      const foto = "/brand/" + ruta.split("/")[1] + ".png";
      assert.equal(seo.imagen, origen + foto);
      const imagen = await fetch(host + foto);
      assert.equal(imagen.status, 200);
      const bytes = Buffer.from(await imagen.arrayBuffer());
      assert.equal(bytes.readUInt32BE(16), 1200);
      assert.equal(bytes.readUInt32BE(20), 630);
      assert.deepEqual(await page.locator(".guias a").evaluateAll(enlaces => enlaces.map(a => a.pathname)),
        servicios.filter(s => s !== ruta));
      if (ruta === servicios[0]) {
        await page.locator(".guias").screenshot({path: output + "/otros-servicios.png"});
      }
      const radios = page.locator('input[name="servicio"]');
      const campo = page.locator("#mensaje");
      const enlace = page.locator("#enviar");
      const destino = async () => new URL(await enlace.getAttribute("href"));
      const cantidad = await radios.count();
      assert.ok(cantidad >= 3);
      motivos += cantidad;
      await radios.first().focus();
      for (let i = 0; i < cantidad; i++) {
        if (i) await page.keyboard.press("ArrowDown");
        assert.equal(await campo.inputValue(), await radios.nth(i).inputValue());
        assert.equal((await destino()).searchParams.get("text"), await campo.inputValue());
        assert.equal((await destino()).origin, "https://wa.me");
        const texto = i === 0 ? "" : "Prueba " + i + " ¿Imagen & sonido?";
        await campo.fill(texto);
        assert.equal((await destino()).searchParams.get("text"), texto || null);
        await radios.nth(i).focus();
      }
      await page.keyboard.press("ArrowDown");
      assert.equal(await campo.inputValue(), "");
      await page.keyboard.press("ArrowDown");
      assert.equal(await campo.inputValue(), "Prueba 1 ¿Imagen & sonido?");
      assert.equal(await compartir.getAttribute("href"), urlCompartida.href);
      if (ruta === "/reparacion-de-notebooks/") {
        assert.equal(cantidad, 4);
        assert.match(seo.titulo, /Reparación de notebooks en Villa Adelina/);
        assert.equal(await page.locator('input[name="servicio"][value*="notebook"]').count(), 4);
      }
    }
    await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const avisos = await page.evaluate(async () => (await window.axe.run()).violations.map(v => v.id));
      assert.deepEqual(avisos, [], ruta + " " + width + " px · " + avisos.join(", "));
      if (servicios.includes(ruta) && width === 768)
        assert.equal(descargasChip, 1, ruta + " · cargar la ilustración al ampliar la pantalla");
      const despejado = await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        const tel = document.querySelector("footer a[href^='https://wa.me/']");
        return tel.getBoundingClientRect().bottom <= innerHeight - 56;
      });
      assert.ok(despejado, "Espacio para la insignia " + ruta + " " + width);
    }
    console.log(ruta, "· SEO, menú, teclado, axe y pie OK");
  }
  assert.equal(titulos.size, rutas.length + 1);
  assert.equal(descripciones.size, rutas.length + 1);
  await page.goto("/servicios/");
  await page.waitForURL(host + "/#servicios");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.name), "servicio");
  for (const width of [320,390,768,1440]) {
    await page.setViewportSize({ width, height: 844 });
    const error = await page.goto("/pagina-no-existe-tubit");
    assert.equal(error.status(), 404);
    assert.equal(await page.locator('meta[name="robots"]').getAttribute("content"), "noindex");
    assert.equal(await page.locator('link[rel="canonical"]').count(), 0);
    assert.equal(await page.locator("h1").count(), 1);
    assert.deepEqual(await page.locator(".accesos a").evaluateAll(as => as.map(a => a.pathname)), servicios);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    assert.deepEqual(await page.evaluate(async () => (await window.axe.run()).violations.map(v => v.id)), []);
    await page.screenshot({ path: output + "/error-publico-" + width + ".png", fullPage: true });
    await page.keyboard.press("Tab");
    assert.equal(await page.locator(".skip:focus-visible").count(), 1);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    assert.equal(await page.locator("main a:focus-visible").getAttribute("href"), "/");
  }
  await page.keyboard.press("Enter");
  await page.waitForURL(host + "/");
  console.log("Servicios, error 404 y regreso al inicio con teclado OK");
  assert.deepEqual(errores, []);
  console.log(motivos, "motivos de consulta verificados sin salir del sitio.");
  const sinJS = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });
  await sinJS.route("**/*", produccion ? filtrar : r => new URL(r.request().url()).origin === host ? r.continue() : r.abort());
  for (const ruta of rutas) {
    await sinJS.goto(host + ruta);
    assert.ok(await sinJS.locator("#menu-publico").isVisible());
    assert.equal(await sinJS.locator("#enviar").isVisible(), false);
    assert.ok(await sinJS.locator('main a[href^="https://wa.me/"]:visible').count() >= 1);
  }
  await sinJS.close();
  console.log("Navegación y contacto sin JavaScript OK");
} finally {
  await browser.close();
}
