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
import { ocultarTelefono } from "../../lib/telefono.js";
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
    if (accion === "ingresar") {
      const resultado = await ingresar(ctx, datos);
      if (resultado instanceof Response) return resultado;
      return resultado === true ? responder({}) : responder(null, 401);
    }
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
    const consultar = async p => {
      const resultado = await usuario.rpc(accion, p);
      if (!usuario.tecnico.administrador && (accion === "hoy" || accion === "ficha")) {
        for (const fila of [resultado, ...(resultado.ordenes || []), ...(resultado.filas || [])]) {
          if (fila.telefono) fila.telefono = ocultarTelefono(fila.telefono);
        }
      }
      return responder(resultado);
    };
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
    if (["archivar", "restaurarCliente", "archivarOrden", "restaurarOrden"].includes(accion)) {
      if (!esClave(datos?.id)) return responder(null, 422);
      return responder(await usuario.rpc(accion, { id: datos.id }));
    }
    if (accion === "eliminarBorrador") {
      if (!esClave(datos?.intento) || datos.original?.intento !== datos.intento) return responder(null, 422);
      return responder(await usuario.rpc(accion, { intento: datos.intento, original: datos.original }));
    }
    if (accion === "hoy" && datos?.seccion !== undefined) {
      const { seccion, consulta = "", responsable = "", cursor } = datos;
      const privadas = ["clientes", "sugerencias", "archivados", "historial", "papeleraOrdenes"];
      if (!["inicio", "cerradas", ...privadas].includes(seccion))
        return responder(null, 422);
      if (!usuario.tecnico.administrador && privadas.includes(seccion))
        return responder(null, 403);
      if (typeof consulta !== "string" || consulta.length > 280 ||
          (responsable !== "" && responsable !== "sin" && !esClave(responsable)))
        return responder(null, 422);
      if (seccion === "historial" && !esClave(consulta)) return responder(null, 422);
      const p = { seccion, consulta: consulta.trim(), responsable };
      if (cursor !== undefined) {
        if (["cerradas", "historial", "papeleraOrdenes"].includes(seccion) && Number.isSafeInteger(cursor?.folio) && cursor.folio > 0)
          p.cursor = { folio: cursor.folio };
        else if (["clientes", "archivados"].includes(seccion) && esClave(cursor?.id) &&
                 typeof cursor.nombre === "string" && cursor.nombre.length <= 240)
          p.cursor = { id: cursor.id, nombre: cursor.nombre };
        else return responder(null, 422);
      }
      return await consultar(p);
    }
    if (!["hoy", "borrador", "recibir", "corregirIngreso", "ficha", "estado"].includes(accion)) return responder(null, 400);
    const p = {};
    for (const [key, max] of Object.entries(limites)) {
      if (datos[key] == null) continue;
      if (typeof datos[key] !== "string" || datos[key].length > max) return responder(null, 422);
      p[key] = datos[key].trim();
    }
    // Si la ficha aún no tiene revisión, 001–009 aceptan la escritura
    // anterior y 011 la rechaza con conflicto para que se recargue.
    if (accion === "estado" && (datos.revisionEstado !== undefined || datos.intento !== undefined)) {
      if (!esClave(p.intento) || !Number.isSafeInteger(datos.revisionEstado) || datos.revisionEstado < 0)
        return responder(null, 422);
      p.revisionEstado = datos.revisionEstado;
    }
    if (accion === "recibir" || accion === "borrador") {
      if (!esClave(p.intento)) return responder(null, 422);
      if (datos.revisionBorrador !== undefined) {
        if (!Number.isSafeInteger(datos.revisionBorrador) || datos.revisionBorrador < 1 ||
            datos.revisionBorrador > 2147483647) return responder(null, 422);
        p.revisionBorrador = datos.revisionBorrador;
      }
    }
    if (accion === "corregirIngreso") {
      if (!Number.isSafeInteger(datos.versionIngreso) || datos.versionIngreso < 1) return responder(null, 422);
      p.versionIngreso = datos.versionIngreso;
    }
    if (accion === "recibir" || accion === "corregirIngreso") {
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
    return await consultar(p);
  } catch (err) {
    if (err instanceof EntradaInvalida) return responder(null, err.estado);
    if (err.code === "PT409") return responder(null, 409);
    if (err.code === "42501") return responder(null, 403);
    if (err.code?.match(/^(22|23|P0)/)) return responder(null, 422);
    return responder(null, 503);
  }
}
