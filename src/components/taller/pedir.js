export async function pedir(accion, datos) {
  const r = await fetch("/api/taller", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accion, datos }),
  });
  if (!r.ok) {
    const mensajes = {
      401: "Sesión vencida. Ingresá en otra pestaña y reintentá acá.",
      403: "Ya no tenés acceso a esta acción. Actualizá la página para ver tus órdenes.",
      409:
        {
          eliminarBorrador: "El borrador cambió. Actualizá las órdenes antes de eliminarlo.",
          archivarOrden: "La orden cambió en otra pestaña. Actualizá las órdenes.",
          restaurarOrden: "La orden cambió en otra pestaña. Actualizá las órdenes.",
          altaTecnico: "Ese nombre o cuenta ya está registrado. Revisá el equipo antes de agregarlo.",
          asignar: "La asignación cambió. Volvé a abrir la orden para ver quién la tiene a cargo.",
          estado: "La ficha cambió. Tus cambios siguen en el formulario. Compará las dos versiones en Seguimiento.",
        }[accion] ||
        "El informe cambió en otra pestaña. Copiá tus cambios y volvé a abrirlo para revisar la última versión.",
      422: accion === "archivarOrden" ? "Retirá la publicación en Fotos y trabajo antes de eliminar la orden." : "Revisá los datos antes de guardar.",
    };
    const error = Error(mensajes[r.status]);
    error.status = r.status;
    error.conflictoBorrador = r.status === 409 && ["borrador", "recibir"].includes(accion);
    throw error;
  }
  return r.json();
}
