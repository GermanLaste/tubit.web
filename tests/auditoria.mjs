// Regresión de la consulta editable y la cabecera. Preserva las capturas de la auditoría inicial.
import assert from "node:assert/strict";

process.env.TEST_ORIGIN ??= "http://127.0.0.1:4330";
const { open, output } = await import("./browser.mjs");
const { browser, page } = await open();
const capturar = (nombre) =>
  page.screenshot({ path: output + "/consulta-" + nombre + ".png", animations: "disabled" });
const capturarMensaje = async (nombre) =>
  page.screenshot({
    path: output + "/consulta-" + nombre + ".png",
    clip: await page.locator(".message").boundingBox(),
    animations: "disabled",
  });
const texto = page.locator("#mensaje");
const enlace = page.locator("#enviar");
const opciones = page.locator(".choice");
const radios = page.locator('[name="servicio"]');
const mensaje = async () => {
  const destino = new URL(await enlace.getAttribute("href"));
  assert.equal(destino.origin, "https://wa.me");
  return destino.searchParams.get("text") ?? "";
};
const foco = (control) => control.evaluate((el) => el.matches(":focus-visible"));
const comprobarMarca = async () => {
  const inicio = page.getByRole("link", { name: "TuBit Técnico, inicio", exact: true });
  assert.equal(await inicio.getAttribute("href"), "/");
  assert.equal((await inicio.textContent()).trim(), "TuBit TÉCNICO");
};

try {
  await page.goto("/");
  await texto.waitFor();
  await page.evaluate(async () => {
    await document.fonts.ready;
    // Ocultar sólo la barra de herramientas de Astro en la sesión de captura.
    const style = document.createElement("style");
    style.textContent = "astro-dev-toolbar {display:none!important}";
    document.head.append(style);
  });
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  await comprobarMarca();
  for (const width of [1440, 768, 360, 390]) {
    await page.setViewportSize({ width, height: width > 900 ? 870 : 844 });
    const mediciones = await page.evaluate(async () => ({
      ancho: document.documentElement.scrollWidth,
      avisos: (await window.axe.run()).violations.map((v) => [v.id, v.nodes[0].target]),
      menu: [...document.querySelectorAll(".nav nav a")].map((a) => {
        const r = a.getBoundingClientRect();
        if (!r.height) return true;
        return r.height >= 44 && r.width >= 44 && [r.top + 1, r.bottom - 1].every(
          (y) => document.elementFromPoint(r.left + r.width / 2, y) === a,
        );
      }),
      opciones: [...document.querySelectorAll(".choice, #enviar")].map(
        (el) => el.getBoundingClientRect().height,
      ),
    }));
    assert.equal(mediciones.ancho, width);
    assert.ok(mediciones.opciones.every((h) => h >= 44));
    assert.deepEqual(mediciones.menu, Array(6).fill(true), "Enlaces del menú a " + width + " px");
    assert.deepEqual(mediciones.avisos, [], "Accesibilidad a " + width + " px");
    if (width === 1440 || width === 390) await capturar(width === 1440 ? "01-escritorio" : "01-celular");
  }

  await page.locator('.secondary[href="#servicios"]').click();
  assert.equal(new URL(page.url()).hash, "#servicios");
  assert.equal(await radios.count(), 4);
  assert.ok(await radios.first().isChecked());
  assert.equal(await texto.inputValue(), await radios.first().inputValue());
  await page.keyboard.press("Tab");
  assert.ok(await foco(radios.first()));
  await capturar("02-servicios");
  const ejemplo = "La PC se apaga al jugar. ¿Puedo llevarla el jueves?";
  await page.keyboard.press("Tab");
  assert.ok(await foco(texto));
  await texto.fill(ejemplo);
  assert.equal(await mensaje(), ejemplo);
  await page.keyboard.press("Tab");
  assert.ok(await foco(enlace));
  await capturar("03-consulta");
  await capturarMensaje("antes");

  await opciones.nth(1).click();
  assert.ok(await radios.nth(1).isChecked());
  assert.equal(await texto.inputValue(), await radios.nth(1).inputValue());
  assert.equal(await mensaje(), await texto.inputValue());
  const mantenimiento = "¿Hacen limpieza de placa y gabinete?\nTengo 2 ventiladores & un filtro.";
  await texto.fill(mantenimiento);
  assert.equal(await mensaje(), mantenimiento);
  await capturar("04-cambio");
  await opciones.first().click();
  assert.ok(await radios.first().isChecked());
  assert.equal(await texto.inputValue(), ejemplo);
  assert.equal(await mensaje(), ejemplo);
  await capturar("04-vuelta");
  await capturarMensaje("despues");

  await opciones.nth(2).click();
  assert.ok(await radios.nth(2).isChecked());
  assert.equal(await mensaje(), await texto.inputValue());
  await texto.fill("");
  const base = await enlace.getAttribute("data-base");
  assert.equal(await enlace.getAttribute("href"), base);
  await page.keyboard.press("Shift+Tab");
  assert.ok(await foco(radios.nth(2)));
  await page.keyboard.press("ArrowLeft");
  assert.equal(await texto.inputValue(), mantenimiento);
  assert.equal(await mensaje(), mantenimiento);
  await page.keyboard.press("ArrowRight");
  assert.equal(await texto.inputValue(), "");
  assert.equal(await enlace.getAttribute("href"), base);
  await capturar("05-vacio");
  await texto.fill("  \n ");
  assert.equal(await enlace.getAttribute("href"), base);

  await page.setViewportSize({ width: 1440, height: 870 });
  await page.locator(".secondary").click();
  assert.equal(new URL(page.url()).hash, "#servicios");
  const armado = "Quiero armar una PC para editar video. ¿Qué piezas me convienen?";
  await texto.fill(armado);
  assert.equal(await mensaje(), armado);
  await capturar("05-escritorio");
  await opciones.first().click();
  assert.equal(await mensaje(), ejemplo);
  await opciones.nth(2).click();
  assert.equal(await mensaje(), armado);
  await opciones.nth(3).click();
  assert.match(await mensaje(), /notebook/);
  await texto.fill("Prueba de notebook");
  await opciones.nth(2).click();
  assert.equal(await mensaje(), armado);
  await opciones.nth(3).click();
  assert.equal(await mensaje(), "Prueba de notebook");
  await page.goto("/trabajos");
  await comprobarMarca();
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const avisos = await page.evaluate(async () =>
    (await window.axe.run(document.querySelector("header"))).violations.map((v) => v.id),
  );
  assert.deepEqual(avisos, []);
  console.log("Cuatro borradores, chat vacío, menú, marca, teclado y axe OK. WhatsApp no se abrió.");
} finally {
  await browser.close();
}
