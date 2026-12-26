// El pase acota la vida del enlace. La API valida además la sesión y la orden.
export function crearPases(ahora = Date.now) {
  const pases = new Map();
  return {
    emitir(orden, id) {
      const ticket = crypto.randomUUID();
      pases.set(ticket, { orden, id, hasta: ahora() + 300000 });
      return ticket;
    },
    leer(ticket) {
      const dato = pases.get(ticket);
      if (dato?.hasta > ahora()) return dato;
      pases.delete(ticket);
    },
    limpiar() {
      for (const [k, v] of pases) if (v.hasta <= ahora()) pases.delete(k);
    },
  };
}
