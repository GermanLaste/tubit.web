import { whatsapp } from "./contacto.js";
// Misma identidad en producción, copias estáticas y previsualizaciones.
// Sólo el ensayo de compilación usa un dominio reservado.
export const origenPublico = import.meta.env.SITE?.replace(/\/$/, "") === "https://tubit.invalid"
  ? "https://tubit.invalid"
  : "https://tubit-tecnico.netlify.app";
export const instagram = "https://www.instagram.com/tubit.pc/";
export const maps = "https://maps.app.goo.gl/Hfdt5XZSoCBZ7BLh6";
export const chat = whatsapp + "?text=" + encodeURIComponent("Hola, TuBit. Quiero hacer una consulta sobre mi PC de escritorio.");
export const direccion = "Soldado de Malvinas 561";
export const servicios = [
  {
    icon: "repair",
    title: "Reparación",
    ruta: "/reparacion-de-pc/",
    desc: "Mi PC tiene una falla.",
    pista: "¿No enciende, se apaga o no da imagen? Contame qué pasó y desde cuándo.",
    msg: "Hola, TuBit. Quiero consultar por una falla en mi PC de escritorio.",
  },
  {
    icon: "fan",
    title: "Mantenimiento",
    ruta: "/mantenimiento-de-pc/",
    desc: "Quiero ponerla a punto.",
    pista: "¿Está lenta, hace ruido o se calienta? Contame cuándo lo notás y para qué usás la PC.",
    msg: "Hola, TuBit. Quiero pedir presupuesto para el mantenimiento de mi PC de escritorio.",
  },
  {
    icon: "chip",
    title: "Armado a medida",
    ruta: "/armado-de-pc/",
    desc: "Quiero armar una PC.",
    pista: "¿La vas a usar para trabajar, estudiar o jugar? Contame tu presupuesto y qué piezas ya tenés.",
    msg: "Hola, TuBit. Quiero armar una PC a medida. ¿Me ayudás a elegir los componentes?",
  },
];
export const negocio = {
  "@id": origenPublico + "/#taller",
  "@type": "LocalBusiness",
  name: "TuBit Técnico",
  url: origenPublico + "/",
  telephone: "+" + whatsapp.split("/").at(-1),
  image: origenPublico + "/brand/compartir.png",
  logo: origenPublico + "/brand/marca.svg",
  address: {
    "@type": "PostalAddress", streetAddress: direccion, addressLocality: "Villa Adelina",
    addressRegion: "Buenos Aires", postalCode: "B1607DKG", addressCountry: "AR",
  },
  geo: { "@type": "GeoCoordinates", latitude: -34.5121655, longitude: -58.5381787 },
  areaServed: ["Villa Adelina", "Zona Norte"],
  sameAs: [instagram],
  hasMap: maps,
};
