import { useEffect, useRef } from "react";

// El navegador sólo conserva una posición y una marca de esta sesión del panel.
// Las búsquedas, la selección y el foco viven en memoria hasta recargar o salir.
export default function useRecorrido(actual, abrir, proteger) {
  const pasos = useRef([]);
  const indice = useRef(0);
  const sesion = useRef(null);
  const pendiente = useRef(null);
  const vigente = useRef();
  vigente.current = { actual, abrir, proteger };

  function guardar() {
    pasos.current[indice.current] = {
      ...vigente.current.actual,
      y: window.scrollY,
      foco: document.activeElement?.id,
    };
  }
  function avanzar() {
    guardar();
    pasos.current.length = ++indice.current;
    history.pushState({ taller: sesion.current, paso: indice.current }, "");
  }
  function volverSi(coincide) {
    const anterior = pasos.current[indice.current - 1];
    if (!anterior || !coincide(anterior)) return false;
    history.back();
    return true;
  }
  function olvidar(id) {
    for (const paso of pasos.current) {
      if (paso?.id === id) {
        paso.vista = paso.desdeClientes ? "clientes" : "hoy";
        paso.id = null;
      }
    }
  }
  useEffect(() => {
    const restauracion = history.scrollRestoration;
    history.scrollRestoration = "manual";
    sesion.current = crypto.randomUUID();
    history.replaceState({ ...history.state, taller: sesion.current, paso: 0 }, "");
    function recorrer({ state }) {
      if (state?.taller !== sesion.current) return;
      const destino = state.paso;
      const origen = indice.current;
      const previsto = pendiente.current;
      pendiente.current = null;
      if (destino === origen) {
        previsto?.alVolver?.();
        return;
      }
      // popstate llega después del movimiento. Volver al origen antes de
      // preguntar permite cancelar o fallar al guardar sin perder el lugar.
      const proteger = vigente.current.proteger();
      if (proteger && previsto?.aceptado !== destino) {
        pendiente.current = { alVolver: () => proteger(() => {
          pendiente.current = { aceptado: destino };
          history.go(destino - origen);
        }) };
        history.go(origen - destino);
        return;
      }
      guardar();
      indice.current = destino;
      vigente.current.abrir(pasos.current[destino], () => {
        indice.current = origen;
        history.go(origen - destino);
      });
    }
    window.addEventListener("popstate", recorrer);
    return () => {
      window.removeEventListener("popstate", recorrer);
      history.scrollRestoration = restauracion;
    };
  }, []);
  return { avanzar, volverSi, olvidar };
}
