import { lazy, Suspense, useRef, useState } from "react";
import { ArrowLeft, Camera, Clock, FileText, Printer, Save, SlidersHorizontal, Trash2 } from "lucide-react";
import { Asignacion } from "./Equipo.jsx";
import { Telefono } from "./Telefono.jsx";
import { estados, fecha } from "./util.js";

const Fotos = lazy(() => import("./Fotos.jsx").catch(() => ({
  default: () => <p role="alert">No se pudo abrir Fotos. Guardá tus cambios y recargá la página.</p>,
})));

export default function Ficha({
  orden,
  fotosPendientes,
  seguimiento,
  ultima,
  exito,
  editarSeguimiento,
  guardar,
  ocupado,
  atras,
  imprimir,
  informe,
  administrador,
  ficticio,
  reparto,
  gestionar,
  tecnicos,
}) {
  const d = orden.constancia;
  const intento = useRef(null);
  const [revision, usarRevision] = useState(orden.revisionEstado);
  const [sucio, marcar] = useState(false);
  const [estado, cambiar] = useState(orden.estado),
    [tab, elegir] = useState("Seguimiento");
  // Al volver a Seguimiento, mantener el borrador y las subidas en curso.
  const [fotosAbiertas, abrirFotos] = useState(false);
  function seleccionarSeccion(nombre) {
    if (nombre === "Informe") return informe();
    if (nombre === "Fotos y trabajo") abrirFotos(true);
    elegir(nombre);
  }
  function eliminarOrden() {
    if (seguimiento.current || fotosPendientes.current) {
      alert("Guardá los cambios pendientes de la ficha antes de eliminar la orden.");
      return;
    }
    if (!confirm(`¿Mover la orden #${d.folio} a la papelera? Podés restaurarla desde Órdenes → Papelera con el mismo folio y su historial.`)) return;
    gestionar("archivarOrden", { id: orden.id }, () => {});
  }
  return (
    <section className="ficha">
      <h1 className="oculto">Ficha de reparación</h1>
      <div className="encabezado">
        <button className="volver" aria-label="Volver a órdenes" onClick={atras}>
          <ArrowLeft size={18} />
        </button>
        <h2 tabIndex={-1}>Orden #{d.folio}</h2>
        <button onClick={imprimir}>
          <Printer size={17} />
          Reimprimir
        </button>
      </div>
      <div className="bloque">
        <div className="clienteFicha">
          <h3>{d.cliente}</h3>
          <span className="estado" data-estado={orden.estado}>
            {orden.estado}
          </span>
        </div>
        <div className="resumenOrden">
          <p>{d.equipo} · {fecha(orden.versionesIngreso?.at(-1)?.fecha ?? d.fecha)}</p>
          {administrador && (
            <button className="eliminarOrden" disabled={ocupado} onClick={eliminarOrden}>
              <Trash2 size={16} /> Eliminar orden
            </button>
          )}
        </div>
        {reparto && administrador && <Asignacion {...{ orden, tecnicos, ocupado, gestionar }} />}
        <div className="filtros" role="group" aria-label="Secciones de la orden">
          {[
            ["Seguimiento", SlidersHorizontal],
            ["Informe", FileText],
            ...(administrador || ficticio ? [["Fotos y trabajo", Camera]] : []),
            ["Historial", Clock],
          ].map(([t, I]) => (
            <button
              key={t}
              aria-pressed={t === "Informe" ? undefined : tab === t}
              onClick={() => seleccionarSeccion(t)}
            >
              <I size={16} />
              {t}
            </button>
          ))}
        </div>
        <div hidden={tab !== "Seguimiento"}>
          <dl className="datosFicha">
            <div>
              <dt>Falla o pedido</dt>
              <dd>{d.falla}</dd>
            </div>
            <div>
              <dt>Teléfono</dt>
              <dd><Telefono numero={orden.telefono} permitir={administrador} vacio="Sin confirmar" /></dd>
            </div>
            <div>
              <dt>Revisión</dt>
              <dd>{d.costo == null ? "A acordar" : "ARS " + d.costo.toLocaleString("es-AR")}</dd>
            </div>
          </dl>
          <details className="extras">
            <summary>Detalles de ingreso</summary>
            <dl className="datosFicha">
              {[
                ["Accesorios", d.accesorios],
                ["Daños", d.danos],
                ["Enciende", d.enciende],
                ["Archivos a preservar", orden.preservar],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v || "Sin confirmar"}</dd>
                </div>
              ))}
            </dl>
          </details>
          {exito && <p role="status" className="guardadoFicha" tabIndex={-1}>Cambios guardados</p>}
          {ultima && <div className="bloque">
            <h3>Última versión guardada</h3>
            <p>{ultima.estado} · {ultima.contacto || "Sin fecha"}</p>
            <p style={{whiteSpace:"pre-wrap"}}>{ultima.diagnostico || "Sin diagnóstico"}</p>
            <p>Abajo quedan tus cambios. Compará y revisá los campos antes de guardar.</p>
            <button onClick={() => {
              if (confirm("¿Usar la última revisión como base y conservar tu edición para revisarla?")) {
                intento.current = null;
                usarRevision(ultima.revisionEstado);
              }
            }}>Comparé las versiones</button>
          </div>}
          <form id="seguimientoOrden" onChange={() => {
            seguimiento.current = true;
            editarSeguimiento();
            marcar(true);
          }}
            onSubmit={(e) => {
              e.preventDefault();
              const datos = { id: orden.id, ...Object.fromEntries(new FormData(e.target)) };
              if (orden.revisionEstado !== undefined) {
                datos.revisionEstado = revision;
                const contenido = JSON.stringify(datos);
                if (intento.current?.contenido !== contenido)
                  intento.current = { contenido, id: crypto.randomUUID() };
                datos.intento = intento.current.id;
              }
              guardar(datos);
            }}
          >
            <fieldset disabled={ocupado} className="camposFicha">
            <div className="pareja">
              <label>
                Estado
                <select name="estado" value={estado} onChange={(e) => cambiar(e.target.value)}>
                  {estados.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Próximo contacto
                <input type="date" name="contacto" defaultValue={orden.contacto || ""} />
              </label>
            </div>
            {estado === "Cancelado" && (
              <label>
                Motivo de cancelación
                <input name="motivo" required maxLength="500" pattern=".*\S.*" />
              </label>
            )}
            <label>
              Diagnóstico privado
              <textarea
                name="diagnostico"
                rows="2"
                defaultValue={orden.diagnostico || ""}
                maxLength="3000"
              />
            </label>
            {sucio && <p role="status">Sin guardar</p>}
            <p>Recibir el equipo no autoriza la reparación.</p>
            <button className="principal" disabled={ocupado}>
              <Save size={17} />
              Guardar cambios
            </button>
            </fieldset>
          </form>
        </div>
        {tab === "Historial" && <div>
          {orden.eventos.map((v, i) => (
            <p className="evento" key={i}>
              <b>{v.estado}</b> {v.motivo}
              <br />
              {fecha(v.fecha)} · {v.responsable}
            </p>
          ))}
        </div>}
        {fotosAbiertas && (administrador || ficticio) && <div inert={ocupado} hidden={tab !== "Fotos y trabajo"}>
          <Suspense fallback={<p role="status">Abriendo fotos…</p>}>
            <Fotos orden={orden.id} administrador={administrador} pendiente={fotosPendientes} />
          </Suspense>
        </div>}
      </div>
    </section>
  );
}
