// Ensayo sin sesión ni credenciales. No crea órdenes ni envía mensajes.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = "https://tubit-tecnico.netlify.app";
const cerrado = process.argv.includes("--cerrado");
const enlace = process.argv.includes("--correo");
const clave = process.argv.includes("--clave");
const browser = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
});
try {
  for (const [width, height, movil] of [[1366, 768, false], [390, 844, true]]) {
    const ctx = await browser.newContext({
      baseURL: base, viewport: { width, height }, isMobile: movil, hasTouch: movil,
      reducedMotion: "reduce", serviceWorkers: "block",
    });
    await ctx.route("**/*", route => new URL(route.request().url()).origin === base
      ? route.continue() : route.abort());
    const page = await ctx.newPage();
    const inicio = await page.goto("/");
    assert.equal(inicio.status(), 200);
    assert.equal(await page.locator("h1").count(), 1);
    const panel = await page.goto("/admin");
    assert.match(panel.headers()["cache-control"] || "", /no-store/);
    assert.equal(panel.status(), cerrado ? 404 : 200);
    assert.equal(await page.getByText("Entrar al taller de prueba").count(), 0);
    if (cerrado) {
      const ingreso = await page.goto("/admin/ingreso");
      assert.equal(ingreso.status(), 404);
      assert.match(ingreso.headers()["cache-control"] || "", /no-store/);
      assert.equal(await page.locator("form").count(), 0);
    } else {
      assert.equal(page.url(), base + "/admin/ingreso");
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      for (const campo of enlace ? ["email"] : clave ? ["email","password"] : ["email", "password", "codigo"]) {
        const input = page.locator('input[name="' + campo + '"]');
        assert.ok(await input.isVisible());
        assert.ok(await input.evaluate(el => el.required));
        if (movil) await input.tap();
        else await page.keyboard.press("Tab");
        assert.ok(await input.evaluate(el => el === document.activeElement));
      }
      if (clave) {
        assert.equal(await page.locator('[name="password"]').getAttribute("autocomplete"),"current-password");
        assert.equal(await page.locator('[name="email"]').getAttribute("autocomplete"),"username");
        // Verifica la interfaz servida por Netlify sin gastar intentos ni enviar un correo.
        if (process.argv.includes("--pausa")) {
          let simulados = 0;
          await page.route(base + "/api/taller", async route => {
            simulados++;
            await route.fulfill({ status: 429, headers: { "Retry-After": "900" }, body: "null" });
          });
          await page.locator('[name="email"]').fill("prueba@example.invalid");
          await page.locator('[name="password"]').fill("ficticia");
          await page.keyboard.press("Enter");
          await page.getByRole("alert").filter({ hasText: /3 intentos.*15 minutos/ }).waitFor({timeout:5000});
          assert.equal(simulados, 1);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
          console.log(width + " px · aviso publicado con respuesta 429 simulada en el navegador OK");
        }
        await page.getByRole("button",{name:"Crear o recuperar contraseña"}).click();
        assert.ok(await page.locator('[name="password"]').isDisabled());
        assert.equal(await page.locator('[name="password"]').inputValue(),"");
        assert.ok(await page.getByRole("button",{name:"Recibir enlace por mail"}).isVisible());
        await page.goto("/admin/confirmar#type=invite&access_token=prueba_ficticia");
        await page.getByRole("heading",{name:"Invitación al taller"}).waitFor({timeout:5000});
        assert.equal(page.url(),base+"/admin/confirmar");
        assert.ok(await page.getByLabel("Contraseña nueva").isVisible());
        assert.equal(await page.evaluate(()=>sessionStorage.length+localStorage.length),0);
      } else if (enlace) {
        assert.equal(await page.locator('[name="password"],[name="codigo"]').count(), 0);
        assert.ok(await page.getByRole("button", {name:"Recibir enlace por mail"}).isVisible());
        const vuelta = await page.goto("/admin/confirmar");
        assert.match(vuelta.headers()["cache-control"] || "", /no-store/);
        assert.ok(await page.getByRole("heading",{name:"El enlace no se pudo validar"}).isVisible());
      } else {
        assert.equal(await page.locator('[name="password"]').getAttribute("type"), "password");
        assert.equal(await page.locator('[name="codigo"]').getAttribute("inputmode"), "numeric");
        assert.ok(await page.getByRole("button", { name: "Ingresar" }).isVisible());
      }
    }
    assert.equal((await ctx.cookies()).some(c => c.name.startsWith("__Host-taller")), false);
    await ctx.close();
    console.log(width + " px · portada y acceso sin sesión verificados");
  }
  for (const [ruta, accion] of [["taller", "hoy"], ["trabajos", "ver"]]) {
    const r = await fetch(base + "/api/" + ruta, {
      method: "POST", redirect: "error", headers: { Origin: base, "Content-Type": "application/json" },
      body: JSON.stringify({ accion }),
    });
    assert.equal(r.status, cerrado ? 404 : 401);
    assert.match(r.headers.get("cache-control") || "", /no-store/);
    assert.equal(r.headers.get("set-cookie"), null);
  }
  console.log("Lectura de órdenes y fotos denegada. Sin cookies de sesión.");
} finally {
  await browser.close();
}
