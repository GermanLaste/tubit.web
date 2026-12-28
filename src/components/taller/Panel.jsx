import { Telefono } from "./Telefono.jsx";
import "./papeleraOrdenes.css";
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
  Trash2,
  RotateCcw,
} from "lucide-react";
import { fecha, hoy, dia, estados, coincide } from "./util.js";
import useListado from "./useListado.js";
import useRecorrido from "./useRecorrido.js";
import Clientes, { MasResultados } from "./Clientes.jsx";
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
          eliminarBorrador: "El borrador cambió. Actualizá las órdenes antes de eliminarlo.",
          archivarOrden: "La orden cambió en otra pestaña. Actualizá las órdenes.",
          restaurarOrden: "La orden cambió en otra pestaña. Actualizá las órdenes.",
          altaTecnico: "Ese nombre o cuenta ya está registrado. Revisá el equipo antes de agregarlo.",
          asignar: "La asignación cambió. Volvé a abrir la orden para ver quién la tiene a cargo.",
          estado: "La ficha cambió. Tus cambios siguen en el formulario. Compará las dos versiones en Seguimiento.",
        }[accion] ||
        "El informe cambió en otra pestaña. Copiá tus cambios y volvé a abrirlo para revisar la última versión.",
      422: accion === "archivarOrden" ? "Retirá la publicación en Fotos y trabajo antes de eliminar la orden." : "Revisá los datos antes de guardar.",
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
  const [vista, cambiarVista] = useState(administrador ? "recibir" : "hoy"),
    [lista, listar] = useState(),
    [orden, abrir] = useState();
  const [d, editar] = useState(vacia),
    [q, buscar] = useState(""),
    [filtro, filtrar] = useState("Activas"),
    [responsable, filtrarTecnico] = useState("");
  const [error, avisar] = useState(),
    [ocupado, esperar] = useState(false);
  const bloqueo = useRef(false);
  const [desdeClientes, origenClientes] = useState(false);
  const [abrirDetalle, detalleDirecto] = useState(false);
  const [directorio, cambiarDirectorio] = useState({ q: "", papelera: false, persona: null });
  const [posicion, ubicar] = useState(null);
  const [guardada, comparar] = useState();
  const [impresa, imprimirVersion] = useState();
  const [salida, pedirSalida] = useState();
  const [ultima, verUltima] = useState();
  const [exito, confirmarCambio] = useState(false);

  const seguimiento = useRef(false);
  const proximo = useRef();
  const datosActuales = useRef(d);
  const cerrando = useRef(false);
  datosActuales.current = d;
  const cambiosInforme = useRef(false);
  const fotosPendientes = useRef(false);
  const [informe, cargarInforme] = useState();
  const recorrido = useRecorrido({
    vista, q, filtro, responsable, desdeClientes, directorio, abrirDetalle,
    id: ["ficha", "papel", "informe"].includes(vista) ? orden?.id : null,
    version: impresa?.version,
  }, restaurarVista, () => {
    if (bloqueo.current || salida) return () => {};
    if (seguimiento.current || fotosPendientes.current || cambiosInforme.current)
      return continuar => { if (dejarInforme()) salirDeFicha(continuar); };
  });
  function ver(destino) {
    if (destino !== vista || destino === "ficha") recorrido.avanzar();
    cambiarVista(destino);
  }
  function restaurarVista(paso, cancelar) {
    function mostrar(ficha, documento) {
      limpiarFicha();
      buscar(paso.q);
      filtrar(paso.filtro);
      filtrarTecnico(paso.responsable);
      cambiarDirectorio(paso.directorio);
      detalleDirecto(paso.abrirDetalle);
      origenClientes(paso.desdeClientes);
      if (ficha) abrir(ficha);
      imprimirVersion(ficha?.versionesIngreso?.find(c => c.version === paso.version));
      cargarInforme(documento);
      cambiarVista(paso.vista);
      ubicar(paso);
    }
    if (!paso.id) return mostrar();
    // La constancia y el informe conservan la ficha abierta en el panel.
    if (paso.vista === "ficha" && paso.id === orden?.id && ["papel", "informe"].includes(vista))
      return mostrar(orden);
    tarea(async () => {
      try {
        const datos = { id: paso.id };
        const ficha = await pedir("ficha", datos);
        const documento = paso.vista === "informe" ? await pedir("verInforme", datos) : null;
        mostrar(ficha, documento);
      } catch (error) {
        cancelar();
        avisar({ texto: error.status ? error.message : "No se pudo volver a abrir la orden. Revisá la conexión." });
      }
    });
  }
  function seleccionarCliente(persona) {
    if (!persona && recorrido.volverSi(p => p.vista === "clientes" && !p.directorio.persona)) return;
    if (persona) recorrido.avanzar();
    cambiarDirectorio({ ...directorio, persona });
  }
  function mostrarDetalle(detalle) {
    if (detalle === abrirDetalle) return;
    if (!detalle && recorrido.volverSi(p => p.vista === "recibir" && !p.abrirDetalle)) return;
    if (detalle) recorrido.avanzar();
    detalleDirecto(detalle);
  }
  function volverAOrden() {
    if (!recorrido.volverSi(p => p.vista === "ficha" && p.id === orden.id)) ir("ficha");
  }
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

  const borrador = lista?.borradores.find(b => b.intento === d.intento);
  const recepcionPendiente = Object.keys(d).length > 1 && JSON.stringify(borrador) !== JSON.stringify(d);
  useEffect(() => {
    function prevenir(e) {
      if (cerrando.current || (!seguimiento.current && !fotosPendientes.current && !recepcionPendiente)) return;
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", prevenir);
    return () => window.removeEventListener("beforeunload", prevenir);
  }, [recepcionPendiente]);

  function salirDeFicha(accion) {
    if (bloqueo.current) return;
    if (vista === "ficha" && seguimiento.current) {
      pedirSalida({ accion });
      return;
    }
    if (fotosPendientes.current && !confirm("¿Salís sin guardar los cambios de fotos y trabajo?")) return;
    accion();
  }
  async function guardarSeguimiento(datos, destino) {
    try {
      await pedir("estado", datos);
    } catch (e) {
      if (e.status === 409) verUltima(await pedir("ficha", { id: datos.id }));
      throw e;
    }
    const actual = await pedir("ficha", { id: datos.id });
    await actualizar();
    seguimiento.current = false;
    verUltima(null);
    abrir(actual);
    confirmarCambio(true);
    if (destino) {
      // El destino puede necesitar una nueva petición. Esperar a que termine tarea().
      setTimeout(destino, 0);
    } else requestAnimationFrame(() => document.querySelector(".guardadoFicha")?.focus());
  }
  function limpiarFicha() {
    seguimiento.current = false;
    confirmarCambio(false);
    verUltima(null);
    avisar(null);
  }

  const actualizar = async () => listar(await pedir("hoy", { seccion: "inicio" }));
  function dejarInforme() {
    if (vista !== "informe") return true;
    return (
      !bloqueo.current &&
      (!cambiosInforme.current || confirm("¿Salís sin guardar los cambios del informe?"))
    );
  }
  function ir(destino, tecnico = "") {
    if (vista === "ficha") return salirDeFicha(() => { limpiarFicha(); navegar(destino, tecnico); });
    navegar(destino, tecnico);
  }
  function navegar(destino, tecnico) {
    if (!dejarInforme()) return;
    if (vista === "informe") cargarInforme(null);
    avisar(null);
    if (destino === "recibir") detalleDirecto(false);
    if (destino === "clientes") cambiarDirectorio({ q: "", papelera: false, persona: null });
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
      if (accion === "asignar") {
        const { tecnico, eventos } = await pedir("ficha", { id: datos.id });
        abrir(prev => ({ ...prev, tecnico, eventos }));
      }
      await actualizar();
      if (accion === "archivarOrden") {
        recorrido.olvidar(datos.id);
        limpiarFicha();
        cambiarVista(desdeClientes ? "clientes" : "hoy");
        abrir(null);
      }
      confirmar();
    });
  }
  function recibir(datos) {
    if (vista === "ficha") {
      salirDeFicha(() => iniciarRecepcion(datos));
    } else iniciarRecepcion(datos);
  }
  function iniciarRecepcion(datos) {
    if (datos) {
      if (
        Object.keys(d).length > 1 &&
        d.intento !== datos.intento &&
        !confirm("¿Reemplazás la orden en curso sin guardar los últimos cambios?")
      )
        return;
      if (datos.intento !== d.intento || !recepcionPendiente) {
        comparar(null);
        editar(datos);
      }
    }
    limpiarFicha();
    navegar("recibir");
    detalleDirecto(!datos || !!datos.clienteId || lista.borradores.some(b => b.intento === datos.intento));
  }
  function ficha(id) {
    salirDeFicha(() => tarea(async () => {
      const nueva = await pedir("ficha", { id });
      limpiarFicha();
      origenClientes(vista === "clientes");
      abrir(nueva);
      ver("ficha");
    }));
  }
  const guardar = (datos, final, versionIngreso) =>
    tarea(async () => {
      if (datosActuales.current !== datos) {
        avisar({ texto: "Cambiaste la recepción. Revisala y volvé a confirmar." });
        return;
      }
      const res = await pedir(versionIngreso ? "corregirIngreso" : final ? "recibir" : "borrador",
        versionIngreso ? { ...datos, versionIngreso } : datos);
      if (res.historica) {
        avisar({ texto: "La recepción es anterior al control de versiones. Buscá el folio #" + res.historica + " para revisar la constancia original." });
        return;
      }
      if (res.conflicto) {
        comparar(res.guardada);
        avisar({ texto: versionIngreso
          ? "No se pudo corregir. Revisá la versión, el cliente, el equipo y los datos privados. Sólo se corrigen los campos indicados en una orden recibida."
          : "La orden ya se guardó. Estos cambios quedaron pendientes." });
        return;
      }
      if (datosActuales.current !== datos) {
        avisar({ texto: "La recepción cambió mientras se guardaba. Revisala y volvé a confirmar." });
        return;
      }
      comparar(null);
      origenClientes(false);
      imprimirVersion(null);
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
    if (!posicion) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(posicion.foco)?.focus({ preventScroll: true });
      window.scrollTo(0, posicion.y);
    });
    return () => cancelAnimationFrame(frame);
  }, [posicion]);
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
              (!recepcionPendiente || confirm("¿Salís sin guardar la recepción?")) &&
              salirDeFicha(() => tarea(async () => {
                await pedir("salir");
                cerrando.current = true;
                cambiosInforme.current = false;
                location.replace("/admin/ingreso");
              }))
            }
          >
            <LogOut size={16} />
            Salir
          </button>
        </div>
      </header>
      <main aria-busy={ocupado} className="ancho contenido">
        {salida && <dialog className="salidaFicha" aria-label="Cambios sin guardar"
          ref={el => { if (el && !el.open) el.showModal(); }} onCancel={() => pedirSalida(null)}>
          <h2>Hay cambios sin guardar</h2>
          <p>Elegí qué hacer con el seguimiento antes de salir.</p>
          <div className="atajos">
            <button onClick={() => pedirSalida(null)}>Seguir editando</button>
            <button onClick={() => {
              if (fotosPendientes.current && !confirm("¿Descartás también los cambios de fotos?")) return;
              pedirSalida(null);
              salida.accion();
            }}>Descartar</button>
            {fotosPendientes.current && <p>Guardá primero los cambios de Fotos y trabajo.</p>}
            <button disabled={fotosPendientes.current} className="principal" onClick={() => {
              pedirSalida(null);
              const form = document.getElementById("seguimientoOrden");
              if (form.reportValidity()) {
                proximo.current = salida.accion;
                form.requestSubmit();
              }
            }}>Guardar y salir</button>
          </div>
        </dialog>}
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
        {guardada && vista === "recibir" && <section className="bloque revisionIngreso">
          <h2>Compará la recepción #{guardada.folio} · v{guardada.version}</h2>
          <p>Revisá las diferencias antes de emitir otra versión. Se conserva la anterior.</p>
          {[["cliente","Cliente"],["equipo","Equipo"],["falla","Falla o pedido"],["accesorios","Accesorios"],
            ["danos","Daños"],["enciende","Enciende"],["costo","Revisión en ARS"]].map(([campo,nombre]) =>
            String(guardada[campo] ?? "") !== String(d[campo] ?? "") &&
              <p key={campo}><b>{nombre}</b> · Guardado «{guardada[campo] ?? "Sin confirmar"}» · Pendiente «{d[campo] || "Sin confirmar"}»</p>)}
          <p>Podés corregir pedido, accesorios, daños, encendido y costo. El cliente, el equipo y los datos privados deben coincidir.</p>
          <div className="atajos">
            <button disabled={ocupado} onClick={() => { comparar(null); avisar(null); }}>Seguir revisando</button>
            <button className="principal" disabled={ocupado} onClick={() => {
              if (confirm("¿Emitís una corrección sobre el mismo folio?")) guardar(d, true, guardada.version);
            }}>Emitir corrección</button>
          </div>
        </section>}
        {!lista && !error && <p role="status">Buscando órdenes…</p>}
        {administrador && vista === "recibir" && lista && (
          <div inert={ocupado}>
          <Mostrador
            key={d.intento}
            {...{
              d,
              abrirDetalle,
              mostrar: mostrarDetalle,
              set: editar,
              guardar,
              ocupado,
              clientes: lista.cerradas ? null : lista.clientes,
              consultar: pedir,
              limpiar: () => { comparar(null); avisar(null); editar(vacia()); detalleDirecto(false); },
              numeroBorradores: lista.borradores.length,
              verBorradores: () => ir("hoy"),
              esBorrador: lista.borradores.some((b) => b.intento === d.intento),
            }}
          />
          </div>
        )}
        {ficticio && administrador && vista === "equipo" && lista && (
          <Equipo
            {...{ lista, ficticio, ocupado, gestionar, activa }}
            verOrdenes={(id) => ir("hoy", id)}
          />
        )}
        {administrador && lista && (vista === "clientes" || (desdeClientes && ["ficha","informe","papel"].includes(vista))) && (
          <Clientes {...{lista, recibir, pedir, gestionar, ocupado, ficha, directorio, cambiarDirectorio, seleccionarCliente}} visible={vista === "clientes"} />
        )}
        {["hoy", "ficha", "informe"].includes(vista) && lista && (
          <div className={vista === "hoy" || desdeClientes ? "" : "conFicha"} hidden={vista === "informe"}>
            {(vista === "hoy" || !desdeClientes) && <Ordenes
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
                gestionar,
                eliminar: b => {
                  if (!confirm("¿Eliminar este borrador de recepción? No se puede deshacer.")) return;
                  gestionar("eliminarBorrador", { intento: b.intento, original: b }, () => {
                    if (d.intento === b.intento) editar(vacia());
                  });
                },
              }}
              id={vista !== "hoy" ? orden.id : null}
              refrescar={() => tarea(actualizar)}
              ocupado={ocupado}
            />}
            {vista !== "hoy" && (
              <Ficha
                key={orden.id + ":" + orden.revisionEstado}
                {...{ orden, ocupado, administrador, gestionar, ficticio, reparto, fotosPendientes }}
                tecnicos={lista.tecnicos}
                seguimiento={seguimiento}
                ultima={ultima}
                exito={exito}
                editarSeguimiento={() => {
                  confirmarCambio(false);
                  // Una edición nueva invalida el reintento de los valores anteriores.
                  avisar(prev => prev?.fn ? null : prev);
                }}
                atras={() => {
                  const destino = desdeClientes ? "clientes" : "hoy";
                  if (!recorrido.volverSi(p => p.vista === destino))
                    salirDeFicha(() => { limpiarFicha(); ver(destino); });
                }}
                imprimir={() => salirDeFicha(() => { limpiarFicha(); imprimirVersion(null); ver("papel"); })}
                informe={() => {
                  if (seguimiento.current || fotosPendientes.current) {
                    avisar({ texto: "Guardá los cambios pendientes de la ficha antes de abrir el informe." });
                    return;
                  }
                  tarea(async () => {
                    cargarInforme(await pedir("verInforme", { id: orden.id }));
                    ver("informe");
                  });
                }}
                guardar={(datos) => {
                  if (fotosPendientes.current) {
                    avisar({ texto: "Terminá la carga y guardá el borrador de fotos antes de guardar el seguimiento." });
                    proximo.current = null;
                    return;
                  }
                  const destino = proximo.current;
                  proximo.current = null;
                  tarea(() => guardarSeguimiento(datos, destino));
                }}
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
            volver={volverAOrden}
            {...{ tarea, ocupado }}
          />
        )}
        {vista === "papel" && (
          <>
            <div className="encabezado">
              <h1 tabIndex={-1}>Constancia</h1>
              <button onClick={volverAOrden}>
                <ArrowLeft size={17} />
                Volver a la orden
              </button>
            </div>
            {orden.versionesIngreso && <label>Versión de recepción
              <select value={impresa?.version ?? orden.constancia.version}
                onChange={e => imprimirVersion(orden.versionesIngreso.find(c => c.version === Number(e.target.value)))}>
                {orden.versionesIngreso.map(c => <option key={c.version} value={c.version}>v{c.version} · {fecha(c.fecha)}</option>)}
              </select>
            </label>}
            <Constancia key={impresa?.version ?? orden.constancia.version} doc={impresa || orden.constancia} />
          </>
        )}
      </main>
    </div>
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
  eliminar,
  gestionar,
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
  const cerradas = lista.cerradas && (responsable ? lista.cerradas[responsable] ?? 0 :
    Object.values(lista.cerradas).reduce((total,n) => total + n, 0));
  const historial = cerradas && (q.trim() || filtro === "Cerradas");
  const papelera = administrador && filtro === "Papelera";
  const pagina = useListado(pedir, papelera ? "papeleraOrdenes" : historial ? "cerradas" : null, q.trim(), responsable, lista);
  const termino = q.trim();
  const porFolio = /^#\d+$/.test(termino);
  const locales = papelera ? [] : asignadas.filter((o) => {
    if (!termino) return filtros[filtro](o);
    if (porFolio) return "#" + o.folio === termino;
    return [o.cliente, o.telefono, "#" + o.folio, o.equipo].some((s) => coincide(s, termino));
  });
  const activas = new Set(locales.map(o=>o.id));
  const visibles = locales.concat(pagina.filas.filter(o => !activas.has(o.id)));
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
        {Object.keys(filtros).map((k) => (
          <button
            key={k}
            aria-pressed={!q && filtro === k}
            onClick={() => {
              buscar("");
              filtrar(k);
            }}
          >
            {k} <span aria-hidden="true">{k === "Cerradas" && lista.cerradas ? cerradas : asignadas.filter(filtros[k]).length}</span>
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
                id={"orden-" + o.id}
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
function Ficha({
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
        <div hidden={tab !== "Historial"}>
          {orden.eventos.map((v, i) => (
            <p className="evento" key={i}>
              <b>{v.estado}</b> {v.motivo}
              <br />
              {fecha(v.fecha)} · {v.responsable}
            </p>
          ))}
        </div>
        {(administrador || ficticio) && <div inert={ocupado} hidden={tab !== "Fotos y trabajo"}>
          <Fotos orden={orden.id} administrador={administrador} pendiente={fotosPendientes} />
        </div>}
      </div>
    </section>
  );
}
