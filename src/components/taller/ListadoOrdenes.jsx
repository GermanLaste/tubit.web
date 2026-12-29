import { ChevronRight, UserRound } from "lucide-react";
import { activa } from "./filtrarOrdenes.js";
import { dia, fechaCorta } from "./util.js";

export function MasResultados({ pagina, nombre }) {
  if (pagina.pendiente) return <p role="status">Buscando {nombre}…</p>;
  if (!pagina.mas) return null;
  return (
    <div className="atajos">
      {pagina.error && <p role="status">{pagina.error}</p>}
      <button onClick={pagina.mas}>{pagina.error ? "Reintentar búsqueda" : "Ver más " + nombre}</button>
    </div>
  );
}

export default function ListadoOrdenes({ filas, tecnicos, abrir, actual, hoyLocal, historial = false }) {
  const nombres = new Map(tecnicos.map(t => [t.id, t.nombre]));
  return (
    <>
      <div className="titulos" aria-hidden="true">
        <span>Orden</span>
        <span>Cliente</span>
        <span>Equipo</span>
        <span>Estado</span>
        <span>{historial ? "Ingreso" : "Contacto"}</span>
        <span>A cargo de</span>
      </div>
      {filas.map((o) => (
        <button
          className="renglon"
          id={(historial ? "historial-" : "orden-") + o.id}
          aria-current={actual === o.id ? "true" : undefined}
          key={o.id}
          onClick={e => abrir(o.id, e.currentTarget)}
        >
          <span className="folio">#{o.folio}</span>
          <span className="persona">{o.cliente}</span>
          <span className="equipoNombre">{o.equipo}</span>
          <span className="estado" data-estado={o.estado}>
            {o.estado}
          </span>
          {historial ? <span>{fechaCorta(o.fecha)}</span> : (
            <span className={o.contacto && o.contacto < hoyLocal && activa(o) ? "vencido" : ""}>
              {o.contacto === hoyLocal ? "Hoy" : o.contacto ? dia(o.contacto) : "Sin fecha"}
            </span>
          )}
          <span className="responsable">
            <UserRound size={14} />
            {o.tecnico ? nombres.get(o.tecnico) || "Técnico" : "Sin asignar"}
          </span>
          <ChevronRight size={16} />
        </button>
      ))}
    </>
  );
}
