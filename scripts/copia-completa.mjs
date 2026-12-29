// Herramienta local. Nunca ejecuta SQL ni envía datos. Formato en docs/respaldo-completo.md.
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, randomUUID } from "node:crypto";
import { link, lstat, mkdir, open, readdir, realpath, rmdir, unlink, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const firma = Buffer.from("TUBIT01\n");
const bloque = 1024 * 1024;
const maxIndice = 32 * bloque;
const maxArchivos = 150000;
const maxBytes = 2 ** 40;
const privado = "taller-privado", publicado = "taller-publicaciones";
const carpetas = [privado, publicado, privado + "/original", privado + "/mini", publicado + "/publico"];
const bases = ["base.dump", "base.sql"];
const objeto = /^(?:taller-privado\/(?:original|mini)|taller-publicaciones\/publico)\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const invalida = "Copia incompleta, alterada o clave incorrecta.";
function exigir(ok, mensaje = invalida) {
  if (!ok) throw Error(mensaje);
}

async function carpeta(ruta) {
  exigir((await lstat(ruta)).isDirectory(), "Se requiere una carpeta privada sin enlaces.");
  return realpath(ruta);
}
async function salida(ruta) {
  const nombre = basename(resolve(ruta));
  exigir(nombre && !/[<>:"|?*\\\x00-\x1f]|[. ]$/.test(nombre)
    && !/^(?:con|aux|nul|prn|com\d|lpt\d)(\.|$)/i.test(nombre), "Nombre de destino inválido.");
  const destino = join(await carpeta(dirname(resolve(ruta))), nombre);
  const proyecto = await realpath(new URL("../", import.meta.url));
  exigir(fueraDe(proyecto, destino) || !fueraDe(join(proyecto, "privado"), destino),
    "El destino debe estar fuera del proyecto o dentro de privado para las pruebas.");
  return destino;
}
function fueraDe(raiz, ruta) {
  const rel = relative(raiz, ruta);
  return isAbsolute(rel) || rel === ".." || rel.startsWith(".." + sep);
}
async function abrir(ruta) {
  const info = await lstat(ruta);
  exigir(info.isFile(), "Se requiere un archivo normal sin enlaces.");
  const fd = await open(ruta, "r");
  try {
    const actual = await fd.stat();
    exigir(actual.isFile() && actual.dev === info.dev && actual.ino === info.ino);
    return fd;
  } catch (e) {
    await fd.close();
    throw e;
  }
}
async function leer(fd, cantidad) {
  const bytes = Buffer.allocUnsafe(cantidad);
  for (let i = 0; i < cantidad;) {
    const { bytesRead } = await fd.read(bytes, i, cantidad - i);
    exigir(bytesRead > 0);
    i += bytesRead;
  }
  return bytes;
}
async function fin(fd) {
  exigir((await fd.read(Buffer.alloc(1))).bytesRead === 0);
}
export async function generarClave(clave) {
  const llave = randomBytes(32);
  try {
    await writeFile(await salida(clave), llave, { flag: "wx", mode: 0o600, flush: true });
  } finally {
    llave.fill(0);
  }
}

// Una subclave nueva por archivo. El contador de 96 bits empieza en cero
// para el índice y avanza una vez por bloque, también al cambiar de objeto.
async function codec(clave, cabecera) {
  const fd = await abrir(clave);
  let llave;
  try {
    exigir((await fd.stat()).size === 32, "La clave debe tener exactamente 32 bytes.");
    llave = await leer(fd, 32);
    const sal = cabecera.subarray(firma.length, firma.length + 32);
    const subclave = Buffer.from(hkdfSync("sha256", llave, sal, firma, 32));
    let secuencia = 0n;
    function iv() {
      const bytes = Buffer.alloc(12);
      bytes.writeBigUInt64BE(secuencia++, 4);
      return bytes;
    }
    return {
      sellar(datos) {
        const c = createCipheriv("aes-256-gcm", subclave, iv());
        c.setAAD(cabecera);
        return Buffer.concat([c.update(datos), c.final(), c.getAuthTag()]);
      },
      async abrir(archivo, largo) {
        const datos = await leer(archivo, largo + 16);
        const c = createDecipheriv("aes-256-gcm", subclave, iv(), { authTagLength: 16 });
        c.setAAD(cabecera);
        c.setAuthTag(datos.subarray(largo));
        try {
          return Buffer.concat([c.update(datos.subarray(0, largo)), c.final()]);
        } catch {
          throw Error(invalida);
        }
      },
      cerrar() { subclave.fill(0); },
    };
  } finally {
    llave?.fill(0);
    await fd.close();
  }
}

async function inventario(origen) {
  const rutas = [];
  const dirs = new Set();
  async function recorrer(carpetaActual) {
    for (const entrada of await readdir(join(origen, carpetaActual), { withFileTypes: true })) {
      const ruta = carpetaActual ? carpetaActual + "/" + entrada.name : entrada.name;
      if (entrada.isDirectory() && carpetas.includes(ruta)) {
        dirs.add(ruta);
        await recorrer(ruta);
      } else {
        exigir(entrada.isFile() && (bases.includes(ruta) || objeto.test(ruta)),
          "Ruta, enlace o archivo inesperado en la exportación.");
        exigir(rutas.length < maxArchivos, "Se superó el máximo de archivos.");
        rutas.push(ruta);
      }
    }
  }
  await recorrer("");
  exigir(dirs.has(privado) && dirs.has(publicado) && bases.filter(b => rutas.includes(b)).length === 1,
    "Se requieren un volcado PostgreSQL y los dos depósitos exportados.");
  return rutas.sort();
}
async function medir(origen, ruta, guardar) {
  const fd = await abrir(join(origen, ruta));
  try {
    const { size: bytes, nlink } = await fd.stat();
    exigir(nlink === 1, "La exportación debe contener archivos independientes.");
    exigir(bytes > 0 && bytes <= maxBytes, "Tamaño de archivo fuera del límite.");
    const hash = createHash("sha256");
    for (let i = 0; i < bytes; i += bloque) {
      const parte = await leer(fd, Math.min(bloque, bytes - i));
      if (!i && ruta === "base.dump") exigir(parte.subarray(0,5).equals(Buffer.from("PGDMP")),
        "El volcado no tiene cabecera de pg_dump personalizado.");
      hash.update(parte);
      if (guardar) await guardar(parte);
    }
    await fin(fd);
    return { ruta, bytes, sha256: hash.digest("hex") };
  } finally {
    await fd.close();
  }
}
function resumen({ fecha, entradas }) {
  exigir(typeof fecha === "string" && Number.isFinite(Date.parse(fecha)));
  exigir(Array.isArray(entradas) && entradas.length > 0 && entradas.length <= maxArchivos);
  let bytes = 0;
  const vistos = new Set();
  for (const [i, e] of entradas.entries()) {
    exigir(typeof e.ruta === "string" && (i === 0 ? bases.includes(e.ruta) : objeto.test(e.ruta)));
    exigir(!vistos.has(e.ruta) && /^[a-f0-9]{64}$/.test(e.sha256));
    vistos.add(e.ruta);
    exigir(Number.isSafeInteger(e.bytes) && e.bytes > 0);
    bytes += e.bytes;
    exigir(bytes <= maxBytes, "Se superó el tamaño máximo de la copia.");
  }
  return { fecha, archivos: entradas.length, bytes };
}

export async function crearCopia({ origen, archivo, clave }) {
  const raiz = await carpeta(origen);
  const final = await salida(archivo);
  exigir(fueraDe(raiz, final) && fueraDe(raiz, await realpath(clave)),
    "La copia y su clave deben estar fuera del origen.");
  const rutas = await inventario(raiz);
  const indice = { fecha: new Date().toISOString(), entradas: [] };
  for (const ruta of rutas) indice.entradas.push(await medir(raiz, ruta));
  resumen(indice);
  const datos = Buffer.from(JSON.stringify(indice));
  exigir(datos.length <= maxIndice, "Inventario demasiado grande.");
  const cabecera = Buffer.concat([firma, randomBytes(32), Buffer.alloc(4)]);
  cabecera.writeUInt32BE(datos.length, cabecera.length - 4);
  const cifrado = await codec(clave, cabecera);
  const temporal = join(dirname(final), randomUUID() + ".tubit.parcial");
  let creado = false;
  try {
    const fd = await open(temporal, "wx", 0o600);
    creado = true;
    try {
      await fd.writeFile(cabecera);
      const guardar = parte => fd.writeFile(cifrado.sellar(parte));
      await guardar(datos);
      for (const e of indice.entradas) {
        const actual = await medir(raiz, e.ruta, guardar);
        exigir(actual.sha256 === e.sha256, "Cambió la exportación mientras se copiaba.");
      }
      exigir(rutas.join("|") === (await inventario(raiz)).join("|"), "Cambió el inventario.");
      await fd.sync();
    } finally {
      await fd.close();
    }
    const resultado = await verificarCopia({ archivo: temporal, clave });
    // Publicación atómica sin sobrescritura. El destino local debe admitir enlaces físicos.
    await link(temporal, final);
    return resultado;
  } finally {
    cifrado.cerrar();
    if (creado) await unlink(temporal);
  }
}

async function recorrerCopia(archivo, clave, restaurar, esperada) {
  const fd = await abrir(archivo);
  let cifrado;
  try {
    const cabecera = await leer(fd, firma.length + 36);
    exigir(cabecera.subarray(0, firma.length).equals(firma));
    if (esperada) exigir(esperada.equals(cabecera));
    const largo = cabecera.readUInt32BE(cabecera.length - 4);
    exigir(largo > 0 && largo <= maxIndice);
    cifrado = await codec(clave, cabecera);
    const indice = JSON.parse((await cifrado.abrir(fd, largo)).toString("utf8"));
    const resultado = resumen(indice);
    for (const e of indice.entradas) {
      const destino = restaurar && await restaurar(e.ruta);
      try {
        const hash = createHash("sha256");
        for (let i = 0; i < e.bytes; i += bloque) {
          const parte = await cifrado.abrir(fd, Math.min(bloque, e.bytes - i));
          hash.update(parte);
          if (destino) await destino.writeFile(parte);
        }
        exigir(hash.digest("hex") === e.sha256);
        if (destino) await destino.sync();
      } finally {
        if (destino) await destino.close();
      }
    }
    await fin(fd);
    return { cabecera, resultado, entradas: indice.entradas };
  } finally {
    cifrado?.cerrar();
    await fd.close();
  }
}
export async function verificarCopia({ archivo, clave }) {
  return (await recorrerCopia(archivo, clave)).resultado;
}

// Releer el destino con todos los archivos cerrados. La verificación del
// cifrado por sí sola no comprueba lo que quedó guardado en el otro medio.
async function compararDestino(destino, { entradas, resultado }) {
  const raiz = await carpeta(destino);
  const rutas = await inventario(raiz);
  const error = "La recuperación no coincide con la copia verificada.";
  exigir(rutas.length === entradas.length, error);
  const esperadas = new Map(entradas.map(e => [e.ruta, e]));
  for (const ruta of rutas) {
    const esperada = esperadas.get(ruta);
    exigir(esperada, error);
    const actual = await medir(raiz, ruta);
    exigir(actual.bytes === esperada.bytes && actual.sha256 === esperada.sha256, error);
  }
  exigir(rutas.join("|") === (await inventario(raiz)).join("|"), error);
  return resultado;
}

export async function verificarRestauracion({ archivo, clave, destino }) {
  return compararDestino(destino, await recorrerCopia(archivo, clave));
}

export async function restaurarCopia({ archivo, destino, clave }) {
  // Primera pasada completa antes de crear archivos. En la segunda se vuelve
  // a autenticar cada bloque, rechazando que se cambie el archivo entre ambas.
  const { cabecera } = await recorrerCopia(archivo, clave);
  const raiz = await salida(destino);
  const directorios = [], archivos = [];
  async function crearDir(ruta) {
    await mkdir(ruta, { mode: 0o700 });
    directorios.push(ruta);
  }
  async function crearArchivo(ruta) {
    const rutaFinal = join(raiz, ruta);
    const fd = await open(rutaFinal, "wx", 0o600);
    archivos.push(rutaFinal);
    return fd;
  }
  try {
    try {
      await crearDir(raiz);
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      exigir(!(await readdir(await carpeta(raiz))).length, "El destino debe estar vacío.");
    }
    for (const dir of carpetas) await crearDir(join(raiz, dir));
    const copia = await recorrerCopia(archivo, clave, crearArchivo, cabecera);
    return await compararDestino(raiz, copia);
  } catch (e) {
    // Jamás borrar recursivamente un destino indicado por el usuario.
    for (const ruta of archivos.reverse()) await unlink(ruta);
    for (const ruta of directorios.reverse()) await rmdir(ruta);
    throw e;
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [, , accion, a, b, extra] = process.argv;
  const clave = process.env.TUBIT_CLAVE_ARCHIVO;
  try {
    exigir(a && !extra && (accion === "clave" || clave));
    let informe;
    if (accion === "clave" && !b) await generarClave(a);
    else if (accion === "crear" && b) informe = await crearCopia({ origen: a, archivo: b, clave });
    else if (accion === "verificar" && !b) informe = await verificarCopia({ archivo: a, clave });
    else if (accion === "restaurar" && b) informe = await restaurarCopia({ archivo: a, destino: b, clave });
    else if (accion === "verificar-restauracion" && b)
      informe = await verificarRestauracion({ archivo: a, destino: b, clave });
    else throw Error();
    console.log(JSON.stringify({ ok: true, ...informe }));
  } catch (e) {
    // Los errores de fs contienen rutas y a veces nombres privados.
    console.error(e.code === "EEXIST" ? "Ya existe un archivo en destino. No se reemplazó."
      : "No se completó la operación. Revisá argumentos, permisos, espacio, clave e integridad.");
    process.exitCode = 1;
  }
}
