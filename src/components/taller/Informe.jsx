import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Eye, FilePenLine, Printer, Save, ChevronDown } from "lucide-react";
import { fecha } from "./util.js";

const campos = [
  ["pruebas", "Pruebas realizadas", "¿Qué revisaste y en qué condiciones?", 3000],
  [
    "resultado",
    "Resultado de la revisión",
    "Describí las fallas que encontraste o lo que pudiste comprobar.",
    5000,
  ],
  ["recomendacion", "Recomendación", "¿Cuál sería el próximo paso?", 3000],
];
const textos = (doc) => Object.fromEntries(campos.map(([k]) => [k, doc?.[k] || ""]));

export default function Informe({
  inicial,
  id,
  pedido,
  consultar,
  tarea,
  ocupado,
  volver,
  cambios,
  limpiarError,
}) {
  const [registro, cargar] = useState(inicial);
  const { cabecera, versiones, borrador, revision } = registro;
  const origen = borrador || versiones[0];
  const [datos, escribir] = useState(() => textos(origen));
  const [modo, mostrar] = useState(origen?.version ? "emitido" : "editar");
  const [indice, elegir] = useState(0);
  const [aviso, avisar] = useState("");
  const [imprimir, solicitar] = useState(false);
  const titulo = useRef();
  const intento = useRef();
  const edicion = modo === "editar";
  const emitido = modo === "emitido";
  const documento = emitido ? versiones[indice] : datos;
  const sucio = campos.some(([k]) => datos[k] !== (origen?.[k] || ""));

  useEffect(() => {
    cambios.current = sucio;
    if (!sucio) return;
    const prevenir = (e) => {
      if (!cambios.current) return;
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", prevenir);
    return () => {
      cambios.current = false;
      window.removeEventListener("beforeunload", prevenir);
    };
  }, [sucio, cambios]);
  useEffect(() => {
    titulo.current.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [modo]);
  useEffect(() => {
    if (!imprimir || !emitido) return;
    let activo = true;
    document.fonts.ready.then(() => {
      if (!activo) return;
      solicitar(false);
      window.print();
    });
    return () => {
      activo = false;
    };
  }, [imprimir, emitido]);

  function cambiarModo(destino) {
    limpiarError();
    avisar("");
    elegir(0);
    mostrar(destino);
  }
  function guardar(emitir) {
    const accion = emitir ? "emitirInforme" : "guardarInforme";
    if (intento.current?.accion !== accion) intento.current = { accion, clave: crypto.randomUUID() };
    const solicitud = { ...datos, id, revision, intento: intento.current.clave };
    tarea(async () => {
      const actualizado = await consultar(accion, solicitud);
      intento.current = null;
      cargar(actualizado);
      escribir(textos(actualizado.borrador || actualizado.versiones[0]));
      cambiarModo(emitir ? "emitido" : "editar");
      if (emitir) solicitar(true);
      else avisar("Borrador guardado en la orden.");
    });
  }
  return (
    <section className="informe">
      <div className="encabezado">
        <h1 tabIndex={-1} ref={titulo}>
          {edicion ? "Informe de diagnóstico" : emitido ? "Informe emitido" : "Vista previa"}
        </h1>
        <button disabled={ocupado} onClick={volver}>
          <ArrowLeft size={17} />
          Volver a la orden
        </button>
      </div>
      <div className={edicion ? "redaccion" : "revisionInforme"}>
        {edicion ? (
          <form
            className="bloque"
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              if (!datos.resultado.trim()) {
                avisar("Escribí el resultado de la revisión para continuar.");
                e.currentTarget.elements.resultado.focus();
                return;
              }
              if (origen?.version && !sucio) {
                cambiarModo("emitido");
                return;
              }
              cambiarModo("previa");
            }}
          >
            <div className="clienteFicha">
              <h2>Orden #{cabecera.folio}</h2>
              <span className="estado">
                {sucio ? "Sin guardar" : borrador ? "Borrador guardado" : "Borrador"}
              </span>
            </div>
            <p>
              {cabecera.cliente} · {cabecera.equipo}
            </p>
            <details className="extras">
              <summary>
                Pedido al ingresar <ChevronDown size={16} />
              </summary>
              <p>{pedido}</p>
            </details>
            <p>Escribí para el cliente. Tus notas privadas quedan en Seguimiento.</p>
            {campos.map(([k, nombre, pista, max]) => (
              <label key={k}>
                {nombre} {k !== "resultado" && <small>(opcional)</small>}
                <textarea
                  name={k}
                  placeholder={pista}
                  maxLength={max}
                  rows={k === "resultado" ? 4 : 2}
                  required={k === "resultado"}
                  value={datos[k]}
                  disabled={ocupado}
                  onChange={(e) => {
                    limpiarError();
                    avisar("");
                    intento.current = null;
                    escribir({ ...datos, [k]: e.target.value });
                  }}
                />
              </label>
            ))}
            <p role="status">{aviso}</p>
            <div className="accionesInforme">
              <button type="button" disabled={ocupado || !sucio} onClick={() => guardar(false)}>
                <Save size={17} />
                Guardar borrador
              </button>
              <button className="principal" disabled={ocupado}>
                <Eye size={17} />
                Vista previa
              </button>
            </div>
            {!!versiones.length && (
              <button
                className="verEmitidos"
                type="button"
                disabled={ocupado}
                onClick={() => cambiarModo("emitido")}
              >
                Ver informes emitidos ({versiones.length})
              </button>
            )}
          </form>
        ) : (
          <div className="accionesInforme">
            {emitido && versiones.length > 1 && (
              <select
                aria-label="Versión del informe"
                value={indice}
                onChange={(e) => elegir(Number(e.target.value))}
              >
                {versiones.map((v, i) => (
                  <option key={v.version} value={i}>
                    Versión {v.version} · {fecha(v.fecha)}
                  </option>
                ))}
              </select>
            )}
            <button disabled={ocupado} onClick={() => cambiarModo("editar")}>
              <FilePenLine size={17} />
              {emitido
                ? borrador || sucio
                  ? "Volver al borrador"
                  : indice
                    ? "Editar la última versión"
                    : "Nueva versión"
                : "Editar"}
            </button>
            <button
              className="principal"
              disabled={ocupado}
              onClick={() => (emitido ? solicitar(true) : guardar(true))}
            >
              <Printer size={17} />
              {emitido ? "Reimprimir A4" : "Emitir e imprimir A4"}
            </button>
          </div>
        )}
        <div className="muestra">
          <p className="leyendaInforme">
            {edicion
              ? "Vista del cliente"
              : emitido
                ? "Versión guardada en la orden"
                : "Al emitir, se guarda una versión antes de abrir la impresión."}
          </p>
          <Hoja cabecera={cabecera} doc={documento} emitido={emitido} />
        </div>
      </div>
    </section>
  );
}

// Este componente sólo recibe la proyección para el cliente. Ctrl+P no imprime borradores.
function Hoja({ cabecera, doc, emitido }) {
  const secciones = campos.filter(([k]) => k === "resultado" || doc[k]?.trim());
  return (
    <article className={"diagnosticoA4" + (emitido ? " papel" : "")}>
      {emitido && (
        <style>{`@page { size: A4 portrait; margin: 17mm 17mm 20mm;
          @bottom-left { content: "TuBit Técnico   /   Orden #${cabecera.folio}   /   v${doc.version}"; font: 9pt Arial; }
          @bottom-right { content: "Hoja " counter(page) " de " counter(pages); font: 9pt Arial; }
        }`}</style>
      )}
      <div className="selloInforme">
        <img src="/brand/marca.svg" width="39" height="39" alt="" />
        <div>
          <b>{cabecera.taller}</b>
          <br />
          {cabecera.canal}
        </div>
        <div>
          <strong>Orden #{cabecera.folio}</strong>
          <br />
          {emitido ? fecha(doc.fecha) + " · v" + doc.version : "Borrador"}
        </div>
      </div>
      <h2>Informe de diagnóstico</h2>
      <dl>
        <div>
          <dt>Cliente</dt>
          <dd>{cabecera.cliente}</dd>
        </div>
        <div>
          <dt>Equipo</dt>
          <dd>{cabecera.equipo}</dd>
        </div>
      </dl>
      {secciones.map(([k, nombre], i) => (
        <section key={k}>
          <h3>
            <span aria-hidden="true">0{i + 1}</span>
            {nombre}
          </h3>
          <p>{doc[k]?.trim() || "Acá va a aparecer tu diagnóstico."}</p>
        </section>
      ))}
      <div className="firmaInforme">
        <p>
          Este informe describe lo observado durante la revisión. Para reparar el equipo hace falta tu
          aprobación.
        </p>
        <div>
          <b>Sin valor fiscal</b>
          <span>Firma del técnico</span>
        </div>
      </div>
    </article>
  );
}
