import { galeria, archivo } from "../../server/archivos";
import { disponible } from "../../server/acceso";
import { uuid } from "../../server/imagenes";
export const prerender = false;
export async function GET({ url }) {
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  const id = url.searchParams.get("imagen");
  if (!disponible({ url })) return new Response(null, { status: 404, headers });
  try {
    const lista = await galeria();
    if (!id) return Response.json(lista, { headers });
    if (!uuid.test(id) || !lista.some((t) => t.imagenes.some((f) => f.id === id)))
      return new Response(null, { status: 404, headers });
    return new Response(await archivo("publico", id, "leer"), {
      headers: { ...headers, "Content-Type": "image/jpeg" },
    });
  } catch {
    return id
      ? new Response(null, { status: 404, headers })
      : Response.json([], { status: 503, headers });
  }
}
