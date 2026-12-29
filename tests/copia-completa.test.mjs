import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFile, link, mkdir, mkdtemp, readFile, readdir, rm, symlink, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crearCopia, generarClave, restaurarCopia, verificarCopia, verificarRestauracion } from "../scripts/copia-completa.mjs";

const id = "00000000-0000-4000-8000-000000000123";
const sql = "CREATE TABLE prueba (valor text); INSERT INTO prueba VALUES ('Taller inventado');";
async function entorno(t) {
  const raiz = await mkdtemp(join(tmpdir(), "tubit-copia-"));
  t.after(() => rm(raiz, { force: true, recursive: true }));
  const origen = join(raiz, "exportacion");
  const destino = join(raiz, "recuperacion");
  const archivo = join(raiz, "prueba.tubit");
  const clave = join(raiz, "separada.key");
  for (const dir of ["taller-privado","taller-publicaciones"])
    await mkdir(join(origen, dir), { recursive:true });
  await writeFile(join(origen,"base.sql"), sql);
  await generarClave(clave);
  return { raiz, origen, destino, archivo, clave };
}

test("Copia · recupera un volcado de varios bloques y ambos depósitos en otra ubicación", async t => {
  const p = await entorno(t);
  await unlink(join(p.origen,"base.sql"));
  const fuentes = {
    "base.dump": Buffer.concat([Buffer.from("PGDMP"), Buffer.alloc(2 ** 21 + 97, 0x6b)]),
    ["taller-privado/original/" + id]: Buffer.alloc(2 ** 20, 0x27),
    ["taller-privado/mini/" + id]: Buffer.from("Miniatura ficticia"),
    ["taller-publicaciones/publico/" + id]: Buffer.from("Copia de muestra"),
  };
  for (const [ruta, bytes] of Object.entries(fuentes)) {
    if (ruta.includes("/")) await mkdir(join(p.origen, ruta.split("/").slice(0,-1).join("/")));
    await writeFile(join(p.origen, ruta), bytes);
  }
  const informe = await crearCopia(p);
  assert.equal(informe.archivos, 4);
  assert.equal(informe.bytes, Object.values(fuentes).reduce((n,x)=>n+x.length,0));
  const archivo = join(p.raiz, "otra-pc.tubit"), clave = join(p.raiz, "recuperada.key");
  await copyFile(p.archivo, archivo);
  await copyFile(p.clave, clave);
  const cifrada = await readFile(archivo);
  for (const dato of [id, "base.dump", "Miniatura ficticia", "Copia de muestra", await readFile(clave)])
    assert.ok(!cifrada.includes(dato));
  assert.deepEqual(await verificarCopia({ archivo, clave }), informe);
  assert.deepEqual(await restaurarCopia({ archivo, clave, destino:p.destino }), informe);
  assert.deepEqual(await verificarRestauracion({ archivo, clave, destino:p.destino }), informe);
  for (const [ruta, bytes] of Object.entries(fuentes))
    assert.ok((await readFile(join(p.destino, ruta))).equals(bytes));
});

test("Recuperación · detecta cambios de igual tamaño, faltantes y sobrantes sin modificar el destino", async t => {
  const p = await entorno(t);
  const ruta = join("taller-privado", "original", id);
  await mkdir(join(p.origen,"taller-privado","original"));
  await writeFile(join(p.origen,ruta),"foto A");
  await crearCopia(p);
  await restaurarCopia(p);
  const foto = join(p.destino,ruta);
  await writeFile(foto,"foto B");
  await assert.rejects(verificarRestauracion(p), /coincide/);
  assert.equal(await readFile(foto,"utf8"),"foto B");
  await unlink(foto);
  await assert.rejects(verificarRestauracion(p), /coincide/);
  await writeFile(foto,"foto A");
  const extra = join(p.destino,"taller-publicaciones","publico",id);
  await writeFile(extra,"extra");
  await assert.rejects(verificarRestauracion(p), /coincide/);
  await unlink(extra);
  await writeFile(join(p.destino,"base.sql"),sql.replace("inventado","cambiadoo"));
  await assert.rejects(verificarRestauracion(p), /coincide/);
  await writeFile(join(p.destino,"base.sql"),sql);
  await writeFile(p.archivo,"truncada");
  await assert.rejects(verificarRestauracion(p));
  assert.equal(await readFile(foto,"utf8"),"foto A");
});

test("Copia · rechaza cambios, truncamiento y datos añadidos antes de restaurar", async t => {
  const p = await entorno(t);
  await crearCopia(p);
  await mkdir(p.destino);
  const bytes = await readFile(p.archivo);
  const archivo = join(p.raiz, "rota.tubit");
  const alteradas = [bytes.subarray(0, -1), Buffer.concat([bytes,Buffer.from([0])])];
  for (const posicion of [0, 10, 41, 50, bytes.length - 18, bytes.length - 1]) {
    const copia = Buffer.from(bytes);
    copia[posicion] ^= 1;
    alteradas.push(copia);
  }
  for (const alterada of alteradas) {
    await writeFile(archivo, alterada);
    await assert.rejects(verificarCopia({ ...p, archivo }));
    await assert.rejects(restaurarCopia({ ...p, archivo }));
    assert.deepEqual(await readdir(p.destino),[]);
  }
  const otra = join(p.raiz,"otra.key");
  await generarClave(otra);
  await assert.rejects(restaurarCopia({ ...p, clave:otra }));
  assert.deepEqual(await readdir(p.destino),[]);
  await restaurarCopia(p);
  assert.equal(await readFile(join(p.destino,"base.sql"),"utf8"),sql);
});

test("Copia · conserva clave, archivo anterior y destino ocupado, incluso al reintentar", async t => {
  const p = await entorno(t);
  const clave = await readFile(p.clave);
  assert.equal(clave.length,32);
  await assert.rejects(generarClave(p.clave), { code:"EEXIST" });
  assert.ok((await readFile(p.clave)).equals(clave));
  await crearCopia(p);
  const bytes = await readFile(p.archivo);
  await assert.rejects(crearCopia(p), { code:"EEXIST" });
  assert.ok((await readFile(p.archivo)).equals(bytes));
  assert.equal((await readdir(p.raiz)).filter(n=>n.endsWith(".parcial")).length,0);
  const otra = join(p.raiz,"otra.tubit");
  await crearCopia({ ...p, archivo:otra });
  assert.ok(!(await readFile(otra)).equals(bytes));
  await mkdir(p.destino);
  const previo = join(p.destino,"base.sql");
  await writeFile(previo, "Conservar");
  await assert.rejects(restaurarCopia(p), /vacío/);
  assert.equal(await readFile(previo,"utf8"),"Conservar");
});

test("Copia · falla cerrada ante exportación incompleta, cabecera ajena, ruta privada o clave incorrecta", async t => {
  const p = await entorno(t);
  await assert.rejects(crearCopia({ ...p, archivo:join(p.origen,"adentro.tubit") }), /fuera/);
  await assert.rejects(crearCopia({ ...p, clave:join(p.origen,"base.sql") }), /fuera/);
  const extra = join(p.origen,".env");
  await writeFile(extra,"inventado");
  await assert.rejects(crearCopia(p), /inesperado/);
  await unlink(extra);
  await writeFile(join(p.origen,"base.dump"), "Formato desconocido");
  await assert.rejects(crearCopia(p), /volcado/);
  await unlink(join(p.origen,"base.sql"));
  await assert.rejects(crearCopia(p), /cabecera/);
  await writeFile(join(p.origen,"base.dump"), "PGDMP de ejemplo");
  await writeFile(p.clave,"corta");
  await assert.rejects(crearCopia(p), /32 bytes/);
  await rm(join(p.origen,"taller-publicaciones"), { recursive:true });
  await assert.rejects(crearCopia(p), /depósitos/);
  assert.ok(!(await readdir(p.raiz)).some(x=>x.includes(".tubit")));
});

test("Copia · deniega enlaces de directorio tanto en la exportación como en la recuperación", async t => {
  const p = await entorno(t);
  const ajena = join(p.raiz, "ajena");
  await mkdir(ajena);
  await symlink(ajena, join(p.origen,"taller-privado","mini"), "junction");
  await assert.rejects(crearCopia(p), /inesperado/);
  await unlink(join(p.origen,"taller-privado","mini"));
  await crearCopia(p);
  await symlink(ajena,p.destino,"junction");
  await assert.rejects(restaurarCopia(p));
  assert.deepEqual(await readdir(ajena),[]);
});

test("Copia · excluye enlaces físicos en el origen y rutas públicas de salida", async t => {
  const p = await entorno(t);
  const original = join(p.origen,"taller-privado","original");
  await mkdir(original);
  await link(p.clave,join(original,id));
  await assert.rejects(crearCopia(p),/independientes/);
  await unlink(join(original,id));
  await crearCopia(p);
  await assert.rejects(restaurarCopia({ ...p, destino:join("public","prueba-respaldo") }),/fuera del proyecto/);
});

test("Copia · CLI automatizable, sin rutas ni datos de la exportación en la salida", async t => {
  const p = await entorno(t);
  const clave = join(p.raiz,"cli.key");
  const cli = (...args) => {
    const r = spawnSync(process.execPath, ["scripts/copia-completa.mjs", ...args], {
      encoding:"utf8", env:{...process.env, TUBIT_CLAVE_ARCHIVO:clave},
    });
    for (const dato of [p.raiz, "Taller inventado", "cli.key","prueba.tubit"])
      assert.ok(!(r.stdout+r.stderr).includes(dato));
    return r;
  };
  assert.equal(cli("clave",clave).status,0);
  assert.equal(cli("crear",p.origen,p.archivo).status,0);
  const validacion = cli("verificar",p.archivo);
  assert.equal(validacion.status,0);
  assert.equal(JSON.parse(validacion.stdout).archivos,1);
  assert.equal(cli("restaurar",p.archivo,p.destino).status,0);
  assert.equal(cli("verificar-restauracion",p.archivo,p.destino).status,0);
  await writeFile(join(p.destino,"base.sql"),"otro");
  assert.equal(cli("verificar-restauracion",p.archivo,p.destino).status,1);
  assert.equal(cli("restaurar",p.archivo,p.destino).status,1);
});
