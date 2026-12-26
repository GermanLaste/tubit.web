import assert from "node:assert/strict";
process.env.TUBIT_LOCAL = "ficticio";
process.env.HOST = "127.0.0.1";
process.env.PORT = "4391";
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_PUBLISHABLE_KEY;
const base = "http://127.0.0.1:4391";
await import("../dist/server/entry.mjs");
try {
  const login = await fetch(base + "/admin");
  assert.equal(login.status, 404);
  assert.equal((await fetch(base + "/admin/ingreso")).status, 404);
  assert.match(login.headers.get("cache-control"), /no-store/);
  assert.doesNotMatch(await login.text(), /taller de prueba|Perfil de prueba|Técnico de prueba/);
  for (const accion of [
    "ingresar",
    "hoy",
    "recibir",
    "verInforme",
    "guardarInforme",
    "emitirInforme",
    "altaTecnico",
    "asignar",
    "habilitarTecnico",
  ]) {
    const r = await fetch(base + "/api/taller", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base },
      body: JSON.stringify({ accion, datos: { modo: "prueba" } }),
    });
    assert.equal(r.status, 404);
    assert.equal(r.headers.get("set-cookie"), null);
  }
  assert.equal((await fetch(base + "/")).status, 200);
  assert.equal((await fetch(base + "/api/trabajos?pase=no")).status, 404);
  assert.equal((await fetch(base + "/api/galeria")).status, 503);
  assert.equal((await fetch(base + "/trabajos")).status, 200);
  console.log("Compilado sin credenciales · acceso ficticio bloqueado, inicio disponible");
} finally {
  process.exitCode ??= 0;
  setTimeout(() => process.exit(process.exitCode), 500).unref();
}
