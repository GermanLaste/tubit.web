import { useEffect, useRef, useState } from "react";
import { Printer } from "lucide-react";

// Cortes conservadores en caracteres Unicode. El último control se hace con
// las fuentes cargadas y las dimensiones reales de la copia en milímetros.
function paginas(doc) {
  const faltante = "Sin confirmar";
  const filas = [
    ["Cliente", doc.cliente],
    ["Equipo", doc.equipo],
    ["Accesorios", doc.accesorios],
    ["Daños visibles", doc.danos],
    ["Enciende", doc.enciende],
    ["Falla declarada", doc.falla],
    [
      "Revisión",
      doc.costo == null
        ? "A acordar"
        : doc.costo === 0
          ? "Sin cargo (ARS 0)"
          : "ARS " + doc.costo.toLocaleString("es-AR", { minimumFractionDigits: 2 }),
    ],
  ];
  const anexos = [];
  const base = filas.map(([key, value]) => {
    const texto = Array.from((value || faltante).replace(/\s+/g, " "));
    const limite = key === "Falla declarada" ? 150 : 70;
    if (texto.length <= limite) return [key, texto.join("")];
    const n = anexos.length + 1;
    while (texto.length) {
      const corte = texto.length > 440 ? texto.lastIndexOf(" ", 439) : -1;
      anexos.push([key, texto.splice(0, corte > 300 ? corte + 1 : 440).join("")]);
    }
    return [key, "Ver anexo " + n + (n === anexos.length ? "" : " a " + anexos.length)];
  });
  return { base, anexos };
}
export default function Constancia({ doc }) {
  const [a5, elegir] = useState(false),
    [listo, listar] = useState(false);
  const [alerta, avisar] = useState(false);
  const primera = useRef(true);
  const { base, anexos } = paginas(doc);
  const fecha = new Date(doc.fecha).toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    dateStyle: "short",
    timeStyle: "short",
  });
  useEffect(() => {
    let mounted = true;
    document.fonts.ready.then(() => {
      if (!mounted) return;
      const exceso = [...document.querySelectorAll(".copia")].some(
        (c) => c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1,
      );
      avisar(exceso);
      listar(!exceso);
      if (!exceso && !anexos.length && primera.current) window.print();
      primera.current = false;
    });
    return () => {
      mounted = false;
    };
  }, [a5]);
  return (
    <>
      <style>{"@page { size: " + (a5 ? "A5 landscape" : "A4 portrait") + "; margin: 0; }"}</style>
      <div className="controles">
        <label>
          Formato
          <select
            value={a5 ? "a5" : "a4"}
            onChange={(e) => {
              listar(false);
              elegir(e.target.value === "a5");
            }}
          >
            <option value="a4">A4 · Dos copias</option>
            <option value="a5">A5 · Una copia</option>
          </select>
        </label>
        <button className="principal" disabled={!listo} onClick={() => window.print()}>
          <Printer />
          Imprimir
        </button>
      </div>
      {!!anexos.length && (
        <p role="status">
          El texto ocupa {anexos.length} anexo(s). Imprimí las {anexos.length + 1} hojas y entregá los
          anexos con la constancia.
        </p>
      )}
      {alerta && (
        <p role="alert">
          El texto supera el área de impresión. Revisá el tamaño de fuente antes de imprimir.
        </p>
      )}
      <div className="papel">
        {[null, ...anexos].map((anexo, i) => (
          <div className="hoja" key={i}>
            {(a5 ? ["Cliente"] : ["Cliente", "Taller"]).map((copia) => (
              <article key={copia} className="copia">
                <div className="membrete">
                  <img src="/brand/marca.svg" width="38" alt="" />
                  <div>
                    <strong>{doc.taller}</strong>
                    <br />
                    {doc.canal}
                  </div>
                  <div>
                    <b>
                      {i ? "Anexo " + i + " de " + anexos.length : "Recepción"} · {copia}
                    </b>
                    <br />
                    {fecha} · v{doc.version}
                  </div>
                  <strong>#{doc.folio}</strong>
                </div>
                {anexo ? (
                  <div className="anexo">
                    <b>{anexo[0]}</b>
                    <p>{anexo[1]}</p>
                  </div>
                ) : (
                  <>
                    <dl>
                      {base.map(([k, v]) => (
                        <div key={k}>
                          <dt>{k}</dt>
                          <dd>{v}</dd>
                        </div>
                      ))}
                    </dl>
                    <p>{doc.alcance}</p>
                  </>
                )}
                <div className="firmas">
                  <span>Firma del cliente</span>
                  <span>Firma del taller</span>
                  <b>Sin valor fiscal</b>
                </div>
              </article>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
