import { execFileSync } from "node:child_process";

// No usar variables del taller ni del proveedor en las pruebas de compilación.
const entorno = { ...process.env, ASTRO_TELEMETRY_DISABLED: "1" };
for (const nombre of Object.keys(entorno)) {
  if (/^(TUBIT_|TALLER_|SUPABASE_|NETLIFY|PUBLIC_|CONTEXT$|URL$|TEST_ORIGIN$)/i.test(nombre))
    delete entorno[nombre];
}
function probar(archivo, argumentos = [], variables = {}) {
  execFileSync(process.execPath, [archivo, ...argumentos], {
    stdio: "inherit", windowsHide: true, env: { ...entorno, ...variables },
  });
}

const soloPublica = process.argv.includes("--publica");
if (!soloPublica) {
  probar("node_modules/astro/bin/astro.mjs", ["build"]);
  probar("tests/produccion.mjs");
}
probar("tests/salida-segura.test.mjs");
probar("scripts/publica.mjs");
probar("tests/publica.mjs");
probar("scripts/netlify.mjs", [], {
  URL: "https://tubit.invalid", CONTEXT: "production", TALLER_ACCESO: "correo-titular",
});
if (!soloPublica) probar("tests/netlify.mjs", ["--navegador"]);
probar("tests/galeria-publica.mjs");
if (!soloPublica) {
  probar("tests/ingreso-correo.mjs");
  probar("tests/vincular.mjs");
}
console.log("QA local completa. El compilado usa un dominio ficticio.");
