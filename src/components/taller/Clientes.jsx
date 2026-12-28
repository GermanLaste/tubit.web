import { Telefono } from "./Telefono.jsx";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, Plus, RotateCcw, Search, Trash2, UserRound, Users } from "lucide-react";
import { coincide, fecha } from "./util.js";
import useListado from "./useListado.js";
import "./clientes.css";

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

export default function Clientes({ lista, recibir, pedir, gestionar, ocupado, ficha, visible,
  directorio: filtros, cambiarDirectorio, seleccionarCliente: elegir }) {
  const { q, papelera, persona } = filtros;
  const buscar = q => cambiarDirectorio({ ...filtros, q });
  const cambiar = papelera => cambiarDirectorio({ ...filtros, papelera });
  const [aviso, avisar] = useState("");
  const titulo = useRef(null);
  const directorio = useRef(null);
  const historial = useRef(null);
  const volver = useRef(null);
  const seccion = papelera ? "archivados" : "clientes";
  const pagina = useListado(pedir, lista.cerradas ? seccion : null, q.trim(), "", lista);
  const personas = lista.cerradas ? pagina.filas :
    lista.clientes.filter(c => [c.nombre, c.telefono].some(x => coincide(x, q)));
  // El nombre identifica la tarjeta en pantalla. Sólo el id selecciona sus órdenes.
  const ordenes = useListado(pedir, persona ? "historial" : null, persona?.id, "", lista);

  useEffect(() => {
    if (!visible) return;
    const destino = persona ? historial.current : directorio.current;
    if (!destino && !persona) return;
    // El panel también mueve el foco al cambiar de vista.
    const frame = requestAnimationFrame(() => {
      if (destino) {
        const boton = document.getElementById(destino.id);
        if (boton) {
          window.scrollTo(0, destino.y);
          boton.focus({ preventScroll: true });
          if (persona) historial.current = null;
          else directorio.current = null;
          return;
        }
      }
      window.scrollTo(0, 0);
      titulo.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [persona, visible]);

  function mover(c) {
    const referencia = c.nombre + " · " + c.id.slice(0, 5);
    const pregunta = papelera
      ? "¿Restaurás a " + referencia + " en el directorio?"
      : "¿Movés a " + referencia + " a la papelera? Se oculta del directorio y las sugerencias. Las órdenes se conservan y podés restaurar al cliente.";
    if (!confirm(pregunta)) return;
    gestionar(papelera ? "restaurarCliente" : "archivar", { id: c.id }, () => {
      avisar(referencia + (papelera ? " volvió al directorio." : " está en la papelera."));
      volver.current?.focus();
    });
  }

  if (!visible) return null;
  if (persona) {
    const tecnicos = new Map(lista.tecnicos.map(t => [t.id, t.nombre]));
    return (
      <section>
        <div className="encabezado">
          <h1 ref={titulo} tabIndex={-1}>Historial de órdenes</h1>
          <button onClick={() => elegir(null)}>
            <ArrowLeft size={16} /> Volver a {papelera ? "la papelera" : "Clientes"}
          </button>
        </div>
        <div className="datosHistorial">
          <h2>{persona.nombre}</h2>
          <p><Telefono key={persona.id} numero={persona.telefono} /> · {persona.id.slice(0, 5)} · Activas y cerradas</p>
        </div>
        {!!ordenes.filas.length && <div className="listado">
          <div className="titulos" aria-hidden="true">
            <span>Orden</span><span>Cliente</span><span>Equipo</span><span>Estado</span>
            <span>Ingreso</span><span>A cargo de</span>
          </div>
          {ordenes.filas.map(o => (
            <button className="renglon" key={o.id} id={"historial-" + o.id} onClick={e => {
              historial.current = { id: e.currentTarget.id, y: window.scrollY };
              ficha(o.id);
            }}>
              <span className="folio">#{o.folio}</span>
              <span className="persona">{o.cliente}</span>
              <span className="equipoNombre">{o.equipo}</span>
              <span className="estado" data-estado={o.estado}>{o.estado}</span>
              <span>{fecha(o.fecha, { dateStyle: "short" })}</span>
              <span className="responsable">
                <UserRound size={14} /> {o.tecnico ? tecnicos.get(o.tecnico) || "Técnico" : "Sin asignar"}
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>}
        <MasResultados pagina={ordenes} nombre="órdenes" />
        {!ordenes.filas.length && !ordenes.pendiente && !ordenes.error &&
          <p className="vacio" role="status">Este cliente no tiene órdenes.</p>}
      </section>
    );
  }

  return (
    <section>
      <div className="encabezado">
        <h1 ref={titulo} tabIndex={-1}>Clientes</h1>
        <label className="buscar">
          <Search size={17} />
          <input type="search" placeholder="Nombre o teléfono" aria-label="Buscar cliente"
            maxLength={280} value={q} onChange={e => buscar(e.target.value)} />
        </label>
      </div>
      {lista.cerradas && <div className="filtros" role="group" aria-label="Ver clientes">
        {[false, true].map(enPapelera => (
          <button key={String(enPapelera)} ref={papelera === enPapelera ? volver : null}
            aria-pressed={papelera === enPapelera} disabled={ocupado}
            onClick={() => { cambiar(enPapelera); avisar(""); }}>
            {enPapelera ? <><Trash2 size={16} /> Papelera</> : <><Users size={16} /> Directorio</>}
          </button>
        ))}
      </div>}
      <p role="status" className="avisoDirectorio">{aviso}</p>
      <div className="directorio">
        {personas.map(c => (
          <article key={c.id}>
            <div className="tituloCliente">
              <h2>{c.nombre}</h2>
              {!papelera && lista.cerradas && (
                <button className="quitarCliente" title="Mover a la papelera"
                  aria-label={"Mover a la papelera a " + c.nombre + " · " + c.id.slice(0, 5)}
                  disabled={ocupado} onClick={() => mover(c)}>
                  <Trash2 size={17} />
                </button>
              )}
            </div>
            <p><Telefono numero={c.telefono} /> · {c.id.slice(0, 5)}</p>
            {c.ultimoFolio && (
              <p className="ultimoEquipo">
                Último ingreso <strong>#{c.ultimoFolio}</strong> · {c.ultimoEquipo}
              </p>
            )}
            <div className="atajos">
              <button id={"cliente-" + c.id} onClick={e => {
                directorio.current = { id: e.currentTarget.id, y: window.scrollY };
                elegir(c);
              }}>
                <Search size={16} /> Buscar órdenes
              </button>
              {papelera ? (
                <button disabled={ocupado} onClick={() => mover(c)}>
                  <RotateCcw size={16} /> Restaurar
                </button>
              ) : (
                <button className="principal" onClick={() => recibir({
                  intento: crypto.randomUUID(), cliente: c.nombre, clienteId: c.id, telefono: c.telefono || "",
                })}>
                  <Plus size={16} /> Recibir
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      <MasResultados pagina={pagina} nombre="clientes" />
      {!personas.length && !pagina.pendiente && !pagina.error && (
        <p className="vacio">
          {q ? "Sin coincidencias." : papelera ? "La papelera está vacía." :
            "Los clientes aparecen al confirmar una recepción."}
        </p>
      )}
    </section>
  );
}
