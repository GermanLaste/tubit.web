const timeZone = "America/Argentina/Buenos_Aires";
const calendario = new Intl.DateTimeFormat("sv-SE", { timeZone });
function formato(opciones) {
  const formatoFecha = new Intl.DateTimeFormat("es-AR", { timeZone, ...opciones });
  return (valor) => {
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? fecha.toString() : formatoFecha.format(fecha);
  };
}
export const fecha = formato({ dateStyle: "short", timeStyle: "short" });
export const fechaCorta = formato({ dateStyle: "short" });
const diaLargo = formato({ weekday: "long", day: "numeric", month: "long" });
export const dia = (f) => diaLargo(f + "T12:00:00Z");
export const hoy = () => calendario.format();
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
export const normalizar = (s) => (s || "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
export function coincideNumero(x, q) {
  if (!/^[+\d ()-]+$/.test(q)) return false;
  const cifras = q.replace(/\D/g, "");
  return cifras.length > 2 && String(x).replace(/\D/g, "").includes(cifras);
}
export const coincide = (x, q) => normalizar(x).includes(normalizar(q)) || coincideNumero(x, q);
