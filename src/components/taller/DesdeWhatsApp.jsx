import { useRef, useState } from "react";
import { Check, Copy, FileUp, MessageCircle, X } from "lucide-react";
import { aplicar, interpretar, limiteJSON, promptWhatsApp } from "./whatsapp.js";

const instrucciones = promptWhatsApp();
function reemplaza(d, s) {
  const actual = d[s.campo];
  if (!actual || actual === s.valor) return false;
  if (s.campo === "equipo") return true;
  return ["accesorios", "preservar"].includes(s.campo) && (actual === "Ninguno" || s.valor === "Ninguno");
}

export default function DesdeWhatsApp({ orden, cerrar, aceptar }) {
  const dialogo = useRef(null), prompt = useRef(null), entrada = useRef(null), titulo = useRef(null);
  const [json, escribir] = useState("");
  const [revision, revisar] = useState(null);
  const [error, avisar] = useState("");
  const [copiado, copiar] = useState(false);
  const [marcadas, marcar] = useState([]);
  const elegidas = revision?.sugerencias.filter((_, i) => marcadas[i]) || [];
  const aplicando = useRef(false);

  async function copiarPrompt() {
    try {
      await navigator.clipboard.writeText(instrucciones);
      copiar(true);
      avisar("");
      entrada.current?.focus();
    } catch {
      if (!prompt.current) return;
      prompt.current.closest("details").open = true;
      prompt.current.focus();
      prompt.current.select();
      avisar("Copiá el texto seleccionado con el menú del navegador.");
    }
  }
  async function leerArchivo(e) {
    const archivo = e.target.files[0];
    e.target.value = "";
    if (!archivo) return;
    if (archivo.size > limiteJSON * 4 || !/\.json$/i.test(archivo.name))
      return avisar("Elegí un archivo .json de hasta 64 KB.");
    try {
      const contenido = await archivo.text();
      if (contenido.length > limiteJSON) return avisar("El JSON supera los 16.000 caracteres.");
      escribir(contenido);
      avisar("");
      entrada.current?.focus();
    } catch {
      avisar("No pudimos leer el archivo. Pegá el JSON en el recuadro.");
    }
  }
  function avanzar() {
    try {
      const resultado = interpretar(json);
      revisar(resultado);
      marcar(resultado.sugerencias.map((s) => !reemplaza(orden, s)));
      avisar("");
      requestAnimationFrame(() => titulo.current?.focus());
    } catch (e) {
      avisar(e.message);
      entrada.current.focus();
    }
  }
  function confirmar() {
    try {
      const nueva = aplicar(orden, elegidas);
      aplicando.current = true;
      dialogo.current.close();
      aceptar(nueva);
    } catch (e) {
      avisar(e.message);
    }
  }
  return (
    <dialog className="desdeChat" aria-labelledby="tituloChat"
      ref={(el) => { dialogo.current = el; if (el && !el.open) el.showModal(); }}
      onClose={() => { if (!aplicando.current) cerrar(); }}>
      <header>
        <MessageCircle size={21} aria-hidden="true" />
        <h2 id="tituloChat" tabIndex={-1} ref={titulo}>{revision ? "Revisá las sugerencias" : "Desde WhatsApp"}</h2>
        <button aria-label="Cerrar sin aplicar" onClick={() => dialogo.current.close()}><X size={20} /></button>
      </header>
      <div className="pasosChat" key={revision ? "revision" : "entrada"}>
        {!revision ? <>
          <h3>1. Copiá el prompt de TuBit</h3>
          <p>Pegalo en ChatGPT. Después, pegá sólo los mensajes sobre este equipo. Sacá nombres, teléfonos, claves y otros datos personales.</p>
          <button onClick={copiarPrompt}>
            {copiado ? <Check size={18}/> : <Copy size={18}/>}
            {copiado ? "Prompt copiado" : "Copiar prompt"}
          </button>
          <details>
            <summary>Ver el prompt completo</summary>
            <textarea ref={prompt} aria-label="Prompt de TuBit" value={instrucciones} readOnly rows={5} />
          </details>
          <h3><label htmlFor="respuestaChat">2. Pegá el JSON de ChatGPT</label></h3>
          <textarea ref={entrada} id="respuestaChat" value={json} spellCheck={false} autoComplete="off"
            onChange={(e) => { escribir(e.target.value); avisar(""); }}
            placeholder="Pegá acá la respuesta completa, con las llaves { }" rows={5}/>
          <label className="archivoChat">
            <FileUp size={17} /> Abrir archivo .json
            <input type="file" accept=".json,application/json" onChange={leerArchivo} />
          </label>
          <p className="notaChat">El prompt sólo incluye el catálogo. TuBit revisa el JSON en este dispositivo. El nombre y el teléfono se completan en la orden.</p>
        </> : <>
          <p>Quitá lo que no corresponda. Las frases son las que devolvió ChatGPT. Comparalas con el chat original.</p>
          {revision.sugerencias.map((s,i) => (
            <label key={i} className="datoChat">
              <input type="checkbox" checked={marcadas[i]} aria-label={s.valor}
                onChange={() => { marcar(marcadas.map((v,j) => j===i ? !v : v)); avisar(""); }}/>
              <span>
                <small>{s.titulo}</small>
                <strong>{s.valor}</strong>
                {s.cita && <span>«{s.cita}»</span>}
                {reemplaza(orden, s) && <em>Si lo marcás, reemplaza «{orden[s.campo]}».</em>}
              </span>
            </label>
          ))}
          {!!revision.dudas.length && <div className="dudasChat">
            <strong>Por confirmar con el cliente</strong>
            <ul>{revision.dudas.map((d,i) => <li key={i}>{d}</li>)}</ul>
          </div>}
          <p className="notaChat">Podés editar todo en la orden. Las citas y las dudas quedan afuera. No se guarda ni se imprime nada en este paso.</p>
        </>}
      </div>
      {error && <p role="alert">{error}</p>}
      <footer>
        {revision && <button onClick={() => {
          revisar(null); avisar("");
          requestAnimationFrame(() => entrada.current?.focus());
        }}>Volver</button>}
        <button className="principal" disabled={revision ? !elegidas.length : !json.trim()}
          onClick={revision ? confirmar : avanzar}>
          {revision ? "Aplicar a la orden (" + elegidas.length + ")" : "Revisar sugerencias"}
        </button>
      </footer>
    </dialog>
  );
}
