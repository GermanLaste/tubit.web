// Servidor local o copia estática. Nunca seguir enlaces externos.
import assert from "node:assert/strict";
import { host, open } from "./browser.mjs";

const origen = "https://tubit-tecnico.netlify.app";
const servicios = ["/reparacion-de-pc/", "/mantenimiento-de-pc/", "/armado-de-pc/"];
const rutas = ["/", ...servicios, "/contacto/"];
const titulos = new Set(), descripciones = new Set();
const { browser, page } = await open();
try {
  const robots = await (await fetch(host + "/robots.txt")).text();
  assert.ok(robots.includes("Sitemap: " + origen + "/sitemap.xml"));
  const xml = await (await fetch(host + "/sitemap.xml")).text();
  assert.deepEqual([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]), rutas.map(r => origen + r));
  const errores = [];
  page.on("pageerror", e => errores.push(e.message));
  let motivos = 0;
  for (const ruta of [...rutas, "/trabajos/"]) {
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal((await page.goto(ruta)).status(), 200);
    await page.evaluate(() => document.fonts.ready);
    const seo = await page.evaluate(() => ({
      titulo: document.title,
      descripcion: document.querySelector('meta[name="description"]').content,
      url: document.querySelector('link[rel="canonical"]').href,
      social: document.querySelector('meta[property="og:url"]').content,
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
    if (ruta === "/") {
      assert.deepEqual(seo.schema.map(d => d["@type"]), ["LocalBusiness", "WebSite"]);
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
      assert.equal(seo.schema[0].mainEntity["@type"], "Service");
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
    }
    await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const avisos = await page.evaluate(async () => (await window.axe.run()).violations.map(v => v.id));
      assert.deepEqual(avisos, [], ruta + " " + width + " px · " + avisos.join(", "));
      const despejado = await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        const tel = document.querySelector("footer a[href^='https://wa.me/']");
        return tel.getBoundingClientRect().bottom <= innerHeight - 56;
      });
      assert.ok(despejado, "Espacio para la insignia " + ruta + " " + width);
    }
    console.log(ruta, "· SEO, menú, teclado, axe y pie OK");
  }
  assert.equal(titulos.size, 6);
  assert.equal(descripciones.size, 6);
  assert.deepEqual(errores, []);
  console.log(motivos, "motivos de consulta verificados sin salir del sitio.");
  const sinJS = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });
  await sinJS.route("**/*", r => new URL(r.request().url()).origin === host ? r.continue() : r.abort());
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
