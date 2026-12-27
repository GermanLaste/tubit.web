// Auditoría manual de la portada publicada. Sólo GET sin sesión.
// Informa observaciones del sitio actual. No mide posiciones ni tráfico de Google.
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

const origen = "https://tubit-tecnico.netlify.app";
const carpeta = "privado/pruebas";
await mkdir(carpeta, { recursive: true });
const browser = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
});
try {
  for (const width of [360, 390, 768, 1440]) {
    const ctx = await browser.newContext({
      viewport: { width, height: width > 900 ? 900 : 844 },
      reducedMotion: "reduce", serviceWorkers: "block",
    });
    await ctx.route("**/*", route => {
      const req = route.request();
      const url = new URL(req.url());
      return req.method() === "GET" && url.origin === origen &&
        !url.pathname.startsWith("/admin") &&
        (!url.pathname.startsWith("/api/") || url.pathname === "/api/galeria")
        ? route.continue() : route.abort();
    });
    const page = await ctx.newPage();
    const respuesta = await page.goto(origen, { waitUntil: "networkidle" });
    assert.equal(respuesta.status(), 200);
    assert.doesNotMatch(respuesta.headers()["x-robots-tag"] || "", /noindex/i);
    const captura = nombre => page.screenshot({
      path: carpeta + "/seo-" + nombre + "-" + width + ".png", animations: "disabled",
    });
    await page.evaluate(() => document.fonts.ready);
    if (width === 390 || width === 1440) await captura("publico");
    const datos = await page.evaluate(() => {
      const negocio = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent);
      return {
        ancho: document.documentElement.scrollWidth,
        h1: document.querySelectorAll("h1").length,
        principal: document.querySelector('link[rel="canonical"]').href,
        social: document.querySelector('meta[property="og:url"]').content,
        indexable: !/noindex/i.test(document.querySelector('meta[name="robots"]')?.content || ""),
        titulo: document.title,
        descripcion: !!document.querySelector('meta[name="description"]')?.content,
        negocio: negocio["@type"],
        telefono: document.querySelector(".head-chat").href.includes(negocio.telephone.slice(1)),
        anclasRotas: [...document.links].filter(a => a.hash && a.origin === location.origin &&
          !document.getElementById(a.hash.slice(1))).length,
      };
    });
    if (width === 390) console.log(datos);
    assert.equal(datos.ancho, width);
    assert.equal(datos.h1, 1);
    assert.equal(datos.principal, origen + "/");
    assert.equal(datos.social, datos.principal);
    assert.ok(datos.titulo && datos.descripcion && datos.indexable && datos.telefono);
    assert.equal(datos.negocio, "LocalBusiness");
    assert.equal(datos.anclasRotas, 0);
    await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    const avisos = await page.evaluate(async () => (await window.axe.run()).violations.map(v => v.id));
    await page.locator(".secondary").click();
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.name), "servicio");
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.id), "mensaje");
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.id), "enviar");

    // Medir el destino del toque sin seguir enlaces. La variante sólo vive en esta pestaña.
    const contacto = async simular => {
      const puntos = await page.evaluate(simular => {
        if (simular) document.querySelector(".footer-inner").style.paddingBottom = "72px";
        window.scrollTo(0, document.documentElement.scrollHeight);
        const a = document.querySelector('footer a[href^="https://wa.me/"]');
        const r = a.getBoundingClientRect();
        return [0.1, 0.5, 0.9].map(k => {
          const destino = document.elementFromPoint(r.left + r.width * k, r.top + r.height / 2);
          return destino?.closest("a") === a ? "WhatsApp" : destino?.tagName;
        });
      }, simular);
      if (width === 390) await captura(simular ? "pie-simulado" : "pie");
      return puntos;
    };
    const actual = await contacto(false);
    const simulado = await contacto(true);
    console.log(width, { avisos, actual, simulado });
    await ctx.close();
  }
} finally {
  await browser.close();
}
