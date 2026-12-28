import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { preparar, derivar, limite } from "../src/server/imagenes.js";

const recorte = [0, 0, 50, 100];
const origen = () => sharp({
  create: { width: 80, height: 60, channels: 3, background: "#06282b" },
});

for (const formato of ["jpeg", "png", "webp"]) {
  test("Fotos · admite " + formato + " como Buffer y vista Uint8Array", async () => {
    const bytes = await origen().toFormat(formato).toBuffer();
    const vista = new Uint8Array(bytes.length + 4).subarray(4);
    vista.set(bytes);
    const foto = await preparar(bytes);
    assert.deepEqual(await preparar(vista), foto);
    assert.equal((await sharp(foto.mini).metadata()).format, "jpeg");
    const salida = await sharp(await derivar(vista, recorte)).metadata();
    assert.deepEqual([salida.format, salida.width, salida.height], ["jpeg", 40, 60]);
  });

  test("Fotos · rechaza " + formato + " truncado aunque conserve la firma", async () => {
    const bytes = await origen().toFormat(formato).toBuffer();
    const fragmento = bytes.subarray(0, 16);
    await assert.rejects(preparar(fragmento));
    await assert.rejects(derivar(fragmento, recorte));
  });
}

test("Fotos · rechaza cabeceras ajenas antes de decodificar", async () => {
  for (const bytes of [
    Buffer.from("<svg></svg>"),
    Buffer.from("GIF89a"),
    Buffer.from("RIFF....WAVE"),
    Buffer.from("RIFF....WEBPxx"),
    Buffer.from("000000186674797061766966", "hex"),
    Buffer.from("89504e47", "hex"),
    Buffer.from("ffd8", "hex"),
  ]) {
    await assert.rejects(preparar(bytes), /Cabecera/);
    await assert.rejects(derivar(bytes, recorte), /Cabecera/);
  }
});

test("Fotos · conserva el límite previo al procesamiento", async () => {
  const grande = new Uint8Array(limite + 1);
  grande.set(await origen().jpeg().toBuffer());
  for (const bytes of [grande, new Uint8Array()]) {
    await assert.rejects(preparar(bytes), /Tamaño/);
    await assert.rejects(derivar(bytes, recorte), /Tamaño/);
  }
});
