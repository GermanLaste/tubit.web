import { coincide } from "./util.js";

export const activa = ({ estado }) => estado !== "Entregado" && estado !== "Cancelado";

// Los filtros se superponen. Una orden lista también puede requerir contacto.
export function agruparOrdenes({ ordenes, cerradas }, responsable, hoy) {
  const asignadas = responsable
    ? ordenes.filter(o => (o.tecnico ?? "sin") === responsable)
    : ordenes;
  const grupos = { Activas: [], Contactar: [], Listas: [], Cerradas: [] };
  for (const orden of asignadas) {
    if (!activa(orden)) {
      grupos.Cerradas.push(orden);
      continue;
    }
    grupos.Activas.push(orden);
    if (orden.contacto && orden.contacto <= hoy) grupos.Contactar.push(orden);
    if (orden.estado === "Listo") grupos.Listas.push(orden);
  }
  const cantidades = Object.fromEntries(Object.entries(grupos).map(([k, filas]) => [k, filas.length]));
  // Con paginación, el inicio sólo trae los totales del archivo por técnico.
  if (cerradas) {
    cantidades.Cerradas = responsable
      ? cerradas[responsable] ?? 0
      : Object.values(cerradas).reduce((total, n) => total + n, 0);
  }
  return { grupos, cantidades, asignadas };
}

export function buscarOrdenes(ordenes, termino) {
  if (/^#\d+$/.test(termino)) return ordenes.filter(o => "#" + o.folio === termino);
  return ordenes.filter(o =>
    [o.cliente, o.telefono, "#" + o.folio, o.equipo].some(campo => coincide(campo, termino)),
  );
}

export function unirOrdenes(locales, pagina) {
  if (!pagina.length) return locales;
  if (!locales.length) return pagina;
  // Una orden puede haberse cerrado entre la carga inicial y la búsqueda.
  const ids = new Set(locales.map(o => o.id));
  return locales.concat(pagina.filter(o => !ids.has(o.id)));
}
