import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ClipboardList, LayoutGrid, LogOut, UserRound, Users, Wrench } from "lucide-react";
import { fecha } from "./util.js";
import { activa } from "./filtrarOrdenes.js";
import { pedir } from "./pedir.js";
import useRecorrido from "./useRecorrido.js";
import Clientes from "./Clientes.jsx";
import Constancia from "./Constancia.jsx";
import Equipo from "./Equipo.jsx";
import Ficha from "./Ficha.jsx";
import Informe from "./Informe.jsx";
import Mostrador from "./Mostrador.jsx";
import Ordenes from "./Ordenes.jsx";

const vacia = () => ({ intento: crypto.randomUUID() });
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
      if (e.conflictoBorrador) {
        avisar({
          texto: "Este borrador cambió, se eliminó o ya se confirmó. No se guardaron tus cambios. Copiá lo que quieras conservar antes de descartarlos.",
          conflictoBorrador: true,
        });
        return;
      }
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
  const actuales = useMemo(() => lista?.ordenes.filter(activa).length, [lista]);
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
            {error.conflictoBorrador && <button disabled={ocupado} onClick={() => {
              if (!confirm("¿Descartás solo tu edición y volvés a las órdenes actualizadas?")) return;
              tarea(async () => {
                await actualizar();
                comparar(null);
                editar(vacia());
                ir("hoy");
              });
            }}>Descartar mi edición</button>}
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
              ficticio,
              mostrar: mostrarDetalle,
              set: editar,
              guardar,
              ocupado,
              clientes: lista.cerradas ? null : lista.clientes,
              consultar: pedir,
              limpiar: () => { comparar(null); avisar(null); editar(vacia()); detalleDirecto(false); },
              numeroBorradores: lista.borradores.length,
              verBorradores: () => ir("hoy"),
              esBorrador: !!borrador,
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
