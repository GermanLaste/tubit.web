import { useState, useRef, useEffect } from "react";
import {
  LayoutGrid,
  ClipboardList,
  Users,
  UserRound,
  LogOut,
  ArrowLeft,
  Printer,
  Search,
  Plus,
  ChevronRight,
  FilePenLine,
  Save,
  Clock,
  Camera,
  SlidersHorizontal,
  FileText,
  Wrench,
  RefreshCw,
} from "lucide-react";
import { fecha, hoy, dia, estados, coincide } from "./util.js";
import Mostrador from "./Mostrador.jsx";
import Fotos from "./Fotos.jsx";
import Constancia from "./Constancia.jsx";
import Informe from "./Informe.jsx";
import Equipo, { Asignacion } from "./Equipo.jsx";

export async function pedir(accion, datos) {
  const r = await fetch("/api/taller", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accion, datos }),
  });
  if (!r.ok) {
    const mensajes = {
      401: "Sesión vencida. Ingresá en otra pestaña y reintentá acá.",
      403: "Ya no tenés acceso a esta acción. Actualizá la página para ver tus órdenes.",
      409:
        {
          altaTecnico: "Ese nombre o cuenta ya está registrado. Revisá el equipo antes de agregarlo.",
          asignar: "La asignación cambió. Volvé a abrir la orden para ver quién la tiene a cargo.",
        }[accion] ||
        "El informe cambió en otra pestaña. Copiá tus cambios y volvé a abrirlo para revisar la última versión.",
      422: "Revisá los datos antes de guardar.",
    };
    const error = Error(mensajes[r.status]);
    error.status = r.status;
    throw error;
  }
  return r.json();
}

const vacia = () => ({ intento: crypto.randomUUID() });
const activa = (o) => !["Entregado", "Cancelado"].includes(o.estado);
const nav = [
  ["recibir", "Mostrador", LayoutGrid],
  ["hoy", "Órdenes", ClipboardList],
  ["clientes", "Clientes", Users],
  ["equipo", "Equipo", Wrench],
];
export default function Panel({ nombre, administrador, ficticio, reparto }) {
  const [vista, ver] = useState(administrador ? "recibir" : "hoy"),
    [lista, listar] = useState(),
    [orden, abrir] = useState();
  const [d, editar] = useState(vacia),
    [q, buscar] = useState(""),
    [filtro, filtrar] = useState("Activas"),
    [responsable, filtrarTecnico] = useState("");
  const [error, avisar] = useState(),
    [ocupado, esperar] = useState(false);
  const bloqueo = useRef(false);
  const cambiosInforme = useRef(false);
  const [informe, cargarInforme] = useState();
  async function tarea(fn) {
    if (bloqueo.current) return;
    bloqueo.current = true;
    esperar(true);
    avisar(null);
    try {
      await fn();
    } catch (e) {
      avisar({
        texto:
          e.status && e.message
            ? e.message
            : "No se pudo completar. Revisá la conexión y volvé a intentar.",
        fn: [403, 409, 422].includes(e.status) ? null : fn,
      });
    } finally {
      bloqueo.current = false;
      esperar(false);
    }
  }

  const actualizar = async () => listar(await pedir("hoy"));
  function dejarInforme() {
    if (vista !== "informe") return true;
    return (
      !bloqueo.current &&
      (!cambiosInforme.current || confirm("¿Salís sin guardar los cambios del informe?"))
    );
  }
  function ir(destino, tecnico = "") {
    if (!dejarInforme()) return;
    if (vista === "informe") cargarInforme(null);
    avisar(null);
    ver(destino);
    if (destino === "hoy") {
      buscar("");
      filtrar("Activas");
      filtrarTecnico(tecnico);
    }
  }
  function gestionar(accion, datos, confirmar) {
    tarea(async () => {
      await pedir(accion, datos);
      if (accion === "asignar") abrir(await pedir("ficha", { id: datos.id }));
      await actualizar();
      confirmar();
    });
  }
  function recibir(datos) {
    if (datos) {
      if (
        Object.keys(d).length > 1 &&
        d.intento !== datos.intento &&
        !confirm("¿Reemplazás la orden en curso sin guardar los últimos cambios?")
      )
        return;
      editar(datos);
    }
    ir("recibir");
  }
  function ficha(id) {
    tarea(async () => {
      abrir(await pedir("ficha", { id }));
      ver("ficha");
    });
  }
  const guardar = (datos, final) =>
    tarea(async () => {
      const res = await pedir(final ? "recibir" : "borrador", datos);
      if (res.id) abrir(await pedir("ficha", { id: res.id }));
      await actualizar();
      editar(vacia());
      ir(res.id ? "papel" : "hoy");
    });
  useEffect(() => {
    tarea(actualizar);
    const volver = (e) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", volver);
    return () => window.removeEventListener("pageshow", volver);
  }, []);
  useEffect(() => {
    document.title =
      {
        recibir: "Mostrador",
        clientes: "Clientes",
        equipo: "Equipo",
        hoy: "Órdenes",
        ficha: "Orden",
        papel: "Constancia",
        informe: "Informe de diagnóstico",
      }[vista] + " · TuBit Técnico";
    window.scrollTo(0, 0);
    if (vista !== "informe")
      document.querySelector(vista === "ficha" ? ".ficha h2" : "h1")?.focus({ preventScroll: true });
  }, [vista, orden?.id, !!lista]);
  useEffect(() => {
    if (error) document.querySelector("[role=alert]")?.focus();
  }, [error]);
  const actuales = lista?.ordenes.filter(activa).length;
  return (
    <div className="panel">
      <header>
        <div className="ancho barra">
          <div className="logo">
            <img src="/brand/marca.svg" width="35" height="35" alt="" />
            TuBit <span>TÉCNICO</span>
          </div>
          <nav aria-label="Taller">
            {nav
              .filter(([k]) => (administrador && (k !== "equipo" || ficticio)) || k === "hoy")
              .map(([k, l, I]) => (
                <button
                  key={k}
                  aria-current={
                    vista === k || (k === "hoy" && ["ficha", "papel", "informe"].includes(vista))
                      ? "page"
                      : undefined
                  }
                  onClick={() => ir(k)}
                >
                  <I size={18} />
                  {l}
                  {k === "hoy" && actuales > 0 && <span aria-hidden="true">{actuales}</span>}
                </button>
              ))}
          </nav>
          <span className="operador">
            <UserRound size={16} />
            <span title={nombre}>{nombre}</span>
          </span>
          <button
            className="salir"
            onClick={() =>
              dejarInforme() &&
              tarea(async () => {
                await pedir("salir");
                cambiosInforme.current = false;
                location.replace("/admin/ingreso");
              })
            }
          >
            <LogOut size={16} />
            Salir
          </button>
        </div>
      </header>
      <main aria-busy={ocupado} className="ancho contenido">
        {error && (
          <div className="error" role="alert" tabIndex={-1}>
            {error.texto}
            {error.texto.startsWith("Sesión") && (
              <a href="/admin/ingreso" target="_blank" rel="noreferrer">
                Ingresar
              </a>
            )}
            {error.fn && <button onClick={() => tarea(error.fn)}>Reintentar</button>}
          </div>
        )}
        {!lista && !error && <p role="status">Buscando órdenes…</p>}
        {administrador && vista === "recibir" && lista && (
          <Mostrador
            key={d.intento}
            {...{
              d,
              set: editar,
              guardar,
              ocupado,
              clientes: lista.clientes,
              consultar: pedir,
              limpiar: () => editar(vacia()),
              numeroBorradores: lista.borradores.length,
              verBorradores: () => ir("hoy"),
              esBorrador: lista.borradores.some((b) => b.intento === d.intento),
            }}
          />
        )}
        {ficticio && administrador && vista === "equipo" && lista && (
          <Equipo
            {...{ lista, ficticio, ocupado, gestionar, activa }}
            verOrdenes={(id) => ir("hoy", id)}
          />
        )}
        {administrador && vista === "clientes" && lista && (
          <Clientes
            lista={lista}
            recibir={recibir}
            historial={(nombre) => {
              ir("hoy");
              buscar(nombre);
            }}
          />
        )}
        {["hoy", "ficha", "informe"].includes(vista) && lista && (
          <div className={vista === "hoy" ? "" : "conFicha"} hidden={vista === "informe"}>
            <Ordenes
              {...{
                lista,
                q,
                buscar,
                filtro,
                filtrar,
                recibir,
                ficha,
                administrador,
                responsable,
                filtrarTecnico,
              }}
              id={vista !== "hoy" ? orden.id : null}
              refrescar={() => tarea(actualizar)}
              ocupado={ocupado}
            />
            {vista !== "hoy" && (
              <Ficha
                key={orden.id}
                {...{ orden, ocupado, administrador, gestionar, ficticio, reparto }}
                tecnicos={lista.tecnicos}
                atras={() => ver("hoy")}
                imprimir={() => ver("papel")}
                informe={() =>
                  tarea(async () => {
                    cargarInforme(await pedir("verInforme", { id: orden.id }));
                    ver("informe");
                  })
                }
                guardar={(datos) =>
                  tarea(async () => {
                    await pedir("estado", datos);
                    abrir(await pedir("ficha", { id: datos.id }));
                    await actualizar();
                  })
                }
              />
            )}
          </div>
        )}
        {vista === "informe" && (
          <Informe
            inicial={informe}
            id={orden.id}
            pedido={orden.constancia.falla}
            consultar={pedir}
            cambios={cambiosInforme}
            limpiarError={() => avisar(null)}
            volver={() => ir("ficha")}
            {...{ tarea, ocupado }}
          />
        )}
        {vista === "papel" && (
          <>
            <div className="encabezado">
              <h1 tabIndex={-1}>Constancia</h1>
              <button onClick={() => ver("ficha")}>
                <ArrowLeft size={17} />
                Volver a la orden
              </button>
            </div>
            <Constancia doc={orden.constancia} />
          </>
        )}
      </main>
    </div>
  );
}

function Clientes({ lista, recibir, historial }) {
  const [q, buscar] = useState("");
  const personas = lista.clientes.filter((c) => [c.nombre, c.telefono].some((x) => coincide(x, q)));
  return (
    <section>
      <div className="encabezado">
        <h1 tabIndex={-1}>Clientes</h1>
        <label className="buscar">
          <Search size={17} />
          <input
            type="search"
            placeholder="Nombre o teléfono"
            aria-label="Buscar cliente"
            value={q}
            onChange={(e) => buscar(e.target.value)}
          />
        </label>
      </div>
      <div className="directorio">
        {personas.map((c) => (
          <article key={c.id}>
            <h2>{c.nombre}</h2>
            <p>
              {c.telefono || "Sin teléfono"} · {c.id.slice(0, 5)}
            </p>
            <div className="atajos">
              <button onClick={() => historial(c.nombre)}>
                <Search size={16} />
                Buscar órdenes
              </button>
              <button
                className="principal"
                onClick={() =>
                  recibir({ ...vacia(), cliente: c.nombre, clienteId: c.id, telefono: c.telefono || "" })
                }
              >
                <Plus size={16} />
                Recibir
              </button>
            </div>
          </article>
        ))}
      </div>
      {!personas.length && (
        <p className="vacio">
          {q ? "Sin coincidencias." : "Los clientes aparecen al confirmar una recepción."}
        </p>
      )}
    </section>
  );
}
function Ordenes({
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
  refrescar,
  ocupado,
}) {
  const hoyLocal = hoy();
  const filtros = {
    Activas: activa,
    Contactar: (o) => activa(o) && o.contacto && o.contacto <= hoyLocal,
    Listas: (o) => o.estado === "Listo",
    Cerradas: (o) => !activa(o),
  };
  const tecnicos = new Map(lista.tecnicos.map((t) => [t.id, t.nombre]));
  const asignadas = lista.ordenes.filter((o) => !responsable || (o.tecnico ?? "sin") === responsable);
  const visibles = asignadas.filter((o) =>
    q.trim()
      ? [o.cliente, o.telefono, "#" + o.folio, o.equipo].some((s) => coincide(s, q))
      : filtros[filtro](o),
  );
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
            aria-label="Buscar por cliente, teléfono, orden o equipo"
            placeholder="Cliente, teléfono, orden o equipo"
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
      </div>
      <div className="filtros">
        {Object.keys(filtros).map((k) => (
          <button
            key={k}
            aria-pressed={!q && filtro === k}
            onClick={() => {
              buscar("");
              filtrar(k);
            }}
          >
            {k} <span aria-hidden="true">{asignadas.filter(filtros[k]).length}</span>
          </button>
        ))}
      </div>
      {administrador && !responsable && !!lista.borradores.length && !q && filtro === "Activas" && (
        <div className="borradores">
          <h2>Borradores</h2>
          <div className="atajos">
            {lista.borradores.map((b) => (
              <button key={b.intento} onClick={() => recibir(b)}>
                <FilePenLine size={16} />
                {b.cliente || b.equipo || "Recepción sin nombre"}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="listado">
        {!visibles.length ? (
          <div className="vacio" role="status">
            <ClipboardList size={30} />
            <h2>{q ? "Sin coincidencias" : "Todo al día"}</h2>
            <p>{q ? "Probá con el folio o parte del nombre." : "No hay órdenes para este filtro."}</p>
          </div>
        ) : (
          <>
            <div className="titulos" aria-hidden="true">
              <span>Orden</span>
              <span>Cliente</span>
              <span>Equipo</span>
              <span>Estado</span>
              <span>Contacto</span>
              <span>A cargo de</span>
            </div>
            {visibles.map((o) => (
              <button
                className="renglon"
                aria-current={id === o.id ? "true" : undefined}
                key={o.id}
                onClick={() => ficha(o.id)}
              >
                <span className="folio">#{o.folio}</span>
                <span className="persona">{o.cliente}</span>
                <span className="equipoNombre">{o.equipo}</span>
                <span className="estado" data-estado={o.estado}>
                  {o.estado}
                </span>
                <span className={o.contacto && o.contacto < hoyLocal && activa(o) ? "vencido" : ""}>
                  {o.contacto === hoyLocal ? "Hoy" : o.contacto ? dia(o.contacto) : "Sin fecha"}
                </span>
                <span className="responsable">
                  <UserRound size={14} />
                  {o.tecnico ? tecnicos.get(o.tecnico) || "Técnico" : "Sin asignar"}
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </>
        )}
      </div>
    </section>
  );
}
function Ficha({
  orden,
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
  const [estado, cambiar] = useState(orden.estado),
    [tab, elegir] = useState("Seguimiento");
  return (
    <section className="ficha">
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
        <p>
          {d.equipo} · {fecha(d.fecha)}
        </p>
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
              onClick={t === "Informe" ? informe : () => elegir(t)}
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
              <dd>{orden.telefono || "Sin confirmar"}</dd>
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
          <form
            onSubmit={(e) => {
              e.preventDefault();
              guardar({ id: orden.id, ...Object.fromEntries(new FormData(e.target)) });
            }}
          >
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
            <p>Recibir el equipo no autoriza la reparación.</p>
            <button className="principal" disabled={ocupado}>
              <Save size={17} />
              Guardar cambios
            </button>
          </form>
        </div>
        <div hidden={tab !== "Historial"}>
          {orden.eventos.map((v, i) => (
            <p className="evento" key={i}>
              <b>{v.estado}</b> {v.motivo}
              <br />
              {fecha(v.fecha)} · {v.responsable}
            </p>
          ))}
        </div>
        {(administrador || ficticio) && <div hidden={tab !== "Fotos y trabajo"}>
          <Fotos orden={orden.id} administrador={administrador} />
        </div>}
      </div>
    </section>
  );
}
