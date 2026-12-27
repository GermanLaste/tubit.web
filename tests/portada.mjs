import { open, shot, output } from "./browser.mjs";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import sharp from "sharp";

const base = process.argv.includes("--base");
const anchos = [360, 390, 768, 1440];
const referencia = (width) => output + "/base-" + width + ".png";
if (base) {
  for (const width of anchos)
    assert.ok(!existsSync(referencia(width)), "Ya hay una referencia. No se reemplaza.");
}
const { browser, page } = await open();
// Coordenadas en las referencias originales de la portada (x, y, ancho,
// alto, desplazamiento vertical en la nueva portada). Conservar los PNG.
// El nuevo menú, las guías y las FAQ modifican la altura total.
const zonas = {
  360: [[0,100,360,116,-6], [0,452,360,193,21]],
  390: [[0,100,390,116,-6], [0,512,390,216,4]],
  768: [[0,138,350,190,-29], [416,125,352,408,2]],
  1440: [[0,196,692,207,-17], [710,110,730,575,0]],
};
async function compararIdentidad(width, image, ref) {
  // Suavizar el antialiasing del SVG en posiciones fraccionales. Medir
  // diferencia media de color en el titular y el chip por separado.
  const leer = entrada => sharp(entrada).blur(1).raw().toBuffer();
  const [antes, ahora] = await Promise.all([leer(ref), leer(image)]);
  for (const [x,y,w,h,dy] of zonas[width]) {
    let cambio = 0;
    for (let fila = y; fila < y+h; fila++) {
      const inicio = (fila * width + x) * 3;
      for (let i = inicio; i < inicio + w*3; i++)
        cambio += Math.abs(antes[i] - ahora[i + dy*width*3]);
    }
    const diferencia = cambio / (w * h * 3 * 255) * 100;
    console.log(width, "px · zona", x, y, "diferencia de color", diferencia.toFixed(3), "%");
    assert.ok(diferencia < 1, "Cambio de identidad visual de 1 % o más");
  }
}
async function comparar(width) {
  const ref = referencia(width);
  const image = await shot(page, base ? "base" : "actual", width);
  if (base) return;
  if (!existsSync(ref)) {
    console.warn(width, "px · sin referencia, sólo se comprobó el ancho.");
    return;
  }
  const raw = (img) => sharp(img).raw().toBuffer({ resolveWithObject: true });
  const actual = await raw(image), original = await raw(ref);
  if (actual.info.height !== original.info.height && !process.argv.includes("--historica")) {
    console.warn(width, "px · altura histórica y actual", original.info.height, actual.info.height,
      "· revisar ambas capturas completas. Se compara la identidad de la primera pantalla.");
    assert.equal(actual.info.width, original.info.width);
    assert.equal(actual.info.channels, 3);
    assert.ok(actual.info.height > original.info.height);
    assert.equal(await page.locator(".guias a").count(), 3);
    assert.equal(await page.locator("#preguntas summary").count(), 7);
    return compararIdentidad(width, image, ref);
  }
  for (const campo of ["width", "height", "channels"])
    assert.equal(actual.info[campo], original.info[campo], "Cambió " + campo);
  assert.equal(actual.info.channels, 3);
  let cantidad = 0;
  for (let i = 0; i < original.data.length; i += 3) {
    if (
      original.data[i] !== actual.data[i] ||
      original.data[i + 1] !== actual.data[i + 1] ||
      original.data[i + 2] !== actual.data[i + 2]
    )
      cantidad++;
  }
  const porcentaje = cantidad / (original.data.length / 3) * 100;
  if (cantidad)
    console.warn(width, "px · revisar visualmente", cantidad,
      "píxeles diferentes (" + porcentaje.toFixed(4) + " %). Se conservan ambas capturas.");
  assert.ok(porcentaje < 1, "Cambio visual del 1 % o más");
  console.log(width, "px · ancho y dimensiones OK");
}
async function comprobarConsulta() {
  await page.keyboard.press("Tab");
  assert.ok(await page.locator(".skip:focus-visible").count());
  await page.keyboard.press("Enter");
  const radios = page.locator("[name=servicio]");
  await radios.first().focus();
  for (let i = 0; i < 3; i++) {
    if (i) await page.keyboard.press("ArrowDown");
    const msg = await radios.nth(i).inputValue();
    assert.equal(await page.locator("#mensaje").inputValue(), msg);
    await page.locator("#mensaje").fill(msg + " ¿Tenés turno?");
    const url = new URL(await page.locator("#enviar").getAttribute("href"));
    assert.equal(url.hostname, "wa.me");
    assert.equal(url.searchParams.get("text"), msg + " ¿Tenés turno?");
    await radios.nth(i).focus();
  }
  assert.ok((await page.locator('a[href*="maps.app.goo.gl"]').count()) >= 2);
  assert.ok(await page.locator("script[type='application/ld+json']").count());
}
try {
  const errores = [];
  await page.goto("/");
  await page.locator("#mensaje").waitFor();
  // Las referencias locales incluyen la barra de Astro, que se monta después de load.
  if (await page.locator('script[src*="/dev-toolbar/"]').count())
    await page.locator("astro-dev-toolbar #dev-bar").waitFor();
  for (const width of anchos) {
    await page.setViewportSize({ width, height: width > 900 ? 960 : 844 });
    // Dar tiempo al navegador para pintar el SVG con las fuentes y el ancho definitivos.
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    try {
      await comparar(width);
    } catch (error) {
      if (base) throw error;
      errores.push(new Error(width + " px · " + error.message, { cause: error }));
    }
  }
  for (const width of anchos) {
    try {
      await page.setViewportSize({ width, height: width > 900 ? 960 : 844 });
      await page.goto("/");
      await page.locator("#mensaje").waitFor();
      await comprobarConsulta();
      console.log(width, "px · teclado, servicios, enlaces y texto editable OK");
    } catch (error) {
      errores.push(new Error(width + " px · consulta · " + error.message, { cause: error }));
    }
  }
  if (errores.length) throw new AggregateError(errores, "Revisá la portada en los anchos indicados.");
} finally {
  await browser.close();
}
