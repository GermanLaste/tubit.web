const zona = "America/Argentina/Buenos_Aires";
export const fecha = (valor, opts = { dateStyle: "short", timeStyle: "short" }) =>
  new Date(valor).toLocaleString("es-AR", { timeZone: zona, ...opts });
export const hoy = () => new Date().toLocaleDateString("sv-SE", { timeZone: zona });
export const dia = (f) => fecha(f + "T12:00:00Z", { weekday: "long", day: "numeric", month: "long" });
export const estados = [
  "Recibido",
  "Diagnóstico",
  "Esperando aprobación",
  "Esperando repuesto",
  "En reparación",
  "Pruebas",
  "Listo",
  "Entregado",
  "Cancelado",
];
const normal = (s) => (s || "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
export const coincide = (x, q) =>
  normal(x).includes(normal(q)) ||
  (/^[+\d ()-]+$/.test(q) &&
    q.replace(/\D/g, "").length > 2 &&
    String(x).replace(/\D/g, "").includes(q.replace(/\D/g, "")));
