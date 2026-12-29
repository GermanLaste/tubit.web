import { useMemo, useRef, useState } from "react";
import { ClipboardList, FilePenLine, Plus, RefreshCw, RotateCcw, Search, Trash2 } from "lucide-react";
import { fecha, hoy } from "./util.js";
import { activa, agruparOrdenes, buscarOrdenes, unirOrdenes } from "./filtrarOrdenes.js";
import { pedir } from "./pedir.js";
import useListado from "./useListado.js";
import ListadoOrdenes, { MasResultados } from "./ListadoOrdenes.jsx";
import "./papeleraOrdenes.css";

export default function Ordenes({
  lista,
  q,
  buscar,
  filtro,
  filtrar,
  recibir,
  ficha,
  id,
  administrador,
  responsable,
  filtrarTecnico,
  eliminar,
  gestionar,
  refrescar,
  ocupado,
}) {
  const hoyLocal = hoy();
  const { grupos, asignadas, cantidades } = useMemo(
    () => agruparOrdenes(lista, responsable, hoyLocal),
    [lista, responsable, hoyLocal],
  );
  const termino = q.trim();
  const historial = lista.cerradas && cantidades.Cerradas && (termino || filtro === "Cerradas");
  const papelera = administrador && filtro === "Papelera";
  const seccion = papelera ? "papeleraOrdenes" : historial ? "cerradas" : null;
  const pagina = useListado(pedir, seccion, termino, responsable, lista);
  const locales = useMemo(() => {
    if (papelera) return [];
    return termino ? buscarOrdenes(asignadas, termino) : grupos[filtro];
  }, [papelera, termino, asignadas, grupos, filtro]);
  const visibles = unirOrdenes(locales, pagina.filas);
  return (
    <section className="ordenes">
      <div className="encabezado">
        <h1 tabIndex={-1}>Órdenes</h1>
        <div className="atajos">
          {administrador ? (
            <button className="principal" onClick={() => recibir()}>
              <Plus size={18} />
              Recibir equipo
            </button>
          ) : (
            <span className="estado">A tu cargo</span>
          )}
          {!id && (
            <button
              className="actualizarOrdenes"
              title="Actualizar órdenes"
              aria-label="Actualizar órdenes"
              aria-disabled={ocupado}
              onClick={refrescar}
            >
              <RefreshCw size={17} />
            </button>
          )}
        </div>
      </div>
      <div className="buscarOrden">
        <label className="buscar">
          <Search size={18} />
          <input
            type="search"
            aria-label={papelera ? "Buscar por cliente, orden o equipo" : "Buscar por cliente, teléfono, orden o equipo"}
            maxLength={280}
            placeholder={papelera ? "Cliente, orden o equipo" : "Cliente, teléfono, orden o equipo"}
            value={q}
            onChange={(e) => buscar(e.target.value)}
          />
        </label>
        {administrador && (
          <select
            aria-label="Filtrar por técnico"
            value={responsable}
            onChange={(e) => filtrarTecnico(e.target.value)}
          >
            <option value="">Todos los técnicos</option>
            <option value="sin">Sin asignar</option>
            {lista.tecnicos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre}
                {!t.habilitado && " · Pausado"}
              </option>
            ))}
          </select>
        )}
        {administrador && !id && (
          <button className="papeleraOrdenes" aria-pressed={papelera}
            onClick={() => filtrar(papelera ? "Activas" : "Papelera")}>
            <Trash2 size={16} /> Papelera
          </button>
        )}
      </div>
      <div className="filtros">
        {Object.keys(cantidades).map((k) => (
          <button
            key={k}
            aria-pressed={!q && filtro === k}
            onClick={() => {
              buscar("");
              filtrar(k);
            }}
          >
            {k} <span aria-hidden="true">{cantidades[k]}</span>
          </button>
        ))}
      </div>
      {administrador && !responsable && !!lista.borradores.length && !q && filtro === "Activas" && (
        <div className="borradores">
          <h2>Borradores</h2>
          <div className="atajos">
            {lista.borradores.map((b) => (
              <div key={b.intento} className="atajos">
              <button onClick={() => recibir(b)}>
                <FilePenLine size={16} />
                {b.cliente || b.equipo || "Recepción sin nombre"}
              </button>
              <button disabled={ocupado} aria-label={"Eliminar borrador de " + (b.cliente || b.equipo || "recepción sin nombre")} onClick={() => eliminar(b)}>Eliminar</button>
              {b.fechaBorrador && <small>Guardado <time dateTime={b.fechaBorrador}>{fecha(b.fechaBorrador)}</time> · v{b.revisionBorrador}</small>}
              </div>
            ))}
          </div>
        </div>
      )}
      {papelera ? (
        <PapeleraOrdenes {...{ pagina, gestionar, ocupado }} filtrada={!!(termino || responsable)} />
      ) : <div className="listado">
        {!visibles.length ? !pagina.pendiente && !pagina.error && (
          <div className="vacio" role="status">
            <ClipboardList size={30} />
            <h2>{q ? "Sin coincidencias" : "Todo al día"}</h2>
            <p>{q ? "Probá con el folio o parte del nombre." : "No hay órdenes para este filtro."}</p>
          </div>
        ) : (
          <ListadoOrdenes filas={visibles} tecnicos={lista.tecnicos} abrir={ficha} actual={id} hoyLocal={hoyLocal} />
        )}
      </div>}
      <MasResultados pagina={pagina} nombre={papelera ? "órdenes eliminadas" : "órdenes cerradas"} />
    </section>
  );
}
function PapeleraOrdenes({ pagina, gestionar, ocupado, filtrada }) {
  const [aviso, avisar] = useState("");
  const titulo = useRef(null);
  function restaurar(o) {
    avisar("");
    gestionar("restaurarOrden", { id: o.id }, () => {
      avisar(`Orden #${o.folio} restaurada. Volvió a ${activa(o) ? "Activas" : "Cerradas"}.`);
      titulo.current?.focus();
    });
  }
  return (
    <>
      <h2 className="tituloPapelera" tabIndex={-1} ref={titulo}>Papelera de órdenes</h2>
      <p role="status" className="avisoDirectorio">{aviso}</p>
      {!pagina.filas.length && !pagina.pendiente && !pagina.error &&
        <p role="status">{filtrada ? "No hay órdenes eliminadas para esta búsqueda." : "La papelera está vacía."}</p>}
      <div className="directorio">
        {pagina.filas.map(o => (
          <article key={o.id}>
            <div className="tituloCliente">
              <h3>Orden #{o.folio}</h3>
              <span className="estado" data-estado={o.estado}>{o.estado}</span>
            </div>
            <p className="ultimoEquipo"><strong>{o.cliente}</strong> · {o.equipo}</p>
            <p>Eliminada el {fecha(o.eliminada)}</p>
            <div className="atajos">
              <button disabled={ocupado} aria-label={"Restaurar orden #" + o.folio} onClick={() => restaurar(o)}>
                <RotateCcw size={16} /> Restaurar
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
