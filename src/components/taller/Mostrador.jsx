import { CampoTelefono } from "./Telefono.jsx";
import { ocultarTelefono } from "../../lib/telefono.js";
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ChevronDown,
  ClipboardList,
  LayoutGrid,
  MessageCircle,
  Wrench,
  Columns3,
  Monitor,
  Cable,
  TriangleAlert,
  Plus,
  Printer,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
  UserRound,
  Star,
  History,
  CalendarDays,
  ClipboardCheck,
} from "lucide-react";
import Hardware, { Materiales } from "./Hardware.jsx";
import DesdeWhatsApp from "./DesdeWhatsApp.jsx";
import { coincide, hoy } from "./util.js";
import useListado from "./useListado.js";
import "./atajos.css";
import {
  opciones,
  equipos,
  elegido,
  familias,
  rubrosPara,
  campoOpcion,
  alternarMotivo,
  textoOpcion,
  buscarOpciones,
  alternar,
  elegirEquipo,
  leerFavoritos,
  recordar,
} from "./catalogo.js";

const tipos = [
  ["todo", "Todo", LayoutGrid],
  ["equipo", "Equipos", Monitor],
  ["servicio", "Servicios", Wrench],
  ["falla", "Fallas", TriangleAlert],
  ["accesorios", "Accesorios", Cable],
];
const claveFila = "tubit.mostrador.porFila.v1";
const claveAtajos = "tubit.mostrador.atajos.v1";
const diagnostico = ["falla", "Solo diagnóstico"];
function leerAtajos() {
  try {
    return localStorage.getItem(claveAtajos) === "1";
  } catch {
    return false;
  }
}
function leerFila() {
  try {
    const n = Number(localStorage.getItem(claveFila));
    return Number.isInteger(n) && n >= 2 && n <= 8 ? n : 0;
  } catch {
    return 0;
  }
}
export default function Mostrador({
  d,
  set,
  guardar,
  ocupado,
  clientes,
  limpiar,
  numeroBorradores,
  verBorradores,
  esBorrador,
  abrirDetalle = false,
  mostrar,
  consultar,
}) {
  const [categoriaElegida, filtrar] = useState("todo"),
    [q, buscar] = useState("");
  const detalle = abrirDetalle;
  const ingresoDirecto = useRef(abrirDetalle && !esBorrador);
  const [mensaje, avisar] = useState("");
  const [chat, abrirChat] = useState(false);
  const orden = useRef(),
    verOrden = useRef();
  const [favoritos, marcar] = useState(leerFavoritos);
  const [usarAtajos, mostrarAtajos] = useState(leerAtajos);
  const [avisoLocal, informar] = useState("");
  const [familiaElegida, cambiarFamilia] = useState("");
  const [rubroElegido, cambiarRubro] = useState("");
  const [preferencia, elegirFila] = useState(leerFila);
  const [maximo, limitar] = useState(2);
  const catalogo = useRef();
  useEffect(() => {
    const observador = new ResizeObserver(([caja]) => {
      const ancho = caja.contentRect.width;
      if (ancho) limitar(Math.max(2, Math.min(8, Math.floor((ancho + 6) / 110))));
    });
    observador.observe(catalogo.current);
    return () => observador.disconnect();
  }, []);
  const columnas = Math.min(preferencia, maximo);
  function porFila(n) {
    elegirFila(n);
    try {
      localStorage.setItem(claveFila, String(n));
    } catch {
      informar("La cantidad por fila se mantiene hasta salir del mostrador.");
    }
  }
  function volverArriba() {
    if (window.scrollY > 80) window.scrollTo(0, 0);
  }
  function restablecer() {
    cambiarFamilia("");
    abrirCategoria("todo");
  }
  function favorito(id) {
    const ids = favoritos.includes(id) ? favoritos.filter((x) => x !== id) : [...favoritos, id];
    marcar(ids);
    informar(
      recordar(ids) ? "" : "El navegador no permite guardar favoritos. Duran hasta salir del mostrador.",
    );
  }
  function abrirCategoria(key) {
    buscar("");
    filtrar(key);
    cambiarRubro("");
    volverArriba();
  }
  const seleccion = opciones.filter((o) => elegido(d, o));
  const seleccionadas = new Set(seleccion);
  const visibles = elegido(d, diagnostico) ? [...seleccion, diagnostico] : seleccion;
  const equipo = seleccion.find(([tipo]) => tipo === "equipo");
  const familia = equipo ? "" : familiaElegida;
  const categoria = equipo && categoriaElegida === "equipo" ? "todo" : categoriaElegida;
  const rubros = rubrosPara(familia, equipo);
  const rubro = rubros.includes(rubroElegido) ? rubroElegido : "";
  const opcionesVisibles = buscarOpciones(categoria, q, favoritos, familia, rubro, equipo);
  const tieneServicio = seleccion.some(([tipo]) => tipo === "servicio");
  const atajos = usarAtajos ? opcionesVisibles.filter((op) => favoritos.includes(op[2])) : [];
  useEffect(() => {
    if (detalle) orden.current?.focus();
    else if (verOrden.current?.offsetWidth && document.activeElement === document.body)
      verOrden.current.focus({ preventScroll: true });
  }, [detalle]);
  useEffect(() => {
    if (!ingresoDirecto.current) return;
    // Después del foco general del panel, continuar donde falta completar la recepción.
    const frame = requestAnimationFrame(() => {
      const formulario = orden.current?.closest(".resumen")?.querySelector("form");
      const pendiente = formulario?.querySelector("[required]:invalid");
      (pendiente || orden.current)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  function sumar(opcion) {
    const k = campoOpcion(opcion), t = opcion[1],
      quitar = elegido(d, opcion);
    const texto = textoOpcion(opcion);
    if (
      texto === "Ninguno" &&
      !quitar &&
      d.accesorios &&
      !confirm("¿Quitás los accesorios anotados y confirmás que no trajo ninguno?")
    )
      return;
    const valor = k === "equipo" ? (quitar ? "" : elegirEquipo(d.equipo, texto)) : alternarMotivo(d[k], opcion);
    if (valor === d[k]) return;
    if (k === "equipo" && quitar && d.equipo !== texto &&
      !confirm("¿Quitás el equipo con el modelo que anotaste?")) return;
    if (valor.length > (k === "falla" ? 3000 : 500)) {
      avisar("No queda espacio en el campo. Revisá la orden.");
      return;
    }
    set({ ...d, [k]: valor });
    if (k === "equipo") {
      restablecer();
      requestAnimationFrame(() => catalogo.current?.querySelector(".refinar select")?.focus({ preventScroll: true }));
    }
    avisar((quitar ? "Quitaste " : "Agregaste ") + t);
  }
  return (
    <div className={"mostrador" + (detalle ? " mostrando" : "")}>
      {chat && <DesdeWhatsApp orden={d} cerrar={() => abrirChat(false)} aceptar={(nueva) => {
        abrirChat(false);
        restablecer();
        set(nueva);
        mostrar(true);
        avisar("Sugerencias aplicadas. Revisá la orden antes de guardarla.");
        requestAnimationFrame(() => orden.current?.focus());
      }} />}
      <section className="catalogo" ref={catalogo}>
        <Materiales />
        <div className="encabezado">
          <h1 tabIndex={-1}>Mostrador</h1>
          <div className="buscarAtajos">
            <label className="buscar">
              <Search size={18} />
              <input
                type="search"
                placeholder="Buscar…"
                aria-label="Buscar en el catálogo"
                value={q}
                onChange={(e) => buscar(e.target.value)}
              />
            </label>
            <label className="porFila">
              <Columns3 size={16} aria-hidden="true" />
              <span>Por fila</span>
              <select aria-label="Tarjetas por fila" value={columnas} onChange={(e) => porFila(Number(e.target.value))}>
                <option value={0}>Auto</option>
                {Array.from({ length: maximo - 1 }, (_, i) => (
                  <option key={i} value={i + 2}>{i + 2}</option>
                ))}
              </select>
            </label>
            <button
              className="soloFavoritos"
              aria-label="Favoritos"
              aria-pressed={categoria === "favoritos"}
              onClick={() => abrirCategoria(categoria === "favoritos" ? "todo" : "favoritos")}
            >
              <Star size={18} fill={categoria === "favoritos" ? "currentColor" : "none"} />
              <span>Favoritos</span>
            </button>
          </div>
        </div>
        <div className="filtros" role="group" aria-label="Filtrar catálogo">
          {tipos.map(([key, label, Icon]) => key === "equipo" && equipo ? null : (
            <button key={key} aria-pressed={categoria === key} onClick={() => abrirCategoria(key)}>
              <Icon size={17} />
              {label}
            </button>
          ))}
        </div>
        <div className="refinar">
          {equipo ? (
            <select className="equipoElegido" aria-label="Cambiar equipo" value={equipo[2]}
              onChange={e => sumar(equipos.find(op => op[2] === e.target.value) ?? equipo)}>
              <option value="">Quitar equipo</option>
              {equipos.map(([, nombre, id]) => <option key={id} value={id}>{nombre}</option>)}
            </select>
          ) : <select aria-label="Tipo de equipo" value={familia} onChange={(e) => {
            cambiarFamilia(e.target.value);
            cambiarRubro("");
            volverArriba();
          }}>
            <option value="">Todo equipo</option>
            {Object.entries(familias).map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
          </select>}
          {(categoria === "servicio" || categoria === "todo") && (
            <select aria-label="Rubro de servicio" value={rubro} onChange={(e) => {
              cambiarRubro(e.target.value);
              if (e.target.value) filtrar("servicio");
              volverArriba();
            }}>
              <option value="">Todo rubro</option>
              {rubros.map((r) => <option key={r}>{r}</option>)}
            </select>
          )}
          <span className="cantidad" role="status">{opcionesVisibles.length}<span> opciones</span></span>
          {(q || rubro || familia || categoria !== "todo") && (
            <button className="reiniciar" aria-label="Limpiar filtros" title="Limpiar filtros" onClick={restablecer}>
              <X size={17} />
            </button>
          )}
        </div>
        {avisoLocal && <p role="status">{avisoLocal}</p>}
        {categoria === "favoritos" && (
          <button className="movil activarAtajos" aria-pressed={usarAtajos} onClick={() => {
            mostrarAtajos(!usarAtajos);
            try {
              localStorage.setItem(claveAtajos, usarAtajos ? "0" : "1");
            } catch {
              informar("Los atajos se mantienen hasta salir del mostrador.");
            }
          }}>
            {usarAtajos ? <Check size={16} /> : <Plus size={16} />} Mostrar atajos en Todo
          </button>
        )}
        {usarAtajos && categoria === "todo" && !q && !rubro && !familia &&
          (equipo || !tieneServicio || atajos.length > 0) && (
          <div className="movil atajosCatalogo" role="group" aria-label="Accesos rápidos">
            {equipo && (
              <button aria-label={"Servicios para " + familias[equipo[4]]} onClick={() => {
                abrirCategoria("servicio");
                requestAnimationFrame(() => catalogo.current?.querySelector(".filtros [aria-pressed=true]")?.focus());
              }}>
                <Wrench size={15} /> Para {familias[equipo[4]]}
              </button>
            )}
            {!tieneServicio && (
              <button aria-pressed={elegido(d, diagnostico)} onClick={() => sumar(diagnostico)}>
                Solo diagnóstico
              </button>
            )}
            {atajos.map((op) => (
              <button key={op[2]} aria-label={"Atajo · " + op[1]}
                aria-pressed={seleccionadas.has(op)} onClick={() => sumar(op)}>
                <Star size={15} /> {op[1]}
              </button>
            ))}
          </div>
        )}
        <button
          className="saltarOrden"
          onClick={() => {
            if (verOrden.current.offsetWidth) mostrar(true);
            else orden.current.focus();
          }}
        >
          Ir a la orden
        </button>
        <div className={"productos" + (columnas ? " ajustada" : "")}
          style={columnas ? { "--columnas": columnas } : undefined}>
          {opcionesVisibles.map((op) => {
            const [k, t, id] = op,
              activo = seleccionadas.has(op),
              esFavorito = favoritos.includes(id);
            return (
              <div key={id} className="tarjeta">
                <button className={"producto " + k} aria-pressed={activo} onClick={() => sumar(op)}>
                  <span className="ilustracion">
                    <Hardware tipo={id} categoria={k} />
                  </span>
                  <span className="nombre">
                    {t}
                    <span className="sumar">{activo ? <Check size={17} /> : <Plus size={17} />}</span>
                  </span>
                </button>
                <button
                  className="estrella"
                  aria-pressed={esFavorito}
                  aria-label={"Favorito · " + t}
                  title={esFavorito ? "Quitar de favoritos" : "Agregar a favoritos"}
                  onClick={() => favorito(id)}
                >
                  <Star size={17} fill={esFavorito ? "var(--lime)" : "none"} />
                </button>
              </div>
            );
          })}
        </div>
        {!opcionesVisibles.length && (
          <div className="vacio">
            {categoria === "favoritos" && !favoritos.length ? (
              <>
                <h2>Tus favoritos</h2>
                <p>Tocá la estrella de cada tarjeta para guardarla en este navegador.</p>
              </>
            ) : (
              <h2>Sin coincidencias</h2>
            )}
            <button onClick={restablecer}>
              Ver todo
            </button>
          </div>
        )}
        <div role="status" className={mensaje.startsWith("No queda") ? "error" : "oculto"}>
          {mensaje}
        </div>
        <div className="movil bandeja">
          {!!visibles.length && <p>{visibles.map(([, texto]) => texto).join(" · ")}</p>}
          <div className="accionesMovil">
          <button className="botonChat" disabled={ocupado} aria-label="Desde WhatsApp" onClick={() => abrirChat(true)}>
            <MessageCircle size={18}/> WhatsApp
          </button>
          <button ref={verOrden} className="principal" onClick={() => mostrar(true)}>
            <ClipboardList size={20} />
            Recibir equipo {!!visibles.length && <span aria-hidden="true">{visibles.length}</span>}
            <ChevronRight size={19} />
          </button>
          </div>
        </div>
      </section>
      <aside className="resumen" aria-label="Orden en curso">
        <div className="tituloOrden">
          <button
            className="movil volver"
            aria-label="Volver al catálogo"
            onClick={() => mostrar(false)}
          >
            <ArrowLeft size={20} />
          </button>
          <button className="botonChat" disabled={ocupado} aria-label="Desde WhatsApp" onClick={() => abrirChat(true)}>
            <MessageCircle size={17}/> WhatsApp
          </button>
          <button
            className="limpiar"
            aria-label="Vaciar orden"
            title="Vaciar orden"
            onClick={() => {
              if (confirm("¿Vaciás la orden en curso? Los borradores guardados se conservan."))
                limpiar();
            }}
          >
            <Trash2 size={17} />
          </button>
          <h2 ref={orden} tabIndex={-1}>
            {esBorrador ? "Editar borrador" : "Nueva orden"}
          </h2>
        </div>
        <Detalle {...{ d, set, clientes, ocupado, guardar, consultar }} />
        {!!numeroBorradores && (
          <button className="retomar" onClick={verBorradores}>
            Ver borradores ({numeroBorradores})<ChevronRight size={17} />
          </button>
        )}
      </aside>
    </div>
  );
}
function Anteriores({ clienteId, consultar, usar }) {
  const [equipos, cargar] = useState(null);
  const [intento, reintentar] = useState(0);
  useEffect(() => {
    let activo = true;
    consultar("equipos", { clienteId })
      .then((r) => {
        if (activo) cargar(r);
      })
      .catch(() => {
        if (activo) cargar(false);
      });
    return () => {
      activo = false;
    };
  }, [clienteId, consultar, intento]);
  if (equipos === false)
    return (
      <button type="button" onClick={() => reintentar((i) => i + 1)}>
        Reintentar búsqueda de equipos
      </button>
    );
  if (!equipos?.length) return null;
  return (
    <label className="anteriores">
      <span>
        <History size={16} />
        Equipos anteriores
      </span>
      <select aria-label="Equipos anteriores" value="" onChange={(e) => usar(e.target.value)}>
        <option value="" disabled>
          Elegí una descripción para reutilizar
        </option>
        {equipos.map((o) => (
          <option key={o.folio} value={o.equipo}>
            #{o.folio} · {o.equipo}
          </option>
        ))}
      </select>
    </label>
  );
}
function Detalle({ d, set, clientes, guardar, ocupado, consultar }) {
  const [enfocado, enfocar] = useState(false);
  const campo = (k, maxLength) => ({
    maxLength,
    value: d[k] ?? "",
    onChange: (e) => set({ ...d, [k]: e.target.value }),
  });
  const consulta = d.cliente?.trim() || "";
  const sugerencias = useListado(consultar,
    !clientes && enfocado && !d.clienteId && consulta ? "sugerencias" : null, consulta);
  const clientesEncontrados = !clientes ? sugerencias.filas : clientes
    .filter((c) => coincide(c.nombre, d.cliente || "") || coincide(c.telefono, d.cliente || ""))
    .slice(0, 4);
  function agregar(k, x) {
    if (k === "enciende") {
      set({ ...d, [k]: x === d[k] ? "" : x });
      return;
    }
    if (
      x === "Ninguno" &&
      d[k] &&
      d[k] !== x &&
      !confirm("¿Reemplazás lo anotado en este campo por «Ninguno»?")
    )
      return;
    const valor = alternar(d[k], x);
    const limite = k === "falla" ? 3000 : 500;
    if (valor.length > limite) {
      alert("Revisá el campo. Admite hasta " + limite + " caracteres.");
      return;
    }
    set({ ...d, [k]: valor });
  }
  const atajos = (k, lista) => (
    <div className="atajos">
      {lista.map((x) => (
        <button type="button" key={x} aria-pressed={elegido(d, [k, x])} onClick={() => agregar(k, x)}>
          {x}
        </button>
      ))}
    </div>
  );
  return (
    <form
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        if (d.telefono && (!/^[+0-9 ()-]+$/.test(d.telefono) || d.telefono.replace(/\D/g, "").length < 6)) {
          alert("Revisá el teléfono. Ingresá al menos seis dígitos o dejalo vacío si es opcional.");
          e.currentTarget.querySelector(".campoTelefono button, .campoTelefono input:not([readonly])")?.focus();
          return;
        }
        guardar(d, true);
      }}
    >
      <div className="campos">
        <div className="datosContacto">
          <div
            className="datosCliente"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) enfocar(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") enfocar(false);
            }}
          >
            <label>
              Cliente
              <span className="conIcono">
                <UserRound size={17} />
                <input
                  {...campo("cliente", 120)}
                  onFocus={() => enfocar(true)}
                  required
                  pattern=".*\S.*"
                  readOnly={!!d.clienteId}
                  placeholder="Nombre o tel."
                />
              </span>
            </label>
            {sugerencias.error && <p role="status">{sugerencias.error} Volvé a buscar el cliente antes de confirmar.</p>}
            {d.clienteId ? (
              <button
                type="button"
                className="desvincular"
                aria-label="Cambiar cliente"
                onClick={() => set({ ...d, clienteId: "", cliente: "", telefono: "" })}
              >
                <X size={17} />
              </button>
            ) : (
              enfocado &&
              !!d.cliente &&
              !!clientesEncontrados.length && (
                <div className="sugerencias">
                  <p>Vincular cliente existente</p>
                  {clientesEncontrados.map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        set({ ...d, cliente: c.nombre, telefono: c.telefono || "", clienteId: c.id });
                        enfocar(false);
                      }}
                    >
                      {c.nombre} · {ocultarTelefono(c.telefono) || "Sin teléfono"} · {c.id.slice(0, 5)}
                    </button>
                  ))}
                </div>
              )
            )}
          </div>
          <CampoTelefono key={d.intento + (d.clienteId || "")} campo={campo("telefono", 32)} contacto={d.contacto} />
        </div>
        {d.clienteId && (
          <Anteriores
            key={d.clienteId}
            clienteId={d.clienteId}
            consultar={consultar}
            usar={(equipo) => set({ ...d, equipo: elegirEquipo(d.equipo, equipo) })}
          />
        )}
        <div className="separador" />
        <label>
          Equipo
          <input
            {...campo("equipo", 280)}
            required
            pattern=".*\S.*"
            placeholder="Elegí un equipo o escribí el modelo"
          />
        </label>
        <div>
          <div className="pedidoIngreso">
            <label htmlFor="falla">Falla o pedido</label>
            {!opciones.some((o) => o[0] === "servicio" && elegido(d, o)) && <button
              type="button"
              aria-pressed={elegido(d, ["falla", "Solo diagnóstico"])}
              onClick={() => agregar("falla", "Solo diagnóstico")}
            >
              <ClipboardCheck size={16} />
              Solo diagnóstico
            </button>}
          </div>
          <textarea
            id="falla"
            aria-label="Falla o pedido"
            {...campo("falla", 3000)}
            rows="2"
            required
            placeholder="Elegí un servicio o una falla, escribí o dictá"
          />
        </div>
        <label>
          Accesorios
          <input {...campo("accesorios", 500)} placeholder="Sin confirmar" />
        </label>
        <details
          className="extras"
          onInvalidCapture={(e) => {
            e.currentTarget.open = true;
          }}
        >
          <summary>
            <SlidersHorizontal size={17} />
            Estado, archivos y contacto
            <ChevronDown size={16} />
          </summary>
          <fieldset>
            <legend>¿Enciende?</legend>
            {atajos("enciende", ["Sí", "No", "Sin probar"])}
          </fieldset>
          <button
            type="button"
            aria-pressed={d.accesorios === "Ninguno"}
            onClick={() => agregar("accesorios", "Ninguno")}
          >
            Sin accesorios
          </button>
          {[
            [
              "danos",
              "Daños visibles",
              [
                "Ninguno",
                "Rayones",
                "Golpes",
                "Tapa floja",
                "Vidrio roto",
                "Puerto dañado",
                "Faltan tornillos",
                "Pantalla rajada",
                "Bisagra rota",
                "Tapa trasera rota",
                "Marco doblado",
                "Señales de humedad",
              ],
            ],
            [
              "preservar",
              "Archivos a preservar · privado",
              [
                "Ninguno",
                "Documentos",
                "Fotos",
                "Escritorio",
                "Descargas",
                "Videos",
                "Proyectos",
                "Todo el disco",
                "Contactos",
                "Chats de WhatsApp",
                "Notas",
              ],
            ],
          ].map(([key, n, op]) => (
            <div key={key}>
              <label>
                {n}
                <input placeholder="Sin confirmar" {...campo(key, 500)} />
              </label>
              {atajos(key, op)}
            </div>
          ))}
          <label>
            Próximo contacto
            <input type="date" {...campo("contacto", 10)} />
          </label>
          <div className="atajos">
            {[
              [0, "Hoy"],
              [1, "Mañana"],
              [3, "En 3 días"],
            ].map(([n, t]) => {
              const fecha = new Date(hoy() + "T12:00:00Z");
              fecha.setUTCDate(fecha.getUTCDate() + n);
              const iso = fecha.toISOString().slice(0, 10);
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={d.contacto === iso}
                  onClick={() => set({ ...d, contacto: d.contacto === iso ? "" : iso })}
                >
                  <CalendarDays size={15} />
                  {t}
                </button>
              );
            })}
          </div>
        </details>
        <div className="precio">
          <label>
            Costo de revisión en ARS
            <input
              type="number"
              min="0"
              max="9999999999.99"
              step=".01"
              inputMode="decimal"
              placeholder="A acordar"
              {...campo("costo")}
            />
          </label>
          <button
            type="button"
            aria-pressed={d.costo === "0"}
            onClick={() => set({ ...d, costo: d.costo === "0" ? "" : "0" })}
          >
            Sin cargo
          </button>
        </div>
      </div>
      <div className="pie">
        <button type="button" disabled={ocupado} onClick={() => guardar(d, false)}>
          <Save size={17} />
          Borrador
        </button>
        <button className="principal" disabled={ocupado}>
          <Printer size={18} />
          Confirmar e imprimir
        </button>
      </div>
    </form>
  );
}
