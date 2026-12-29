import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generarClave, crearCopia } from "../scripts/copia-completa.mjs";
import { verificarRespaldos } from "../scripts/verificar-respaldos.mjs";

async function entorno(t) {
  const raiz = await mkdtemp(join(tmpdir(), "tubit-control-"));
  t.after(() => rm(raiz, { force:true, recursive:true }));
  const origen = join(raiz, "inventado"), clave = join(raiz, "clave.key"), carpeta = join(raiz,"copias");
  await mkdir(carpeta);
  await generarClave(clave);
  for (const dir of ["taller-privado","taller-publicaciones"])
    await mkdir(join(origen,dir), { recursive:true });
  await writeFile(join(origen,"base.sql"),"SELECT 'Ejemplo ficticio';");
  const crear = nombre => crearCopia({ origen, clave, archivo:join(carpeta,nombre) });
  return { clave, carpeta, crear, horas:24 };
}

test("Control de copias · decide por fecha autenticada, detecta vencimiento y reloj atrasado", async t => {
  const p = await entorno(t);
  await writeFile(join(p.carpeta, "nueva.tubit.parcial"), "incompleta");
  assert.equal((await verificarRespaldos(p)).estado, "sin_copias");
  const a = await p.crear("tubit-2099.tubit");
  await new Promise(resolve => setTimeout(resolve, 30)); // Separar dos marcas incluso con un reloj de baja resolución.
  const b = await p.crear("tubit-2001.tubit");
  const futuro = new Date("2099-01-01");
  await utimes(join(p.carpeta,"tubit-2099.tubit"), futuro, futuro);
  const ahora = Date.parse(b.fecha);
  const correcta = await verificarRespaldos({ ...p, ahora });
  assert.equal(correcta.ok, true);
  assert.equal(correcta.ultimaIntegra, b.fecha);
  assert.equal(correcta.alternativaIntegra, a.fecha);
  assert.equal(correcta.revisadas, 2);
  assert.equal((await verificarRespaldos({ ...p, ahora:ahora + 86400000 })).estado, "vencida");
  assert.equal((await verificarRespaldos({ ...p, ahora:ahora - 1 })).estado, "fecha_futura");
});

test("Control de copias · una válida anterior no disimula una copia dañada", async t => {
  const p = await entorno(t);
  const anterior = await p.crear("reserva.tubit");
  await p.crear("reciente.tubit");
  await writeFile(join(p.carpeta,"reciente.tubit"), "truncada");
  const r = await verificarRespaldos(p);
  assert.equal(r.ok, false);
  assert.equal(r.estado, "fallo_integridad");
  assert.equal(r.sinVerificar, 1);
  assert.equal(r.alternativaIntegra, anterior.fecha);
  assert.equal(r.vigente, true);
  const otra = join(p.carpeta,"otra.key");
  await generarClave(otra);
  const error = await verificarRespaldos({ ...p, clave:otra });
  assert.equal(error.ok, false);
  assert.equal(error.sinVerificar, 2);
  assert.equal(error.alternativaIntegra, null);
  assert.equal(error.vigente, false);
});

test("Control de copias · la CLI comunica fallas sin mostrar rutas ni contenido", async t => {
  const p = await entorno(t);
  const cli = horas => {
    const r = spawnSync(process.execPath, ["scripts/verificar-respaldos.mjs", p.carpeta, horas], {
      env:{ ...process.env, TUBIT_CLAVE_ARCHIVO:p.clave }, encoding:"utf8",
    });
    for (const dato of [p.clave, p.carpeta, "prueba.tubit", "Ejemplo ficticio"])
      assert.ok(!(r.stdout+r.stderr).includes(dato));
    return r.status;
  };
  assert.equal(cli("0"), 2);
  assert.equal(cli("24"), 1);
  await p.crear("prueba.tubit");
  assert.equal(cli("24"), 0);
  await writeFile(join(p.carpeta,"rota.tubit"),"invalida");
  assert.equal(cli("24"), 1);
});
