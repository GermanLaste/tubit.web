import {
  sesion,
  disponible,
  ingresar,
  ingresarConClave,
  guardarClave,
  conInvitado,
  pedirEnlace,
  confirmarEnlace,
  salir,
  origen,
  responder,
  ficticio,
  invalidarPrueba,
} from "../../server/acceso";
import { whatsapp } from "../../lib/contacto";
import { EntradaInvalida, leerJSON } from "../../server/entrada";

export const prerender = false;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const esClave = (v) => typeof v === "string" && uuid.test(v);
const limites = {
  intento: 36,
  cliente: 120,
  clienteId: 36,
  telefono: 32,
  equipo: 280,
  falla: 3000,
  accesorios: 500,
  danos: 500,
  enciende: 20,
  preservar: 500,
  costo: 13,
  contacto: 10,
  id: 36,
  estado: 32,
  motivo: 500,
  diagnostico: 3000,
};
export async function ALL(ctx) {
  if (!disponible(ctx)) return responder(null, 404);
  const { request } = ctx;
  try {
    if (request.method !== "POST") return responder(null, 401);
    if (!origen(ctx)) return responder(null, 403);
    const { accion, datos = {} } = await leerJSON(request);
    if (accion === "enlace") return await pedirEnlace(ctx, datos);
    if (accion === "confirmarEnlace") return await confirmarEnlace(ctx, datos);
    if (accion === "ingresarConClave") return await ingresarConClave(ctx, datos);
    if (accion === "guardarClave") return await guardarClave(ctx, datos);
    if (accion === "ingresar")
      return (await ingresar(ctx, datos)) ? responder({}) : responder(null, 401);
    if (accion === "salir") {
      salir(ctx);
      return responder({});
    }
    const usuario = await sesion(ctx);
    if (!usuario) return responder(null, 401);
    if (!ficticio && (["altaTecnico", "habilitarTecnico"].includes(accion) ||
        (accion === "asignar" && !conInvitado())))
      return responder(null, 403);
    if (
      !usuario.tecnico.administrador &&
      !["hoy", "ficha", "estado", "verInforme", "guardarInforme", "emitirInforme"].includes(accion)
    )
      return responder(null, 403);
    if (accion === "altaTecnico") {
      const nombre = typeof datos?.nombre === "string" ? datos.nombre.trim().replace(/\s+/g, " ") : "";
      const uid = ficticio ? crypto.randomUUID() : datos?.uid;
      if (!esClave(uid) || nombre.length < 2 || nombre.length > 60) return responder(null, 422);
      return responder(await usuario.rpc(accion, { nombre, uid }));
    }
    if (accion === "habilitarTecnico") {
      if (!esClave(datos?.id) || typeof datos.habilitado !== "boolean") return responder(null, 422);
      const r = await usuario.rpc(accion, { id: datos.id, habilitado: datos.habilitado });
      if (!datos.habilitado) invalidarPrueba(datos.id);
      return responder(r);
    }
    if (accion === "asignar") {
      if (!esClave(datos?.id) || ![datos.tecnico, datos.anterior].every((x) => x === null || esClave(x)))
        return responder(null, 422);
      return responder(
        await usuario.rpc(accion, { id: datos.id, tecnico: datos.tecnico, anterior: datos.anterior }),
      );
    }
    if (["verInforme", "guardarInforme", "emitirInforme"].includes(accion)) {
      if (!esClave(datos?.id)) return responder(null, 422);
      const p = { id: datos.id };
      if (accion !== "verInforme") {
        if (!esClave(datos.intento) || !Number.isSafeInteger(datos.revision) || datos.revision < 0)
          return responder(null, 422);
        p.intento = datos.intento;
        p.revision = datos.revision;
        for (const [k, max] of Object.entries({ pruebas: 3000, resultado: 5000, recomendacion: 3000 })) {
          if (typeof datos[k] !== "string" || datos[k].length > max) return responder(null, 422);
          p[k] = datos[k].trim();
        }
        if (accion === "emitirInforme" && !p.resultado) return responder(null, 422);
      }
      return responder(await usuario.rpc(accion, p, "informes"));
    }
    if (accion === "equipos") {
      if (typeof datos.clienteId !== "string" || datos.clienteId.length !== 36)
        return responder(null, 422);
      return responder(await usuario.rpc(accion, { clienteId: datos.clienteId }, "equipos_cliente"));
    }
    if (accion === "hoy" && !usuario.tecnico.administrador && datos.seccion && datos.seccion !== "inicio") return responder(null, 403);
    if (!["hoy", "borrador", "recibir", "ficha", "estado"].includes(accion)) return responder(null, 400);
    const p = {};
    for (const [key, max] of Object.entries(limites)) {
      if (datos[key] == null) continue;
      if (typeof datos[key] !== "string" || datos[key].length > max) return responder(null, 422);
      p[key] = datos[key].trim();
    }
    if (accion === "recibir") {
      if (
        !p.cliente ||
        !p.equipo ||
        !p.falla ||
        (p.costo && !/^\d{1,10}(\.\d{1,2})?$/.test(p.costo)) ||
        (p.telefono &&
          (!/^[+0-9 ()-]+$/.test(p.telefono) || p.telefono.replace(/\D/g, "").length < 6)) ||
        (p.contacto && !p.telefono)
      )
        return responder(null, 422);
      p.canal = "WhatsApp +" + whatsapp.split("/").pop();
    }
    return responder(await usuario.rpc(accion, p));
  } catch (err) {
    if (err instanceof EntradaInvalida) return responder(null, err.estado);
    if (err.code === "PT409") return responder(null, 409);
    if (err.code === "42501") return responder(null, 403);
    if (err.code?.match(/^(22|23|P0)/)) return responder(null, 422);
    return responder(null, 503);
  }
}
