import { coincide } from "./util.js";

// Campo de la orden, texto, identificador de ilustración y términos de búsqueda.
// Las primeras doce conservan la ubicación del mostrador original.
export const opciones = [
  ["equipo", "PC de escritorio", "pc", "computadora torre gabinete"],
  ["equipo", "PC gamer", "gamer", "gaming rgb juegos"],
  ["equipo", "PC compacta", "compacta", "gabinete chico sff"],
  ["equipo", "Mini PC", "mini", "nuc"],
  ["falla", "No enciende", "power", "no prende no arranca sin energía"],
  ["falla", "Sin imagen", "monitor", "no da video pantalla negra sin señal"],
  ["falla", "Se recalienta", "fan", "alta temperatura calienta calor"],
  ["falla", "Está lenta", "lento", "lentitud tarda rendimiento"],
  ["accesorios", "Cable de alimentación", "cable", "corriente power 220 energía"],
  ["accesorios", "Teclado", "teclado", "keyboard"],
  ["accesorios", "Mouse", "mouse", "ratón"],
  ["accesorios", "Cable HDMI", "hdmi", "video"],
  ["equipo", "PC de oficina", "oficina", "trabajo escritorio"],
  ["equipo", "Estación de trabajo", "workstation", "workstation edición diseño"],
  ["equipo", "Torre grande", "torre", "gabinete full tower"],
  ["equipo", "Componentes para armado", "partes", "pc desarmada piezas armar"],
  ["falla", "Se reinicia", "reinicio", "reinicio bucle sola"],
  ["falla", "Se apaga sola", "apagado", "apaga apagón"],
  ["falla", "No inicia el sistema", "inicio", "arranque windows no carga no bootea"],
  ["falla", "Se congela", "congelada", "se cuelga trabada tilda bloquea"],
  ["falla", "Hace ruido", "ruido", "ventilador cooler ruidos zumbido"],
  ["falla", "Pantalla azul", "azul", "bsod error windows"],
  ["falla", "Sin internet", "red", "wifi wi-fi conexión red ethernet"],
  ["falla", "Sin sonido", "sonido", "no se escucha audio parlantes"],
  ["falla", "No detecta el disco", "disco", "ssd rígido hdd almacenamiento"],
  ["falla", "Fallan los USB", "usb", "puertos periféricos"],
  ["falla", "Imagen con rayas", "rayas", "video pantalla parpadea líneas"],
  ["falla", "Falla intermitente", "intermitente", "a veces ocasional aleatoria"],
  ["accesorios", "Monitor", "pantalla", "display pantalla"],
  ["accesorios", "Fuente externa", "fuente", "adaptador cargador transformador"],
  ["accesorios", "Pendrive", "pendrive", "memoria usb pen drive"],
  ["accesorios", "Disco externo", "externo", "ssd hdd rígido usb"],
  ["accesorios", "Cable de red", "ethernet", "lan ethernet rj45 internet"],
  ["accesorios", "Adaptador Wi-Fi", "wifi", "antena wifi inalámbrico usb"],
  ["accesorios", "Auriculares", "auriculares", "cascos headset audio"],
  ["accesorios", "Sin accesorios", "ninguno", "ninguno solo gabinete"],
];

export const textoOpcion = ([, texto, id]) => (id === "ninguno" ? "Ninguno" : texto);
const partes = (s) => (s || "").split(", ").filter(Boolean);
export function elegido(d, opcion) {
  const valor = d[opcion[0]],
    texto = textoOpcion(opcion);
  return opcion[0] === "equipo" ? valor === texto : partes(valor).includes(texto);
}
export function buscarOpciones(categoria, q, favoritos) {
  const palabras = q.trim().split(/\s+/);
  return opciones.filter(([campo, texto, id, alias]) => {
    if (
      categoria === "favoritos" ? !favoritos.includes(id) : categoria !== "todo" && categoria !== campo
    )
      return false;
    return palabras.every((p) => coincide(texto + " " + alias, p));
  });
}
export function alternar(valor, opcion) {
  if (opcion === "Ninguno") return valor === opcion ? "" : opcion;
  const actuales = partes(valor).filter((x) => x !== "Ninguno");
  return (actuales.includes(opcion) ? actuales.filter((x) => x !== opcion) : [...actuales, opcion]).join(
    ", ",
  );
}
export function elegirEquipo(actual, nuevo) {
  if (actual === nuevo) return actual;
  if (
    actual &&
    !opciones.some(([k, t]) => k === "equipo" && actual === t) &&
    !confirm("¿Reemplazás la descripción del equipo por «" + nuevo + "»?")
  )
    return actual;
  return nuevo;
}
const clave = "tubit.mostrador.favoritos.v1";
export function leerFavoritos() {
  try {
    const ids = JSON.parse(localStorage.getItem(clave));
    return Array.isArray(ids) ? opciones.map((o) => o[2]).filter((id) => ids.includes(id)) : [];
  } catch {
    return [];
  }
}
export function recordar(ids) {
  // Sólo identificadores de tarjetas, sin datos de la orden ni del cliente.
  try {
    localStorage.setItem(clave, JSON.stringify(ids));
    return true;
  } catch {
    return false;
  }
}
