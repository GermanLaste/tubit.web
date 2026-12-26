import assert from "node:assert/strict";

// Ejecuta la función compilada sin llamadas reales a la red.
const origin = "https://tubit.invalid";
const titular = crypto.randomUUID();
const factor = crypto.randomUUID();
let uid = titular;
let confirmado = true;
const usuario = () => ({
  id: uid, factors: confirmado ? [{ id: factor, factor_type: "totp", status: "verified" }] : [],
});
const sesion = (token) => ({
  user: usuario(), access_token: token, refresh_token: "ficticio", expires_in: 3600, token_type: "bearer",
});
Object.assign(process.env, {
  TALLER_ORIGIN: origin, TALLER_UID: titular, TUBIT_LOCAL: "ficticio",
  SUPABASE_URL: "https://prueba.invalid", SUPABASE_PUBLISHABLE_KEY: "prueba",
  CONTEXT: "production",
});
delete process.env.TALLER_ACCESO;
const inesperadas = [];
globalThis.fetch = async (input, init) => {
  const req = new Request(input, init);
  const {origin, pathname} = new URL(req.url);
  if (origin !== "https://prueba.invalid") throw Error("Destino inesperado");
  const permitido = req.headers.get("Authorization") === "Bearer segundo";
  if (pathname === "/auth/v1/token") return Response.json(sesion("primero"));
  if (pathname === "/auth/v1/factors/" + factor + "/challenge")
    return Response.json({ id: "desafio" });
  if (pathname === "/auth/v1/factors/" + factor + "/verify") {
    const {code, challenge_id} = await req.json();
    if (code === "123456" && challenge_id === "desafio") return Response.json(sesion("segundo"));
    return Response.json({message: "Código incorrecto"}, {status: 422});
  }
  if (pathname === "/auth/v1/user" && permitido) return Response.json(usuario());
  if (pathname === "/rest/v1/rpc/taller" && permitido) {
    const {accion} = await req.json();
    if (accion === "sesion") return Response.json({ id: uid, administrador: true, nombre: "Prueba" });
    if (accion === "hoy") return Response.json({ ordenes: [] });
  }
  inesperadas.push(pathname);
  return Response.json({}, { status: 403 });
};
const { default: handler } = await import("../.netlify/v1/functions/ssr/ssr.mjs");
const pedir = (path, body, cookie, origen = origin) => {
  const headers = { ...(cookie && {cookie}), ...(body && {Origin: origen, "Content-Type": "application/json"}) };
  return handler(new Request(new URL(path, origin), {
    headers, method: body ? "POST" : "GET", body: body && JSON.stringify(body),
  }), {ip: "127.0.0.1"});
};
const login = {accion:"ingresar", datos:{ email:"demo@example.invalid", password:"ficticia", codigo:"123456" }};
const intentar = (datos = login.datos) => pedir("/api/taller", {accion:"ingresar", datos});
assert.equal((await pedir("/admin")).status, 404);
assert.equal((await pedir("/api/galeria")).status, 404);
process.env.TALLER_ACCESO = "solo-titular";
process.env.CONTEXT = "deploy-preview";
assert.equal((await pedir("/admin/ingreso")).status, 404);
process.env.CONTEXT = "production";
assert.equal((await pedir("https://otro.invalid/admin/ingreso")).status, 404);
const form = await pedir("/admin/ingreso");
assert.equal(form.status, 200);
assert.doesNotMatch(await form.text(), /Perfil de prueba|taller de prueba/);
assert.equal((await pedir("/admin")).status, 303);
assert.equal((await pedir("/api/trabajos")).status, 401);
assert.equal((await pedir("/api/taller", {accion:"hoy"})).status, 401);
assert.equal((await pedir("/api/taller", login, null, "https://otro.invalid")).status, 403);
assert.equal((await intentar({modo:"prueba"})).status, 401);
uid = crypto.randomUUID();
assert.equal((await intentar()).status, 401);
uid = titular;
confirmado = false;
assert.equal((await intentar()).status, 401);
confirmado = true;
assert.equal((await intentar({...login.datos, codigo:"000000"})).status, 401);
for (const equipo of ["celular","PC"]) {
  const r = await intentar();
  assert.equal(r.status, 200, equipo);
  const valor = r.headers.get("set-cookie");
  for (const flag of ["__Host-taller=segundo", "Secure", "HttpOnly", "SameSite=Strict", "Path=/"])
    assert.ok(valor.includes(flag), flag);
  const cookie = valor.split(";")[0];
  const panel = await pedir("/admin", undefined, cookie);
  assert.equal(panel.status, 200);
  assert.match(panel.headers.get("cache-control"), /no-store/);
  assert.deepEqual(await (await pedir("/api/taller", {accion:"hoy"}, cookie)).json(), {ordenes:[]});
  assert.equal((await pedir("/api/taller", {accion:"altaTecnico"}, cookie)).status, 403);
  assert.match((await pedir("/api/taller", {accion:"salir"}, cookie)).headers.get("set-cookie"), /Max-Age=0|Expires=Thu, 01 Jan 1970/);
}
assert.deepEqual(inesperadas, []);
console.log("Netlify local · sin demo, origen, titular, MFA, sesiones, cierre y permisos verificados con Auth simulado");
