import { disponible, sesion, origen, privado, responder, ficticio } from "../../server/acceso";
import { archivosDe, purgar } from "../../server/archivos";
import { EntradaInvalida, leerFoto, leerJSON } from "../../server/entrada";
import { preparar, limpiar, limite, uuid, derivar, publicable } from "../../server/imagenes";

export const prerender = false;
export async function GET(ctx) {
  if (!disponible(ctx)) return responder(null, 404);
  try {
    const user = await sesion(ctx);
    if (!user) return responder(null, 401);
    if (!ficticio && !user.tecnico.administrador) return responder(null, 403);
    const dato = user.pases.leer(ctx.url.searchParams.get("pase"));
    if (!dato) return responder(null, 410);
    await user.rpc("leer", { orden: dato.orden, id: dato.id }, "trabajos");
    const original = ctx.url.searchParams.has("original");
    const bytes = await archivosDe(user.client)(original ? "original" : "mini", dato.id, "leer");
    return new Response(bytes, {
      headers: {
        ...privado,
        ...(original
          ? {
              "Content-Type": "application/octet-stream",
              "Content-Disposition": "attachment; filename=foto-privada",
            }
          : { "Content-Type": "image/jpeg" }),
      },
    });
  } catch {
    return responder(null, 404);
  }
}
async function subir(request, rpc, archivo) {
  const data = await leerFoto(request, limite),
    orden = data.get("orden"),
    file = data.get("foto"),
    tipo = data.get("tipo");
  if (
    !uuid.test(orden) || data.getAll("foto").length !== 1 ||
    !file?.size ||
    file.size > limite ||
    !["Ingreso", "Proceso", "Resultado"].includes(tipo)
  )
    return responder(null, 422);
  await rpc("ver", { orden });
  const bytes = Buffer.from(await file.arrayBuffer());
  const imagen = await preparar(bytes).catch(() => null);
  if (!imagen) return responder(null, 415);
  const id = crypto.randomUUID();
  await archivo("original", id, "subir", bytes);
  try {
    await archivo("mini", id, "subir", imagen.mini);
  } catch {
    await archivo("original", id, "borrar");
    throw Error();
  }
  const res = await rpc("agregar", { orden, id, tipo, huella: imagen.huella });
  if (res.id !== id) {
    await archivo("original", id, "borrar");
    await archivo("mini", id, "borrar");
  }
  return responder({ duplicada: res.id !== id });
}
export async function POST(ctx) {
  if (!disponible(ctx)) return responder(null, 404);
  try {
    if (!origen(ctx)) return responder(null, 403);
    const user = await sesion(ctx);
    if (!user) return responder(null, 401);
    if (!ficticio && !user.tecnico.administrador) return responder(null, 403);
    const rpc = (accion, p) => user.rpc(accion, p, "trabajos");
    const archivo = archivosDe(user.client);
    const { request } = ctx;
    if (request.headers.get("content-type")?.startsWith("multipart/form-data"))
      return await subir(request, rpc, archivo);
    const { accion, orden, id, tipo, datos, revision } = await leerJSON(request);
    if (!user.tecnico.administrador && !["ver", "guardar", "clasificar"].includes(accion))
      return responder(null, 403);
    if (!uuid.test(orden)) return responder(null, 422);
    if (accion === "ver") {
      if (user.tecnico.administrador) await purgar(rpc, archivo);
      const r = await rpc("ver", { orden });
      for (const f of r.fotos) f.pase = user.pases.emitir(orden, f.id);
      return responder(r);
    }
    if (accion === "guardar") {
      if (revision != null && (typeof revision !== "string" || !uuid.test(revision)))
        return responder(null, 422);
      const d = limpiar(datos);
      if (!d) return responder(null, 422);
      return responder(await rpc(accion, { orden, datos: d, revision }));
    }
    if (accion === "publicar") {
      const r = await rpc("ver", { orden });
      if (revision && (revision !== r.revision || r.publicado)) return responder(null, 409);
      if (!revision || !publicable(r.borrador))
        return responder(null, 422);
      const archivos = [];
      try {
        for (const s of r.borrador.seleccion) {
          const bytes = await derivar(await archivo("original", s.id, "leer"), s.recorte);
          const clave = crypto.randomUUID();
          await archivo("publico", clave, "subir", bytes);
          archivos.push(clave);
        }
        return responder(await rpc(accion, { orden, revision, archivos }));
      } catch (e) {
        // Una respuesta perdida puede corresponder a una publicación confirmada.
        const actual = await rpc("ver", { orden });
        if (!actual.publicado) await Promise.all(archivos.map((id) => archivo("publico", id, "borrar")));
        if (actual.revision !== revision || actual.publicado) return responder(null, 409);
        throw e;
      }
    }
    if (["clasificar", "borrar", "retirar"].includes(accion)) {
      await rpc(accion, { orden, id, tipo });
      if (user.tecnico.administrador) await purgar(rpc, archivo);
      return responder({});
    }
    return responder(null, 400);
  } catch (e) {
    if (e instanceof EntradaInvalida) return responder(null, e.estado);
    if (e.code === "PT409") return responder(null, 409);
    if (e.code === "42501") return responder(null, 403);
    return responder(null, e.code?.match(/^(22|23|P0)/) ? 422 : 503);
  }
}
