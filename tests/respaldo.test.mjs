import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { iniciar, llamada, ejecutar, tecnico } from "../src/server/local.mjs";

test("Respaldo de PC revocable, mínimo y sin escrituras al reconectar", async (t) => {
  const db = await iniciar();
  t.after(() => db.close());
  const clave = randomBytes(32).toString("hex");
  const huella = createHash("sha256").update(clave).digest("hex");
  const consultar = (secreto = clave, uid = null, metodo = "POST") =>
    ejecutar(db, async tx => {
      await tx.query("select set_config('request.method',$1,true)", [metodo]);
      const r = await tx.query("select public.respaldo_pendientes($1) as copia", [secreto]);
      const cabeceras = await tx.query("select current_setting('response.headers') as valor");
      assert.match(cabeceras.rows[0].valor, /no-store/);
      return r.rows[0].copia;
    }, uid);

  const denegar = p => assert.rejects(p, { code: "42501" });
  await denegar(consultar());
  await db.query("insert into respaldo_pc.dispositivo(titular,huella) values ($1,$2)", [tecnico,huella]);
  for (const uid of [null, crypto.randomUUID(), tecnico]) {
    await denegar(ejecutar(db, tx => tx.query("select * from respaldo_pc.dispositivo"), uid));
    await denegar(consultar("0".repeat(64), uid));
  }
  await denegar(consultar(huella));
  await denegar(consultar(null));
  await denegar(consultar(clave, null, "GET"));
  await denegar(consultar(clave, crypto.randomUUID()));
  await denegar(ejecutar(db, tx => tx.query("select * from taller_privado.ordenes"), null));

  const ingreso = {
    cliente: "Prueba ficticia", telefono: "00000000", equipo: "PC azul", falla: "No enciende",
    intento: crypto.randomUUID(), preservar: "EXCLUIR", accesorios: "EXCLUIR", costo: 120,
  };
  const primera = await llamada(db, "recibir", ingreso);
  await llamada(db, "agregar", {
    orden: primera.id, id: crypto.randomUUID(), huella: "a".repeat(64), tipo: "Ingreso",
  }, tecnico, "aal2", "trabajos");
  const antes = await consultar();
  assert.equal(antes.total, 1);
  assert.deepEqual(Object.keys(antes.ordenes[0]).sort(),
    ["cliente","contacto","equipo","estado","falla","folio","id","telefono"]);
  assert.equal(antes.ordenes[0].id, primera.id);

  // Otro cliente del mismo taller opera durante el corte de la PC.
  const movil = { ...ingreso, equipo: "Notebook móvil", intento: crypto.randomUUID() };
  const segunda = await llamada(db, "recibir", movil);
  assert.deepEqual(await llamada(db, "recibir", movil), segunda);
  await llamada(db, "estado", { ...primera, estado: "Listo", diagnostico: "EXCLUIR", contacto: "2027-01-03",
    revisionEstado: 0, intento: crypto.randomUUID() });
  const ficha = await llamada(db, "ficha", primera);
  const despues = await consultar();
  assert.equal(despues.total, 2);
  assert.equal(despues.ordenes[0].estado, "Listo");
  assert.equal(despues.ordenes[0].contacto, "2027-01-03");
  assert.equal(despues.ordenes[1].id, segunda.id);
  assert.ok(!JSON.stringify(despues).includes("EXCLUIR"));
  assert.deepEqual((await consultar()).ordenes, despues.ordenes);
  assert.deepEqual(await llamada(db, "ficha", primera), ficha);
  assert.equal((await llamada(db, "hoy")).ordenes.length, 2);
  await llamada(db, "estado", { ...primera, estado: "Entregado", revisionEstado: ficha.revisionEstado, intento: crypto.randomUUID() });
  assert.deepEqual((await consultar()).ordenes.map(o => o.id), [segunda.id]);
  await llamada(db, "estado", { ...segunda, estado: "Cancelado", motivo: "Prueba", revisionEstado: 0, intento: crypto.randomUUID() });
  const vacia = await consultar();
  assert.deepEqual(vacia.ordenes, []);
  assert.equal(vacia.total, 0);
  await db.exec("update taller_privado.tecnicos set habilitado=false");
  await denegar(consultar());
  await db.exec("update taller_privado.tecnicos set habilitado=true; delete from respaldo_pc.dispositivo");
  await denegar(consultar());

  if (process.platform === "win32") {
    // Servidor efímero en la propia PC. Sin conexiones salientes.
    const conFoto = structuredClone(despues);
    conFoto.ordenes[0].foto = "EXCLUIR".repeat(100000);
    const parcial = { ...despues, instante: despues.instante + 1, total: 3 };
    const duplicada = { ...parcial, ordenes: [...despues.ordenes, despues.ordenes[0]] };
    const cola = [antes, "corte", "redireccion", conFoto, antes, parcial, duplicada, vacia];
    const servidor = createServer(async (req, res) => {
      let cuerpo = "";
      for await (const trozo of req) cuerpo += trozo;
      assert.equal(req.method, "POST");
      assert.equal(req.url, "/rest/v1/rpc/respaldo_pendientes");
      assert.equal(req.headers.apikey, "sb_publishable_ficticia");
      assert.deepEqual(JSON.parse(cuerpo), { clave });
      const respuesta = cola.shift();
      if (respuesta === "corte") return res.destroy();
      if (respuesta === "redireccion") return res.writeHead(307, { Location: "/prohibido" }).end();
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(respuesta));
    });
    await new Promise(resolve => servidor.listen(0, "127.0.0.1", resolve));
    t.after(() => servidor.close());
    const prueba = spawn("powershell.exe", [
      "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "RemoteSigned", "-File", "tests/respaldo.ps1",
    ], { windowsHide: true, timeout: 30000 });
    let salida = "", errores = "";
    prueba.stdout.setEncoding("utf8").on("data", s => salida += s);
    prueba.stderr.setEncoding("utf8").on("data", s => errores += s);
    prueba.stdin.end(JSON.stringify({ puerto: servidor.address().port, clave }));
    const estado = await new Promise((resolve, reject) => {
      prueba.on("error", reject).on("close", resolve);
    });
    assert.equal(estado, 0, errores + salida);
    assert.equal(cola.length, 0);
    assert.match(salida, /Notebook móvil/);
    assert.match(salida, /2027-01-03/);
    assert.doesNotMatch(salida, /EXCLUIR/);
    assert.ok(!salida.includes(clave));
    t.diagnostic(salida.match(/Medida: .*/)[0]);
  }
});
