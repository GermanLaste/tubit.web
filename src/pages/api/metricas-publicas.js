// Activación opcional. Un registro por clic, sin identificadores ni texto libre.
export const prerender = false;
const permitido = /^(inicio|reparacion-de-pc|mantenimiento-de-pc|armado-de-pc|reparacion-de-notebooks|contacto|trabajos)\.(menu|selector|contenido|pie)$/;
export function POST({ request, url }) {
  if (process.env.TUBIT_MEDIR_CONSULTAS !== "1") return new Response(null, { status: 404 });
  const evento = request.headers.get("x-tubit-click");
  if (request.headers.get("origin") !== url.origin || request.body || !evento || !permitido.test(evento))
    return new Response(null, { status: 400 });
  console.info("consulta_whatsapp", evento);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
