import { useState, useEffect, useRef } from "react";
import { Camera, Images, Trash2, Scissors, Save } from "lucide-react";

const tipos = ["Ingreso", "Proceso", "Resultado"];
const vacio = {
  titulo: "",
  servicio: "",
  sintoma: "",
  intervencion: "",
  resultado: "",
  fecha: "",
  alcance: "",
  permiso: false,
  revisado: false,
  seleccion: [],
};
const ruta = (f) => "/api/trabajos?pase=" + f.pase;
const maxMB = import.meta.env.TUBIT_FOTO_MB;
const formatos =
  `Usá JPG, PNG o WebP de hasta ${maxMB} MB y 40 megapíxeles. Si tenés HEIC, exportalo como JPEG.`;
const reducirFoto =
  `La foto es demasiado grande. Conservá el original y exportá una copia JPG de menos de ${maxMB} MB. ` +
  "Si hace falta, reducí la resolución. Tocá «Quitar» y después «Elegir fotos» para subir la copia.";
export default function Fotos({ orden, administrador, pendiente }) {
  const [lista, setLista] = useState(),
    [error, avisar] = useState(""),
    [mensaje, decir] = useState("");
  const [tipo, elegir] = useState(tipos[0]),
    [cola, actualizar] = useState([]),
    [d, set] = useState();
  const [cambio, marcar] = useState(false),
    [espera, ocupar] = useState(false);
  // La revisión forma parte de la misma vista que el texto y los recortes.
  // Una renovación de pases sólo puede sustituir las miniaturas.
  const lectura = useRef(0);
  const escribiendo = useRef(false);
  const conflicto = useRef();
  const [desactualizado, bloquear] = useState(false);
  useEffect(() => {
    pendiente.current = cambio || espera || cola.length > 0;
    return () => { pendiente.current = false; };
  }, [cambio, espera, cola, pendiente]);
  const solicitudes = useRef(new Set());
  const cam = useRef(),
    gal = useRef(),
    elegirFotos = useRef();
  async function api(accion, extra = {}) {
    const r = await fetch("/api/trabajos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orden, accion, ...extra }),
    });
    if (r.status === 409) throw Object.assign(Error("Versión desactualizada"), { status: 409 });
    if (!r.ok)
      throw Error(
        r.status === 422
          ? "Revisá el permiso, los datos y las fotos elegidas. Quitá datos personales o de contacto."
          : "",
      );
    return r.json();
  }
  function advertir() {
    bloquear(true);
    decir("");
    avisar("");
    requestAnimationFrame(() => conflicto.current?.focus());
  }
  async function cargar(iniciar = false, esperada, revisar = false) {
    const turno = ++lectura.current;
    const res = await api("ver");
    if (turno !== lectura.current) return;
    if (esperada !== undefined && esperada !== res.revision) {
      advertir();
      return false;
    }
    if (iniciar) {
      setLista(res);
      bloquear(false);
      const volverARevisar = revisar && !res.publicado && !!res.borrador?.revisado;
      set(volverARevisar ? { ...res.borrador, revisado: false } : res.borrador);
      marcar(volverARevisar);
    } else {
      if (res.revision !== lista?.revision || res.publicado !== lista?.publicado) advertir();
      setLista(anterior => ({ ...anterior, fotos: res.fotos }));
    }
    return true;
  }
  async function accion(a, extra = {}) {
    if (escribiendo.current) return;
    escribiendo.current = true;
    ++lectura.current;
    avisar("");
    decir("");
    ocupar(true);
    try {
      const resultado = ["ver", "refrescar"].includes(a) ? null : await api(a, extra);
      const iniciar = ["guardar", "publicar", "retirar", "ver"].includes(a);
      const esperada = a === "guardar" ? (resultado.revision ?? null) : undefined;
      if (!(await cargar(iniciar, esperada, a === "ver" && desactualizado))) return;
      if (a === "guardar") decir("Borrador guardado. Sigue privado.");
      if (a === "retirar") decir("Se retiró el trabajo y se eliminaron sus copias públicas.");
    } catch (e) {
      if (e.status === 409) return advertir();
      avisar(
        e.message.startsWith("Revisá")
          ? e.message
          : "No se pudo completar. Revisá la conexión y volvé a intentar.",
      );
    } finally {
      escribiendo.current = false;
      ocupar(false);
    }
  }
  useEffect(() => {
    cargar(true).catch(() => avisar("No se pudieron cargar las fotos."));
    return () => {
      ++lectura.current;
      for (const x of solicitudes.current) x.abort();
    };
  }, []);
  useEffect(() => {
    if (!lista) return;
    const refrescar = setInterval(() => {
      if (!escribiendo.current) cargar().catch(() => avisar("Volvé a cargar las fotos."));
    }, 240000);
    return () => clearInterval(refrescar);
  }, [lista]);
  function subir(item) {
    const { file, id, tipo } = item;
    const cambio = (datos) => actualizar((c) => c.map((x) => (x.id === id ? { ...x, ...datos } : x)));
    // Reintentar con los mismos bytes no resuelve el exceso de tamaño.
    const rechazarPorTamano = () => cambio({ error: reducirFoto, file: null, cancelar: null });
    if (file.size > maxMB * 1024 * 1024) {
      return rechazarPorTamano();
    }
    const req = new XMLHttpRequest();
    solicitudes.current.add(req);
    cambio({ error: "", progreso: 0, cancelar: () => req.abort() });
    req.upload.onprogress = (e) => {
      if (e.lengthComputable) cambio({ progreso: Math.round((e.loaded / e.total) * 100) });
    };
    req.onabort = () => cambio({ error: "Carga cancelada." });
    req.onerror = req.ontimeout = () => cambio({ error: "Se cortó la conexión." });
    req.onloadend = () => solicitudes.current.delete(req);
    req.onload = () => {
      if (req.status === 413) return rechazarPorTamano();
      if (req.status !== 200) {
        cambio({ error: [415, 422].includes(req.status) ? formatos : "No se pudo subir la foto." });
        return;
      }
      actualizar((c) => c.filter((x) => x.id !== id));
      decir(
        JSON.parse(req.responseText).duplicada
          ? "La foto ya estaba en esta orden."
          : "Foto privada guardada.",
      );
      if (!escribiendo.current) cargar().catch(() => avisar("Volvé a cargar las fotos."));
    };
    const fd = new FormData();
    fd.set("foto", file, "foto");
    fd.set("orden", orden);
    fd.set("tipo", tipo);
    req.open("POST", "/api/trabajos");
    req.timeout = 90000;
    req.send(fd);
  }
  function archivos(e) {
    for (const file of e.target.files) {
      const item = { file, tipo, id: crypto.randomUUID() };
      actualizar((c) => [...c, item]);
      subir(item);
    }
    e.target.value = "";
  }
  function editar(datos) {
    set({ ...d, ...datos });
    marcar(true);
    decir("");
  }
  function seleccion(f, agregar) {
    editar({
      seleccion: agregar
        ? [...d.seleccion, { id: f.id, alt: "", recorte: [0, 0, 100, 100] }]
        : d.seleccion.filter((s) => s.id !== f.id),
      revisado: false,
    });
  }
  const publicado = !!lista?.publicado;
  const publicar = () => {
    if (confirm("¿Publicar este texto y los recortes revisados en la galería?"))
      accion("publicar", { revision: lista.revision });
  };
  const guardar = () => accion("guardar", { datos: d, revision: lista.revision });
  return (
    <section className="bloque fotos">
      <h2>Fotos privadas</h2>
      {desactualizado && <div role="alert" className="error" ref={conflicto} tabIndex={-1}>
        El trabajo cambió en otra pantalla. Conservamos tu edición. Cargá la última versión y revisala antes de publicar.
        <button disabled={espera} onClick={() => {
          if (!cambio || confirm("¿Descartás los cambios locales para ver la última versión?"))
            accion("ver");
        }}>Cargar última versión</button>
      </div>}
      <p>{formatos}</p>
      <div className="atajos">
        {tipos.map((t) => (
          <button key={t} aria-pressed={tipo === t} onClick={() => elegir(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="atajos">
        {lista && <>
          <input hidden ref={cam} type="file" accept="image/*" capture="environment" onChange={archivos} />
          <input hidden ref={gal} type="file" accept="image/*" multiple onChange={archivos} />
        </>}
        <button disabled={espera || !lista} onClick={() => cam.current.click()}>
          <Camera size={18} />
          Tomar foto
        </button>
        <button ref={elegirFotos} disabled={espera || !lista} onClick={() => gal.current.click()}>
          <Images size={18} />
          Elegir fotos
        </button>
      </div>
      {cola.map((x, i) => (
        <div key={x.id} className="atajos">
          Foto {i + 1} · {x.tipo}
          {x.error ? (
            <>
              <span role="alert">{x.error}</span>
              {x.file && <button onClick={() => subir(x)}>Reintentar foto</button>}
              <button onClick={() => {
                actualizar((c) => c.filter((z) => z !== x));
                if (!x.file) elegirFotos.current?.focus();
              }}>Quitar</button>
            </>
          ) : (
            <>
              <progress max="100" value={x.progreso || 0} aria-label="Subida" />
              <button onClick={x.cancelar}>Cancelar</button>
            </>
          )}
        </div>
      ))}
      <p role="status">{mensaje}</p>
      {error && (
        <div role="alert" className="error">
          {error}
          <button
            disabled={espera}
            onClick={() => accion(lista ? "refrescar" : "ver")}
          >
            Recargar fotos
          </button>
        </div>
      )}
      <div className="miniaturas">
        {lista?.fotos.map((f, i) => {
          const s = d?.seleccion.find((x) => x.id === f.id);
          return (
            <div key={f.id}>
              <img src={ruta(f)} alt={f.tipo + " · foto privada " + (i + 1)} />
              <div className="atajos">
                {tipos.map((t) => (
                  <button
                    key={t}
                    disabled={espera}
                    aria-pressed={f.tipo === t}
                    onClick={() => accion("clasificar", { id: f.id, tipo: t })}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="atajos">
                <a href={ruta(f) + "&original"}>Original</a>
                {administrador && (
                  <button
                    disabled={!!s || espera}
                    onClick={() => {
                      if (confirm("¿Eliminar el original privado y su miniatura?"))
                        accion("borrar", { id: f.id });
                    }}
                  >
                    <Trash2 size={16} />
                    Eliminar
                  </button>
                )}
              </div>
              {d && !publicado && (
                <label>
                  <input
                    type="checkbox"
                    checked={!!s}
                    disabled={espera || (!s && d.seleccion.length >= 8)}
                    onChange={(e) => seleccion(f, e.target.checked)}
                  />
                  Incluir foto {i + 1} en el trabajo
                </label>
              )}
            </div>
          );
        })}
      </div>
      {!d && lista && !desactualizado && (
        <button
          onClick={() => {
            set(vacio);
            marcar(false);
          }}
        >
          Crear borrador de trabajo
        </button>
      )}
      {d && (
        <fieldset disabled={espera} className="trabajo" style={{ minWidth: 0 }}>
          <h2>{publicado ? "Trabajo publicado" : "Borrador de trabajo"}</h2>
          {publicado ? (
            <>
              <p>{d.titulo}</p>
              {administrador && (
                <>
                  <p>
                    Retirarlo elimina los derivados. Las copias que alguien ya descargó no se pueden
                    recuperar.
                  </p>
                  <button
                    disabled={espera || desactualizado}
                    onClick={() => {
                      if (confirm("¿Retirar el trabajo y borrar los derivados?")) accion("retirar");
                    }}
                  >
                    Retirar publicación
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              <p>
                Elegí hasta ocho fotos arriba. Recortá rostros, etiquetas, documentos y pantallas. Omití
                nombres, ubicaciones, teléfonos y costos.
              </p>
              {d.seleccion.map((s, i) => {
                const foto = lista.fotos.find((f) => f.id === s.id);
                const modificar = (patch) =>
                  editar({
                    seleccion: d.seleccion.map((x) => (x.id === s.id ? { ...x, ...patch } : x)),
                    revisado: false,
                  });
                return foto && <Recorte key={s.id} {...{ s, i, foto, modificar }} />;
              })}
              <div className="columnas">
                <div>
                  <label>
                    Título
                    <input
                      maxLength="120"
                      value={d.titulo}
                      onChange={(e) => editar({ titulo: e.target.value, revisado: false })}
                    />
                  </label>
                  <label>
                    Servicio
                    <select
                      value={d.servicio}
                      onChange={(e) => editar({ servicio: e.target.value, revisado: false })}
                    >
                      <option value="">Elegí el servicio</option>
                      <option>Reparación</option>
                      <option>Mantenimiento</option>
                      <option>Armado a medida</option>
                    </select>
                  </label>
                  {[
                    ["sintoma", "Síntoma general"],
                    ["intervencion", "Intervención"],
                    ["resultado", "Resultado verificable"],
                  ].map(([k, t]) => (
                    <label key={k}>
                      {t}
                      <textarea
                        maxLength="500"
                        value={d[k]}
                        onChange={(e) => editar({ [k]: e.target.value, revisado: false })}
                      />
                    </label>
                  ))}
                </div>
                <div>
                  {administrador ? (
                    <>
                      <h3>Permiso de publicación</h3>
                      <label>
                        Fecha del permiso
                        <input
                          type="date"
                          value={d.fecha}
                          onChange={(e) => editar({ fecha: e.target.value })}
                        />
                      </label>
                      <label>
                        Alcance del permiso
                        <textarea
                          maxLength="500"
                          value={d.alcance}
                          onChange={(e) => editar({ alcance: e.target.value })}
                        />
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={d.permiso}
                          onChange={(e) => editar({ permiso: e.target.checked })}
                        />
                        Tengo permiso para publicar este trabajo y estas fotos.
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={d.revisado}
                          onChange={(e) => editar({ revisado: e.target.checked })}
                        />
                        Revisé el texto y los recortes. No incluyen datos privados.
                      </label>
                      <p>Guardá los cambios antes de publicar.</p>
                    </>
                  ) : (
                    <p>El administrador revisa el borrador y gestiona el permiso de publicación.</p>
                  )}
                  {d.seleccion.length > 0 && <VistaPrevia datos={d} fotos={lista.fotos} />}
                  <div className="atajos">
                    <button onClick={guardar} disabled={espera || desactualizado}>
                      <Save size={18} />
                      Guardar borrador
                    </button>
                    {administrador && (
                      <button
                        className="principal"
                        disabled={desactualizado || espera || cambio || !d.permiso || !d.revisado || !d.seleccion.length}
                        onClick={publicar}
                      >
                        Publicar trabajo
                      </button>
                    )}
                  </div>
                  <p role="status">{error || mensaje}</p>
                </div>
              </div>
            </>
          )}
        </fieldset>
      )}
    </section>
  );
}

function VistaPrevia({ datos, fotos }) {
  return (
    <article className="bloque" aria-label="Vista previa de la publicación" style={{ overflowWrap: "anywhere" }}>
      <h3>Vista previa de la publicación</h3>
      {datos.seleccion.map(({ id, alt, recorte }) => {
        const foto = fotos.find((f) => f.id === id);
        const [x, y, w, h] = recorte;
        return foto && (
          <img key={id} src={ruta(foto)} alt={alt}
            style={{ width: "100%", clipPath: `inset(${y}% ${100 - x - w}% ${100 - y - h}% ${x}%)` }}
          />
        );
      })}
      <small>{datos.servicio}</small>
      <h3>{datos.titulo}</h3>
      <p>{datos.sintoma}</p>
      <p>{datos.intervencion}</p>
      <strong>{datos.resultado}</strong>
    </article>
  );
}

function Recorte({ s, i, foto, modificar }) {
  const [x, y, w, h] = s.recorte;
  const bordes = [x, y, 100 - x - w, 100 - y - h];
  return (
    <fieldset className="recorte">
      <legend>
        <Scissors size={18} /> Recorte {i + 1}
      </legend>
      <div className="columnas">
        <img
          src={ruta(foto)}
          alt={"Vista previa " + (i + 1)}
          style={{ clipPath: "inset(" + y + "% " + bordes[2] + "% " + bordes[3] + "% " + x + "%)" }}
        />
        <div>
          {["Izquierda", "Arriba", "Derecha", "Abajo"].map((b, j) => (
            <label key={b}>
              {b} · {bordes[j]}%
              <input
                type="range"
                min="0"
                max={90 - bordes[(j + 2) % 4]}
                value={bordes[j]}
                onChange={(e) => {
                  const a = [...bordes];
                  a[j] = Number(e.target.value);
                  modificar({ recorte: [a[0], a[1], 100 - a[0] - a[2], 100 - a[1] - a[3]] });
                }}
              />
            </label>
          ))}
        </div>
      </div>
      <label>
        Texto alternativo {i + 1}
        <input maxLength="240" value={s.alt} onChange={(e) => modificar({ alt: e.target.value })} />
      </label>
    </fieldset>
  );
}
