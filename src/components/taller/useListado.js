import { useEffect, useState } from "react";

// Las respuestas de búsquedas anteriores no deben reemplazar la consulta actual.
// La referencia de inicio cambia al actualizar la lista o guardar una ficha.
export default function useListado(consultar, seccion, consulta, responsable = "", inicio) {
  const [pagina, guardar] = useState(null);
  useEffect(() => {
    if (!seccion) {
      guardar(null);
      return;
    }
    const clave = { seccion, consulta, responsable, inicio };
    let vigente = true;
    async function cargar(previas = [], cursor) {
      if (!vigente) return;
      guardar({ ...clave, filas: previas, pendiente: true });
      try {
        const { filas, siguiente } = await consultar("hoy", { seccion, consulta, responsable, cursor });
        if (!vigente) return;
        const todas = [...previas, ...filas];
        guardar({ ...clave, filas: todas, mas: siguiente && (() => cargar(todas, siguiente)) });
      } catch (e) {
        if (vigente) guardar({
          ...clave, filas: previas, error: e.status ? e.message : "No se pudo completar la búsqueda.",
          mas: () => cargar(previas, cursor),
        });
      }
    }
    const espera = setTimeout(cargar, consulta ? 200 : 0);
    return () => { vigente = false; clearTimeout(espera); };
  }, [consultar, seccion, consulta, responsable, inicio]);
  if (seccion && pagina?.seccion === seccion && pagina.consulta === consulta &&
      pagina.responsable === responsable && pagina.inicio === inicio) return pagina;
  return { filas: [], pendiente: !!seccion };
}
