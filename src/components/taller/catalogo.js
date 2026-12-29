import { coincideNumero, normalizar } from "./util.js";

// Categoría, nombre, ID de tarjeta, sinónimos, equipos compatibles y rubro de servicio.
// Los atajos más usados quedan arriba en Todo. Los IDs no cambian al reordenar.
export const opciones = [
  ["equipo", "PC de escritorio", "pc", "computadora torre gabinete", "pc"],
  ["equipo", "Notebook", "notebook", "notebooks laptop portátil netbook compu", "notebook"],
  ["equipo", "Celular Android", "android", "celu smartphone teléfono móvil samsung galaxy motorola moto xiaomi redmi", "celular"],
  ["equipo", "iPhone", "iphone", "celular teléfono smartphone móvil apple ios", "celular"],
  ["servicio", "Diagnóstico", "diagnostico", "revisión presupuesto chequeo test falla detectar diagnosticar", "todos", "Revisión"],
  ["servicio", "Limpieza interna", "limpieza", "mantenimiento limpiar polvo profunda cooler ventiladores", "todos", "Mantenimiento"],
  ["servicio", "Cambio de disco", "cambiarDisco", "cambios de discos cambiar reemplazo rígido hdd ssd sata m2 nvme upgrade", "computadora", "Discos y RAM"],
  ["servicio", "Agregar RAM", "ram", "ampliación ampliar memoria aumentar más ram ddr3 ddr4 ddr5 sodimm instalar upgrade", "computadora", "Discos y RAM"],
  ["servicio", "Instalación de SSD", "ssd", "instalar agregar colocar disco discos sata sólido m2 m.2 nvme upgrade", "computadora", "Discos y RAM"],
  ["servicio", "Cambio de pasta térmica", "pasta", "mantenimiento limpieza repaste temperatura procesador cpu gpu", "computadora", "Mantenimiento"],
  ["servicio", "Cambio de batería", "bateria", "notebook cambiar reemplazar batería autonomía", "portatil", "Energía y carga"],
  ["servicio", "Cambio de módulo", "moduloCel", "pantalla táctil touch display completo lcd oled amoled", "movil", "Pantalla y carcasa"],
  ["falla", "No enciende", "power", "no prende no arranca sin energía"],
  ["falla", "Sin imagen", "monitor", "no da video pantalla negra sin señal"],
  ["falla", "No carga la batería", "nocarga", "notebook cargador pin carga ficha corriente", "portatil"],
  ["falla", "Está lenta", "lento", "lentitud tarda rendimiento"],
  ["accesorios", "Cargador", "cargador", "notebook adaptador corriente fuente alimentación", "portatil"],
  ["accesorios", "Cable de alimentación", "cable", "corriente power 220 energía", "computadora"],
  ["equipo", "PC gamer", "gamer", "gaming rgb juegos", "pc"],
  ["equipo", "Notebook gamer", "notegamer", "notebooks laptop portátil gaming juegos", "notebook"],
  ["equipo", "Tablet Android", "tablet", "tableta samsung galaxy tab lenovo", "tablet"],
  ["equipo", "iPad", "ipad", "tableta tablet apple ipados", "tablet"],
  ["falla", "Se recalienta", "fan", "alta temperatura calienta calor"],
  ["servicio", "Instalación de Windows", "windows", "instalar reinstalar formatear formateo sistema operativo win10 win11", "computadora", "Software"],
  ["servicio", "Clonado de disco", "clonar", "clonar pasar migrar sistema discos ssd hdd copia windows", "computadora", "Discos y RAM"],
  ["servicio", "Respaldo de archivos", "backup", "backup copia de seguridad datos fotos documentos guardar", "todos", "Datos"],
  ["servicio", "Reparación de Windows", "repararSO", "reparar sistema inicio arranque recuperar booteo", "computadora", "Software"],
  ["servicio", "Instalación de programas", "apps", "instalar software aplicaciones configurar", "todos", "Software"],
  ["servicio", "Instalación de drivers", "drivers", "instalar actualización controladores", "computadora", "Software"],
  ["servicio", "Eliminar virus", "virus", "limpieza malware spyware antivirus seguridad desinfección", "todos", "Software"],
  ["servicio", "Optimización del sistema", "optimizar", "optimizar acelerar rendimiento lenta mantenimiento software", "todos", "Mantenimiento"],
  ["servicio", "Recuperación de datos", "recuperar", "recuperar archivos borrados fotos disco", "todos", "Datos"],
  ["servicio", "Migración de archivos", "migrar", "transferir pasar datos equipo nuevo copia", "todos", "Datos"],
  ["servicio", "Cambio de pantalla", "display", "notebook cambiar display panel lcd led reemplazo", "portatil", "Pantalla y carcasa"],
  ["servicio", "Cambio de teclado", "cambiarTeclado", "notebook cambiar teclado teclas reemplazo", "computadora", "Componentes"],
  ["servicio", "Reparación de bisagras", "bisagras", "notebook reparar bisagra tapa carcasa anclaje", "notebook", "Pantalla y carcasa"],
  ["servicio", "Reparación de pin de carga", "pin", "notebook cambio ficha conector jack cargador usb c", "portatil", "Energía y carga"],
  ["servicio", "Cambio de ventilador", "cooler", "cambiar cooler fan refrigeración notebook ruido", "computadora", "Componentes"],
  ["servicio", "Limpieza por líquido", "derrame", "notebook derrame humedad mojada agua mate sulfato", "todos", "Mantenimiento"],
  ["servicio", "Cambio de flex de pantalla", "flex", "notebook display imagen parpadeo", "notebook", "Pantalla y carcasa"],
  ["servicio", "Armado de PC", "armado", "armar montaje componentes gamer nueva", "pc", "Componentes"],
  ["servicio", "Cambio de fuente", "psu", "cambiar alimentación psu potencia reemplazo", "pc", "Energía y carga"],
  ["servicio", "Cambio de placa de video", "gpu", "cambiar instalar gpu gráfica tarjeta upgrade", "pc", "Componentes"],
  ["servicio", "Cambio de procesador", "cpu", "cambiar cpu micro upgrade", "pc", "Componentes"],
  ["servicio", "Cambio de motherboard", "mother", "cambiar placa madre base mainboard mother", "pc", "Componentes"],
  ["servicio", "Cambio de gabinete", "gabinete", "traslado componentes torre airflow", "pc", "Componentes"],
  ["servicio", "Instalar segundo disco", "segundo", "agregar ampliar espacio almacenamiento hdd ssd m2 nvme", "computadora", "Discos y RAM"],
  ["servicio", "Cambio de RAM", "cambiarRam", "cambiar memoria módulo reemplazo ddr3 ddr4 ddr5", "computadora", "Discos y RAM"],
  ["servicio", "Prueba de memoria", "testRam", "testear test ram memtest diagnóstico", "computadora", "Revisión"],
  ["servicio", "Revisión de disco", "testDisco", "salud diagnóstico smart ssd hdd test sectores", "computadora", "Revisión"],
  ["servicio", "Prueba de temperatura", "temperatura", "estrés rendimiento test cpu gpu calor", "computadora", "Revisión"],
  ["servicio", "Configuración de Wi-Fi", "configRed", "wifi internet red conexión instalar adaptador", "todos", "Software"],
  ["equipo", "PC compacta", "compacta", "gabinete chico sff", "pc"],
  ["equipo", "Mini PC", "mini", "nuc", "pc"],
  ["equipo", "PC de oficina", "oficina", "trabajo escritorio", "pc"],
  ["equipo", "Estación de trabajo", "workstation", "workstation edición diseño", "pc"],
  ["equipo", "Torre grande", "torre", "gabinete full tower", "pc"],
  ["equipo", "Componentes para armado", "partes", "pc desarmada piezas armar", "pc"],
  ["equipo", "MacBook", "macbook", "notebook notebooks portátil laptop apple air pro mac", "notebook"],
  ["equipo", "All in One", "aio", "monitor integrado todo en uno aio pc", "pc"],
  ["falla", "Se reinicia", "reinicio", "reinicio bucle sola"],
  ["falla", "Se apaga sola", "apagado", "apaga apagón"],
  ["falla", "No inicia el sistema", "inicio", "arranque windows no carga no bootea", "computadora"],
  ["falla", "Se congela", "congelada", "se cuelga trabada tilda bloquea"],
  ["falla", "Hace ruido", "ruido", "ventilador cooler ruidos zumbido", "computadora"],
  ["falla", "Pantalla azul", "azul", "bsod error windows", "computadora"],
  ["falla", "Sin internet", "red", "wifi wi-fi conexión red ethernet"],
  ["falla", "Sin sonido", "sonido", "no se escucha audio parlantes"],
  ["falla", "No detecta el disco", "disco", "ssd rígido hdd almacenamiento", "computadora"],
  ["falla", "Fallan los USB", "usb", "puertos periféricos", "computadora"],
  ["falla", "Imagen con rayas", "rayas", "video pantalla parpadea líneas"],
  ["falla", "Falla intermitente", "intermitente", "a veces ocasional aleatoria"],
  ["falla", "La batería dura poco", "autonomia", "notebook batería agotada descarga rápida autonomía", "portatil"],
  ["falla", "Pantalla rota", "rota", "notebook display quebrado rajada vidrio panel", "portatil"],
  ["falla", "Bisagra dañada", "bisagra", "notebook tapa floja bisagras rotas carcasa", "notebook"],
  ["falla", "Fallan las teclas", "teclas", "notebook teclado no funciona no escribe", "computadora"],
  ["falla", "No anda el touchpad", "touch", "notebook trackpad mouse táctil panel", "notebook"],
  ["falla", "Se mojó", "liquido", "notebook líquido derrame agua mate café humedad"],
  ["falla", "Sin espacio en disco", "espacio", "lleno almacenamiento memoria insuficiente"],
  ["accesorios", "Teclado", "teclado", "keyboard"],
  ["accesorios", "Mouse", "mouse", "ratón"],
  ["accesorios", "Cable HDMI", "hdmi", "video", "computadora"],
  ["accesorios", "Monitor", "pantalla", "display pantalla", "computadora"],
  ["accesorios", "Fuente externa", "fuente", "adaptador cargador transformador", "computadora"],
  ["accesorios", "Pendrive", "pendrive", "memoria usb pen drive"],
  ["accesorios", "Disco externo", "externo", "ssd hdd rígido usb", "computadora"],
  ["accesorios", "Cable de red", "ethernet", "lan ethernet rj45 internet", "computadora"],
  ["accesorios", "Adaptador Wi-Fi", "wifi", "antena wifi inalámbrico usb", "computadora"],
  ["accesorios", "Auriculares", "auriculares", "cascos headset audio"],
  ["accesorios", "Sin accesorios", "ninguno", "ninguno solo gabinete"],
  ["accesorios", "Cargador USB-C", "tipoC", "notebook type c usb c fuente", "portatil"],
  ["accesorios", "Funda o bolso", "funda", "notebook mochila estuche maletín", "portatil"],
  ["accesorios", "Batería extra", "extra", "notebook repuesto adicional", "portatil"],
  ["accesorios", "Disco para instalar", "repuestoDisco", "trae ssd m2 nvme hdd sata rígido nuevo", "computadora"],
  ["accesorios", "Memoria RAM", "modulo", "trae módulo ram ddr4 ddr5 sodimm", "computadora"],
  ["accesorios", "Placa de video", "placa", "gráfica gpu tarjeta video", "pc"],
  ["accesorios", "Caja original", "caja", "embalaje packaging"],
  ["servicio", "Cambio de táctil", "tactil", "touch vidrio digitalizador pantalla", "movil", "Pantalla y carcasa"],
  ["servicio", "Cambio de tapa trasera", "tapa", "vidrio posterior carcasa rota trasero", "movil", "Pantalla y carcasa"],
  ["servicio", "Cambio de vidrio de cámara", "lente", "lente protector trasero roto", "movil", "Pantalla y carcasa"],
  ["servicio", "Colocar vidrio templado", "templado", "hidrogel protector pantalla film", "movil", "Pantalla y carcasa"],
  ["servicio", "Limpieza de puerto de carga", "puerto", "limpiar conector pin ficha usb c lightning", "movil", "Mantenimiento"],
  ["servicio", "Cambio de placa de carga", "subplaca", "subplaca flex conector usb c lightning pin", "movil", "Energía y carga"],
  ["servicio", "Cambio de botón de encendido", "boton", "power flex lateral prende bloqueo", "movil", "Pantalla y carcasa"],
  ["servicio", "Cambio de botones de volumen", "volumen", "teclas laterales flex", "movil", "Pantalla y carcasa"],
  ["servicio", "Cambio de parlante", "parlante", "altavoz timbre audio sonido speaker", "movil", "Audio y cámara"],
  ["servicio", "Cambio de auricular interno", "interno", "llamadas oído altavoz escuchar", "movil", "Audio y cámara"],
  ["servicio", "Cambio de micrófono", "micro", "audio llamadas mic grabación", "portatil", "Audio y cámara"],
  ["servicio", "Cambio de cámara frontal", "frontal", "selfie delantera videollamada", "movil", "Audio y cámara"],
  ["servicio", "Cambio de cámara trasera", "trasera", "fotos enfoque principal posterior", "movil", "Audio y cámara"],
  ["servicio", "Cambio de vibrador", "vibrador", "vibración háptico motor", "movil", "Componentes"],
  ["servicio", "Revisión de señal", "senal", "antena datos móviles llamadas red sim 4g 5g", "movil", "Revisión"],
  ["servicio", "Transferir contactos", "contactos", "migrar datos pasar agenda teléfono nuevo", "movil", "Datos"],
  ["servicio", "Migración de WhatsApp", "whatsapp", "pasar chats conversaciones backup fotos wpp", "movil", "Datos"],
  ["servicio", "Configurar equipo nuevo", "nuevo", "puesta en marcha inicial cuenta apps aplicaciones", "todos", "Software"],
  ["servicio", "Actualizar el sistema", "update", "actualización android ios ipados windows software", "todos", "Software"],
  ["servicio", "Restablecer de fábrica", "reset", "formatear formateo restaurar resetear sistema", "todos", "Software"],
  ["servicio", "Limpieza de parlantes", "rejillaAudio", "audio altavoz suciedad auricular micrófono", "movil", "Mantenimiento"],
  ["servicio", "Revisión de placa", "placaBase", "placa lógica mother electrónica circuito corto", "todos", "Revisión"],
  ["servicio", "Cambio de conector de audio", "jack", "jack ficha auricular miniplug", "todos", "Audio y cámara"],
  ["falla", "No responde el táctil", "sinTouch", "touch pantalla fantasma digitalizador", "movil"],
  ["falla", "Se queda en el logo", "logoFijo", "bootloop arranque manzana no inicia sistema", "movil"],
  ["falla", "No reconoce la SIM", "sim", "chip tarjeta sim red sin servicio", "movil"],
  ["falla", "Sin señal de red", "sinRed", "datos móviles antena sin servicio llamadas", "movil"],
  ["falla", "No se escucha al llamar", "llamada", "auricular audio llamada parlante", "movil"],
  ["falla", "No me escuchan", "sinMic", "micrófono audio grabación llamadas", "portatil"],
  ["falla", "Falla la cámara", "sinCam", "fotos video selfie enfoque borroso", "portatil"],
  ["falla", "Batería hinchada", "hinchada", "inflada tapa levantada batería", "portatil"],
  ["falla", "Carga intermitente", "interCarga", "ficha floja conector falso contacto pin", "portatil"],
  ["falla", "Falla el Bluetooth", "bluetooth", "bt auriculares conexión"],
  ["falla", "No funciona el botón", "sinBoton", "botones power encendido volumen lateral", "movil"],
  ["falla", "No vibra", "sinVibrar", "vibración motor háptico", "movil"],
  ["accesorios", "Cable USB-C", "usbC", "carga datos tipo c type c"],
  ["accesorios", "Cable Lightning", "lightning", "iphone ipad apple datos carga", "movil"],
  ["accesorios", "Cable micro USB", "microUsb", "cargador datos carga", "movil"],
  ["accesorios", "Funda de celular", "protector", "carcasa silicona case", "celular"],
  ["accesorios", "Bandeja SIM", "bandeja", "chip porta sim", "movil"],
  ["accesorios", "Tarjeta SIM", "chipSim", "chip nano sim", "movil"],
  ["accesorios", "Tarjeta microSD", "microsd", "memoria sd almacenamiento"],
  ["accesorios", "Lápiz táctil", "lapiz", "stylus apple pencil s pen", "tablet"],
  ["accesorios", "Protector de pantalla", "film", "vidrio templado hidrogel", "movil"],
  ["accesorios", "Adaptador OTG", "otg", "usb c datos periféricos", "movil"],
];

export const textoOpcion = ([, texto, id]) => (id === "ninguno" ? "Ninguno" : texto);
const partes = (s) => (s || "").split(", ").filter(Boolean);
// Fallas y servicios son motivos declarados al recibir, nunca diagnósticos del taller.
export const campoOpcion = ([categoria]) => categoria === "servicio" ? "falla" : categoria;
export function elegido(d, opcion) {
  const valor = d[campoOpcion(opcion)],
    texto = textoOpcion(opcion);
  return opcion[0] === "equipo" ? valor === texto || valor?.startsWith(texto + " · ") === true : partes(valor).includes(texto);
}
export const familias = { pc: "PC", notebook: "Notebook", celular: "Celular", tablet: "Tablet" };
const compatibles = {
  computadora: ["pc", "notebook"],
  movil: ["celular", "tablet"],
  portatil: ["notebook", "celular", "tablet"],
  todos: Object.keys(familias),
};
const nombres = {
  pc: "pc escritorio", notebook: "notebook notebooks laptop portatil macbook",
  celular: "celular celulares celu smartphone telefono iphone samsung motorola xiaomi",
  tablet: "tablet tablets tableta ipad",
};
const familiaPorNombre = new Map();
for (const [familia, alias] of Object.entries(nombres)) {
  for (const nombre of alias.split(" ")) familiaPorNombre.set(nombre, familia);
}
// Preparar sólo los datos fijos del catálogo una vez, sin guardar las consultas.
const indice = opciones.map((opcion) => {
  const [, texto, , alias, grupo = "todos"] = opcion;
  const terminos = texto + " " + alias;
  return {
    opcion,
    para: compatibles[grupo] ?? [grupo],
    texto: normalizar(terminos),
    palabras: terminos.toLowerCase().split(/\s+/),
  };
});
export const equipos = opciones.filter(([categoria]) => categoria === "equipo");

// Sólo se filtra por modelo si se eligió una tarjeta concreta. Una familia
// manual sigue mostrando todos sus equipos antes de armar la orden.
const excluir = {
  android: ["lightning"],
  tablet: ["lightning"],
  iphone: ["microUsb", "microsd", "otg"],
  ipad: ["microUsb", "microsd", "otg", "vibrador", "sinVibrar", "interno", "llamada"],
  mini: ["armado", "gabinete", "gpu", "placa"],
  aio: ["armado", "gabinete", "gpu", "placa"],
  macbook: ["windows", "repararSO", "azul"],
};
function compatible({ opcion, para }, familia, equipo) {
  if (!equipo) return !familia || para.includes(familia);
  const [categoria, , id] = opcion;
  if (categoria === "equipo") return false;
  const modelo = equipo[2];
  if (modelo === "aio" && ["display", "rota", "sinCam", "sinMic", "micro"].includes(id)) return true;
  return para.includes(equipo[4]) && !excluir[modelo]?.includes(id);
}

export function rubrosPara(familia, equipo) {
  const rubros = new Set();
  for (const entrada of indice) {
    const rubro = entrada.opcion[5];
    if (rubro && compatible(entrada, familia, equipo)) rubros.add(rubro);
  }
  return [...rubros];
}
export function buscarOpciones(categoria, q, favoritos, familia = "", rubro = "", equipo) {
  const consulta = normalizar(q);
  const palabras = consulta ? consulta.split(/\s+/) : [];
  const filtro = palabras.length > 1 && palabras.find((p) => familiaPorNombre.has(p));
  const tipoEquipo = familiaPorNombre.get(filtro);
  return indice.filter(entrada => {
    const { opcion, para, texto, palabras: exactas } = entrada;
    const [campo, , id, , , tipo] = opcion;
    if (categoria === "favoritos" ? !favoritos.includes(id) : categoria !== "todo" && categoria !== campo)
      return false;
    if (!compatible(entrada, familia, equipo)) return false;
    if (rubro && tipo !== rubro) return false;
    return palabras.every((p) => {
      if (p === filtro && campo !== "equipo") return para.includes(tipoEquipo);
      if (["ram", "no", "sin", "pc"].includes(p)) return exactas.includes(p);
      return texto.includes(p) || coincideNumero(texto, p);
    });
  }).map(({ opcion }) => opcion);
}
export function alternar(valor, opcion) {
  if (opcion === "Ninguno") return valor === opcion ? "" : opcion;
  const actuales = partes(valor).filter((x) => x !== "Ninguno");
  return (actuales.includes(opcion) ? actuales.filter((x) => x !== opcion) : [...actuales, opcion]).join(
    ", ",
  );
}
export function alternarMotivo(actual, opcion) {
  const texto = textoOpcion(opcion);
  if (opcion[0] !== "servicio") return alternar(actual, texto);
  // Agregar un trabajo deja de ser una visita de sólo diagnóstico.
  const motivos = partes(actual);
  if (motivos.includes("Solo diagnóstico")) {
    const nuevos = motivos.map((m) => m === "Solo diagnóstico" ? "Diagnóstico" : m);
    if (texto === "Diagnóstico") return nuevos.join(", ");
    actual = nuevos.join(", ");
  }
  return alternar(actual, texto);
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
