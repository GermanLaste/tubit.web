import { createClient } from "@supabase/supabase-js";
import { crearPases } from "./pases";

const sesiones = new Map();
export const ficticio =
  import.meta.env.DEV &&
  process.env.NODE_ENV === "development" &&
  process.env.TUBIT_LOCAL === "ficticio";
const cookie = ficticio ? "taller_local" : "__Host-taller";
const flags = { path: "/", httpOnly: true, secure: !ficticio, sameSite: "strict" };
export const privado = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; img-src 'self' data: blob:; connect-src 'self'",
  "Permissions-Policy": "geolocation=(), microphone=(), payment=()",
};
export function responder(data, status = 200) {
  return Response.json(data, { status, headers: privado });
}
export function porClave() {
  return !ficticio && process.env.TALLER_ACCESO === "clave-titular";
}
export function porCorreo() {
  return porClave() || (!ficticio && process.env.TALLER_ACCESO === "correo-titular");
}
function correoTitular() {
  return process.env.TALLER_CORREO?.trim().toLowerCase();
}
function correoInvitado() {
  const correo = process.env.TALLER_INVITADO?.trim().toLowerCase();
  return porClave() && correo !== correoTitular() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo || "")
    ? correo : null;
}
export function conInvitado() {
  return !!correoInvitado();
}
function autorizado(email) {
  return !!email && (email === correoTitular() || email === correoInvitado());
}
export function disponible({ url }) {
  if (ficticio) return url.hostname === "127.0.0.1";
  // El servidor privado requiere una activación explícita, separada de las credenciales.
  if (porCorreo()) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoTitular() || "")) return false;
  } else if (process.env.TALLER_ACCESO !== "solo-titular") return false;
  if (process.env.CONTEXT && process.env.CONTEXT !== "production") return false;
  const { TALLER_ORIGIN, TALLER_UID, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
  return (
    url.protocol === "https:" &&
    url.origin === TALLER_ORIGIN &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(TALLER_UID || "") &&
    !!SUPABASE_URL?.startsWith("https://") &&
    /^sb_publishable_[\w-]+$/.test(SUPABASE_PUBLISHABLE_KEY || "")
  );
}
export function origen({ request, url }) {
  return disponible({ url }) && request.headers.get("origin") === url.origin;
}
export function supabase(token, storage) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
  if (!SUPABASE_URL?.startsWith("https://") || !/^sb_publishable_[\w-]+$/.test(SUPABASE_PUBLISHABLE_KEY || ""))
    throw Error("Falta configuración");
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      autoRefreshToken: false, persistSession: !!storage, detectSessionInUrl: false,
      ...(storage && { flowType: "pkce", storage, storageKey: "tubit" }),
    },
    global: token ? { headers: { Authorization: "Bearer " + token } } : undefined,
  });
}
// El canje se pide desde una página ya abierta en el sitio del taller.
// Ambas cookies se usan sólo en el mismo sitio. Nunca persiste el refresh token.
const temporal = "__Host-taller-enlace";
function intercambio(inicial = null) {
  let verificador = inicial;
  const clave = "tubit-code-verifier";
  const { auth } = supabase(null, {
    getItem: (k) => k === clave ? verificador : null,
    setItem: (k, v) => { if (k === clave) verificador = v; },
    removeItem: (k) => { if (k === clave) verificador = null; },
  });
  return { auth, leer: () => verificador };
}
export async function pedirEnlace(ctx, datos) {
  if (!porCorreo() || !origen(ctx)) return responder(null, 404);
  if (typeof datos?.email !== "string" || datos.email.length > 254) return responder(null, 400);
  const email = datos.email.trim().toLowerCase();
  if (!autorizado(email)) return responder({}, 202);
  const intento = intercambio();
  const { error } = await intento.auth.signInWithOtp({
    email, options: { shouldCreateUser: false, emailRedirectTo: ctx.url.origin + "/admin/confirmar" },
  });
  if (error || !intento.leer()) return responder(null, error?.status === 429 ? 429 : 503);
  ctx.cookies.set(temporal, intento.leer(), { ...flags, maxAge: 3600 });
  return responder({}, 202);
}
export async function confirmarEnlace(ctx, datos) {
  if (!porCorreo() || !origen(ctx)) return responder(null, 404);
  const codigo = datos?.codigo;
  if (typeof codigo !== "string" || !codigo || codigo.length > 256) return responder(null, 400);
  const verificador = ctx.cookies.get(temporal)?.value;
  if (!verificador) return responder(null, 409);
  const { auth } = intercambio(verificador);
  const { data, error } = await auth.exchangeCodeForSession(codigo);
  if (error || !data.session) return responder(null, error?.status >= 500 ? 503 : 401);
  const { access_token: token, expires_in } = data.session;
  if (!token || !expires_in || !data.user?.id || (await validar(token))?.tecnico.id !== data.user.id)
    return responder(null, 403);
  ctx.cookies.delete(temporal, flags);
  ctx.cookies.set(cookie, token, { ...flags, maxAge: Math.min(3600, expires_in) });
  return responder({});
}
function espera(segundos) {
  const r = responder(null, 429);
  r.headers.set("Retry-After", String(segundos));
  return r;
}
async function reservar(cuenta) {
  const { data, error } = await supabase().rpc("reservar_ingreso", { cuenta_: cuenta });
  if (error || !data) throw Error("Control de acceso no disponible");
  if (Number.isInteger(data.espera) && data.espera > 0) return { bloqueo: espera(data.espera) };
  if (!data.ticket || typeof data.ultimo !== "boolean") throw Error("Reserva inválida");
  return {
    fallo: () => data.ultimo ? espera(900) : responder(null, 401),
    devolver: () => supabase().rpc("devolver_ingreso", { cuenta_: cuenta, ticket_: data.ticket }),
    liberar: client => client.rpc("liberar_ingreso", { ticket_: data.ticket }),
  };
}
export async function ingresarConClave(ctx, datos) {
  if (!porClave() || !origen(ctx)) return responder(null, 404);
  const { password } = datos;
  const email = typeof datos.email === "string" && datos.email.trim().toLowerCase();
  if (!autorizado(email) || email.length > 254 ||
      typeof password !== "string" || !password || password.length > 256)
    return responder(null, 401);
  const reserva = await reservar(email === correoTitular() ? "titular" : "invitado");
  if (reserva.bloqueo) return reserva.bloqueo;
  const { data, error } = await supabase().auth.signInWithPassword({ email, password });
  if (error) {
    if ([400, 401, 403, 422].includes(error.status)) return reserva.fallo();
    await reserva.devolver();
    return responder(null, error.status === 429 ? 429 : 503);
  }
  const { access_token: token, expires_in } = data.session || {};
  const usuario = token && await validar(token);
  if (!usuario || !(expires_in > 0) || !data.user?.id || data.user.email?.toLowerCase() !== email ||
      usuario.tecnico.id !== data.user.id) return reserva.fallo();
  if ((await reserva.liberar(usuario.client)).error) return responder(null, 503);
  ctx.cookies.set(cookie, token, { ...flags, maxAge: Math.min(3600, expires_in) });
  return responder({});
}

export async function guardarClave(ctx, datos) {
  if (!porClave() || !origen(ctx)) return responder(null, 404);
  const inicial = datos.invitacion !== undefined;
  if (inicial && (!conInvitado() || typeof datos.invitacion !== "string" ||
      datos.invitacion.length > 4096 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(datos.invitacion)))
    return responder(null, 401);
  const token = inicial ? datos.invitacion : ctx.cookies.get(cookie)?.value;
  const usuario = token && await validar(token);
  if (!usuario) return responder(null, 401);
  // Una invitación nunca puede cambiar la contraseña de la sesión del titular.
  if (inicial && usuario.titular) return responder(null, 403);
  // Leer el método sólo después de validar este mismo JWT con Auth y la base.
  const { amr, exp } = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
  const prueba = amr?.[0];
  const edad = Math.floor(Date.now() / 1000) - prueba?.timestamp;
  if (!["otp", "magiclink"].includes(prueba?.method) || !(edad >= -30 && edad <= 600))
    return responder(null, 403);
  const restante = exp - Math.floor(Date.now() / 1000);
  if (inicial && !(restante > 0)) return responder(null, 401);
  const { password } = datos;
  if (typeof password !== "string" || [...password.trim()].length < 15 || Buffer.byteLength(password) > 72)
    return responder(null, 422);
  // Auth REST permite usar sólo el token verificado, sin guardar uno de renovación.
  const r = await fetch(new URL("/auth/v1/user", process.env.SUPABASE_URL), {
    method: "PUT", redirect: "error", cache: "no-store",
    headers: {
      apikey: process.env.SUPABASE_PUBLISHABLE_KEY,
      Authorization: "Bearer " + token, "Content-Type": "application/json",
    },
    body: JSON.stringify({ password }),
  });
  if (!r.ok) return responder(null, [401, 403, 422, 429].includes(r.status) ? r.status : 503);
  if ((await r.json()).id !== usuario.tecnico.id) return responder(null, 503);
  if (usuario.titular) {
    const { data, error } = await usuario.client.rpc("renovar_clave_taller");
    if (error || data !== true) return responder(null, 409);
  }
  if ((await usuario.client.rpc("liberar_ingreso", { ticket_: null })).error) return responder(null, 409);
  if (inicial) ctx.cookies.set(cookie, token, { ...flags, maxAge: Math.min(3600, restante) });
  return responder({});
}
export async function ingresar(ctx, p) {
  if (!disponible(ctx) || porCorreo()) return false;
  let token,
    maxAge = 3600;
  if (ficticio) {
    if (p.modo !== "prueba") return false;
    const { tecnico, local } = await import("./local.mjs");
    const uid = p.perfil ?? tecnico;
    if (typeof uid !== "string" || uid.length !== 36) return false;
    try {
      await local("sesion", {}, "taller", uid);
    } catch {
      return false;
    }
    token = crypto.randomUUID();
    for (const [id, s] of sesiones) if (s.hasta < Date.now()) sesiones.delete(id);
    sesiones.set(token, { uid, hasta: Date.now() + maxAge * 1000 });
  } else {
    if (p.modo || p.perfil || !p.email || !p.password || !/^\d{6}$/.test(p.codigo)) return false;
    const reserva = await reservar("titular");
    if (reserva.bloqueo) return reserva.bloqueo;
    const { auth } = supabase();
    const { data, error } = await auth.signInWithPassword({ email: p.email, password: p.password });
    if (error && ![400, 401, 403, 422].includes(error.status)) {
      await reserva.devolver();
      return responder(null, error.status === 429 ? 429 : 503);
    }
    if (error || !data.user || data.user.id !== process.env.TALLER_UID) return reserva.fallo();
    const factor = data.user.factors?.find((f) => f.factor_type === "totp" && f.status === "verified");
    if (!factor) return reserva.fallo();
    const challenge = await auth.mfa.challenge({ factorId: factor.id });
    if (challenge.error) {
      await reserva.devolver();
      return responder(null, 503);
    }
    const mfa = await auth.mfa.verify({
      factorId: factor.id,
      challengeId: challenge.data.id,
      code: p.codigo,
    });
    if (mfa.error) return reserva.fallo();
    token = mfa.data.access_token;
    maxAge = Math.min(maxAge, mfa.data.expires_in);
    const usuario = await validar(token);
    if (!usuario) return reserva.fallo();
    if ((await reserva.liberar(usuario.client)).error) return responder(null, 503);
  }
  ctx.cookies.set(cookie, token, { ...flags, maxAge });
  return true;
}
export function salir(ctx) {
  sesiones.delete(ctx.cookies.get(cookie)?.value);
  ctx.cookies.delete(cookie, flags);
  if (porCorreo()) ctx.cookies.delete(temporal, flags);
}
export function invalidarPrueba(uid) {
  if (ficticio) for (const [id, s] of sesiones) if (s.uid === uid) sesiones.delete(id);
}
async function validar(token) {
  const client = supabase(token);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user?.id) return null;
  const titular = data.user.id === process.env.TALLER_UID;
  if (!titular && !conInvitado()) return null;
  if (porCorreo()) {
    const esperado = titular ? correoTitular() : correoInvitado();
    if (!esperado || data.user.email?.toLowerCase() !== esperado || !data.user.email_confirmed_at) return null;
  }
  const rpc = async (accion, p = {}, nombre = "taller") => {
    const res = await client.rpc(nombre, { accion, p });
    if (res.error) throw res.error;
    return res.data;
  };
  // La base comprueba el método de acceso elegido y el titular en cada consulta.
  let tecnico;
  try {
    tecnico = await rpc("sesion");
  } catch (e) {
    if (e.code === "42501") return null;
    throw e;
  }
  if (tecnico?.id !== data.user.id || tecnico.administrador !== titular) return null;
  // La titularidad sigue ligada al UUID. Sólo la sesión validada por la base
  // puede extender los permisos operativos a la cuenta invitada.
  if (!titular && tecnico.adminDelegado === true) tecnico = { ...tecnico, administrador: true };
  return { rpc, client, titular, tecnico, pases: crearPases(token) };
}
export async function sesion(ctx) {
  if (!disponible(ctx)) return null;
  const token = ctx.cookies.get(cookie)?.value;
  if (!token) return null;
  if (ficticio) {
    const s = sesiones.get(token);
    if (ctx.url.hostname !== "127.0.0.1" || !s || s.hasta <= Date.now()) return null;
    const { local } = await import("./local.mjs");
    const rpc = (accion, p, funcion) => local(accion, p, funcion, s.uid);
    try {
      return { rpc, tecnico: await rpc("sesion"), pases: crearPases(token) };
    } catch (e) {
      if (e.code === "42501") return null;
      throw e;
    }
  }
  return validar(token);
}
