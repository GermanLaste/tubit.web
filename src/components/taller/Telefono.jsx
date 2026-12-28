import { useEffect, useRef, useState } from "react";
import { Phone, Pencil } from "lucide-react";

import { ocultarTelefono } from "../../lib/telefono.js";

export function Telefono({ numero, permitir = true, vacio = "Sin teléfono" }) {
  const [visible, mostrar] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const ocultar = () => mostrar(false);
    const plazo = setTimeout(ocultar, 15000);
    window.addEventListener("blur", ocultar);
    return () => {
      clearTimeout(plazo);
      window.removeEventListener("blur", ocultar);
    };
  }, [visible]);
  if (!numero) return vacio;
  const ver = permitir && visible;
  return <span className="telefonoPrivado">
    {ver ? numero : ocultarTelefono(numero)}
    {permitir && <button type="button" aria-label={ver ? "Ocultar teléfono" : "Mostrar teléfono"}
      onBlur={() => mostrar(false)} onClick={() => mostrar(!ver)}>
      {ver ? "Ocultar" : "Ver"}
    </button>}
  </span>;
}

export function CampoTelefono({ campo, contacto }) {
  const [editando, editar] = useState(false);
  const input = useRef(null);
  const oculto = !!campo.value && !editando;
  useEffect(() => {
    if (!editando) return;
    const ocultar = () => input.current?.blur();
    window.addEventListener("blur", ocultar);
    return () => window.removeEventListener("blur", ocultar);
  }, [editando]);
  return <div className="campoTelefono">
    <label htmlFor="telefonoRecepcion">Teléfono <small>{contacto ? "para el contacto" : "(opcional)"}</small></label>
    <span className="conIcono">
      {!oculto && <Phone size={16} />}
      <input id="telefonoRecepcion" ref={input} type="tel" {...campo}
        value={oculto ? ocultarTelefono(campo.value) : campo.value}
        readOnly={oculto} autoComplete="off" placeholder="Número"
        required={!!contacto} pattern="[+0-9 \(\)\-]{6,32}"
        onFocus={() => { if (!oculto) editar(true); }}
        onChange={e => { editar(true); campo.onChange(e); }}
        onBlur={() => editar(false)} />
      {oculto && <button type="button" aria-label="Editar teléfono" title="Editar teléfono" onClick={() => {
        editar(true);
        input.current.focus();
      }}><Pencil size={16} /></button>}
    </span>
  </div>;
}
