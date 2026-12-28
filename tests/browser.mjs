import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

export const output = "privado/pruebas";
export const host = process.env.TEST_ORIGIN || "http://127.0.0.1:4331";
assert.match(host, /^http:\/\/127\.0\.0\.1:\d+$/);

export async function open() {
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch({
    channel: process.platform === "win32" ? "msedge" : undefined,
  });
  const page = await browser.newPage({ baseURL: host, reducedMotion: "reduce" });
  page.setDefaultTimeout(6500);
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === host ? route.continue() : route.abort(),
  );
  return { browser, page };
}

export async function shot(page, name, width) {
  await page.setViewportSize({ width, height: width > 900 ? 960 : 844 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    const images = [...document.images].filter(i => i.src || i.srcset);
    const y = scrollY;
    for (const img of images) {
      if (!img.complete && img.loading === "lazy") img.scrollIntoView({behavior:"instant"});
      let timeout;
      try {
        await Promise.race([img.decode(), new Promise((_, reject) => {
          timeout = setTimeout(() => reject(Error("No se pudo cargar la imagen de la captura")), 8000);
        })]);
      } finally { clearTimeout(timeout); }
    }
    window.scrollTo({top:y,behavior:"instant"});
  });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  return page.screenshot({
    path: output + "/" + name + "-" + width + ".png",
    fullPage: true,
    animations: "disabled",
  });
}
