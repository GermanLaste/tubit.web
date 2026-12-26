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
};
export function responder(data, status = 200) {
  return Response.json(data, { status, headers: privado });
}
export function disponible({ url }) {
  if (ficticio) return url.hostname === "127.0.0.1";
  // El servidor privado requiere una activación explícita, separada de las credenciales.
  if (process.env.TALLER_ACCESO !== "solo-titular") return false;
  if (process.env.CONTEXT && process.env.CONTEXT !== "production") return false;
  const { TALLER_ORIGIN, TALLER_UID, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
  return (
    url.protocol === "https:" &&
    url.origin === TALLER_ORIGIN &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(TALLER_UID || "") &&
    !!SUPABASE_URL?.startsWith("https://") &&
    !!SUPABASE_PUBLISHABLE_KEY
  );
}
export function origen({ request, url }) {
  return disponible({ url }) && request.headers.get("origin") === url.origin;
}
export function supabase(token) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
  if (!SUPABASE_URL?.startsWith("https://") || !SUPABASE_PUBLISHABLE_KEY)
    throw Error("Falta configuración");
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: token ? { headers: { Authorization: "Bearer " + token } } : undefined,
  });
}
export async function ingresar(ctx, p) {
  if (!disponible(ctx)) return false;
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
    const { auth } = supabase();
    const { data, error } = await auth.signInWithPassword({ email: p.email, password: p.password });
    if (error || !data.user || data.user.id !== process.env.TALLER_UID) return false;
    const factor = data.user.factors?.find((f) => f.factor_type === "totp" && f.status === "verified");
    if (!factor) return false;
    const challenge = await auth.mfa.challenge({ factorId: factor.id });
    if (challenge.error) return false;
    const mfa = await auth.mfa.verify({
      factorId: factor.id,
      challengeId: challenge.data.id,
      code: p.codigo,
    });
    if (mfa.error) return false;
    token = mfa.data.access_token;
    maxAge = Math.min(maxAge, mfa.data.expires_in);
    if (!(await validar(token))) return false;
  }
  ctx.cookies.set(cookie, token, { ...flags, maxAge });
  return true;
}
export function salir(ctx) {
  sesiones.delete(ctx.cookies.get(cookie)?.value);
  ctx.cookies.delete(cookie, flags);
}
export function invalidarPrueba(uid) {
  if (ficticio) for (const [id, s] of sesiones) if (s.uid === uid) sesiones.delete(id);
}
async function validar(token) {
  const client = supabase(token);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user || data.user.id !== process.env.TALLER_UID) return null;
  const rpc = async (accion, p = {}, nombre = "taller") => {
    const res = await client.rpc(nombre, { accion, p });
    if (res.error) throw res.error;
    return res.data;
  };
  // La propia política exige aal2 y cuenta habilitada en cada consulta.
  let tecnico;
  try {
    tecnico = await rpc("sesion");
  } catch (e) {
    if (e.code === "42501") return null;
    throw e;
  }
  if (tecnico?.id !== data.user.id || tecnico.administrador !== true) return null;
  return { rpc, client, tecnico, pases: crearPases(token) };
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
