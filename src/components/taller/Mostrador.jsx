import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ChevronDown,
  ClipboardList,
  LayoutGrid,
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
  Phone,
  Star,
  History,
  CalendarDays,
  ClipboardCheck,
} from "lucide-react";
import Hardware, { Materiales } from "./Hardware.jsx";
import { coincide, hoy } from "./util.js";
import {
  opciones,
  elegido,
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
  ["falla", "Fallas", TriangleAlert],
  ["accesorios", "Accesorios", Cable],
];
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
  consultar,
}) {
  const [categoria, filtrar] = useState("todo"),
    [q, buscar] = useState(""),
    [detalle, mostrar] = useState(esBorrador);
  const [mensaje, avisar] = useState("");
  const orden = useRef(),
    verOrden = useRef();
  const [favoritos, marcar] = useState(leerFavoritos);
  const [avisoLocal, informar] = useState("");
  const opcionesVisibles = buscarOpciones(categoria, q, favoritos);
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
    if (window.scrollY > 80) window.scrollTo(0, 0);
  }
  const seleccion = opciones.filter((o) => elegido(d, o));
  useEffect(() => {
    if (detalle) orden.current?.focus();
    else if (verOrden.current?.offsetWidth && document.activeElement === document.body)
      verOrden.current.focus({ preventScroll: true });
  }, [detalle]);
  function sumar(opcion) {
    const [k, t] = opcion,
      quitar = elegido(d, opcion);
    const texto = textoOpcion(opcion);
    if (
      texto === "Ninguno" &&
      !quitar &&
      d.accesorios &&
      !confirm("¿Quitás los accesorios anotados y confirmás que no trajo ninguno?")
    )
      return;
    const valor = k === "equipo" ? (quitar ? "" : elegirEquipo(d.equipo, texto)) : alternar(d[k], texto);
    if (valor === d[k]) return;
    if (valor.length > (k === "falla" ? 3000 : 500)) {
      avisar("No queda espacio en el campo. Revisá la orden.");
      return;
    }
    set({ ...d, [k]: valor });
    avisar((quitar ? "Quitaste " : "Agregaste ") + t);
  }
  return (
    <div className={"mostrador" + (detalle ? " mostrando" : "")}>
      <section className="catalogo">
        <Materiales />
        <div className="encabezado">
          <h1 tabIndex={-1}>Mostrador</h1>
          <div className="buscarAtajos">
            <label className="buscar">
              <Search size={18} />
              <input
                type="search"
                placeholder="Buscar en el catálogo"
                aria-label="Buscar en el catálogo"
                value={q}
                onChange={(e) => buscar(e.target.value)}
              />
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
          {tipos.map(([key, label, Icon]) => (
            <button key={key} aria-pressed={categoria === key} onClick={() => abrirCategoria(key)}>
              <Icon size={17} />
              {label}
            </button>
          ))}
        </div>
        {avisoLocal && <p role="status">{avisoLocal}</p>}
        <button
          className="saltarOrden"
          onClick={() => {
            if (verOrden.current.offsetWidth) mostrar(true);
            else orden.current.focus();
          }}
        >
          Ir a la orden
        </button>
        <div className="productos">
          {opcionesVisibles.map((op) => {
            const [k, t, id] = op,
              activo = elegido(d, op);
            return (
              <div key={id} className="tarjeta">
                <button className={"producto " + k} aria-pressed={activo} onClick={() => sumar(op)}>
                  <span className="ilustracion">
                    <Hardware tipo={id} />
                  </span>
                  <span className="nombre">
                    {t}
                    <span className="sumar">{activo ? <Check size={17} /> : <Plus size={17} />}</span>
                  </span>
                </button>
                <button
                  className="estrella"
                  aria-pressed={favoritos.includes(id)}
                  aria-label={"Favorito · " + t}
                  title={favoritos.includes(id) ? "Quitar de favoritos" : "Agregar a favoritos"}
                  onClick={() => favorito(id)}
                >
                  <Star size={17} fill={favoritos.includes(id) ? "var(--lime)" : "none"} />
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
            <button
              onClick={() => {
                filtrar("todo");
                buscar("");
              }}
            >
              Ver todo
            </button>
          </div>
        )}
        <div role="status" className={mensaje.startsWith("No queda") ? "error" : "oculto"}>
          {mensaje}
        </div>
        <div className="movil bandeja">
          {!!seleccion.length && <p>{seleccion.map(([, texto]) => texto).join(" · ")}</p>}
          <button ref={verOrden} className="principal" onClick={() => mostrar(true)}>
            <ClipboardList size={20} />
            Recibir equipo {!!seleccion.length && <span aria-hidden="true">{seleccion.length}</span>}
            <ChevronRight size={19} />
          </button>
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
          <ClipboardList size={22} className="escritorio" />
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
  const clientesEncontrados = clientes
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
                      {c.nombre} · {c.telefono || "Sin teléfono"} · {c.id.slice(0, 5)}
                    </button>
                  ))}
                </div>
              )
            )}
          </div>
          <label>
            Teléfono <small>{d.contacto ? "para el contacto" : "(opcional)"}</small>
            <span className="conIcono">
              <Phone size={16} />
              <input
                type="tel"
                {...campo("telefono", 32)}
                placeholder="Número"
                required={!!d.contacto}
                pattern="[+0-9 \(\)\-]{6,32}"
              />
            </span>
          </label>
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
            placeholder="Elegí una PC o escribí el modelo"
          />
        </label>
        <div>
          <div className="pedidoIngreso">
            <label htmlFor="falla">Falla declarada</label>
            <button
              type="button"
              aria-pressed={elegido(d, ["falla", "Solo diagnóstico"])}
              onClick={() => agregar("falla", "Solo diagnóstico")}
            >
              <ClipboardCheck size={16} />
              Solo diagnóstico
            </button>
          </div>
          <textarea
            id="falla"
            aria-label="Falla declarada"
            {...campo("falla", 3000)}
            rows="2"
            required
            placeholder="Elegí una falla, escribí o dictá"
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
