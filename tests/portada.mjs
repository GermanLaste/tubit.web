import { open, shot, output } from "./browser.mjs";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import sharp from "sharp";

const base = process.argv.includes("--base");
const { browser, page } = await open();
try {
  await page.goto("/");
  await page.locator("#mensaje").waitFor();
  for (const width of [360, 390, 768, 1440]) {
    const ref = output + "/base-" + width + ".png";
    if (base) assert.ok(!existsSync(ref), "Ya hay una referencia. No se reemplaza.");
    const image = await shot(page, base ? "base" : "actual", width);
    if (!base && existsSync(ref)) {
      const raw = (img) => sharp(img).raw().toBuffer();
      const actual = await raw(image),
        original = await raw(ref);
      assert.equal(actual.length, original.length);
      let cantidad = 0;
      for (let i = 0; i < original.length; i += 3) {
        if (
          original[i] !== actual[i] ||
          original[i + 1] !== actual[i + 1] ||
          original[i + 2] !== actual[i + 2]
        )
          cantidad++;
      }
      if (cantidad)
        console.warn(
          width,
          "px · revisar visualmente",
          cantidad,
          "píxeles diferentes. Se conservan ambas capturas.",
        );
      assert.ok(cantidad < (original.length / 3) * 0.01, "Cambio visual mayor al 1%");
    }
    console.log(width, "px · ancho y dimensiones OK");
  }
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
  console.log("Teclado, servicios, enlaces y texto editable OK");
} finally {
  await browser.close();
}
