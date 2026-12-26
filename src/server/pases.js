import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Dos invocaciones de Netlify pueden ejecutarse en máquinas distintas.
// El pase es opaco y sólo sirve dentro de la misma sesión ya verificada.
export function crearPases(sesion, ahora = Date.now) {
  if (!sesion) throw Error("Se necesita una sesión");
  const clave = createHash("sha256").update("TuBit/foto/v1\0").update(sesion).digest();
  return {
    emitir(orden, id) {
      const iv = randomBytes(12);
      const cifrado = createCipheriv("aes-256-gcm", clave, iv);
      const datos = JSON.stringify({ orden, id, hasta: ahora() + 300000 });
      return Buffer.concat([iv, cifrado.update(datos), cifrado.final(), cifrado.getAuthTag()])
        .toString("base64url");
    },
    leer(ticket) {
      if (typeof ticket !== "string" || ticket.length > 300) return;
      try {
        const datos = Buffer.from(ticket, "base64url");
        if (datos.length <= 28 || datos.toString("base64url") !== ticket) return;
        const descifrar = createDecipheriv("aes-256-gcm", clave, datos.subarray(0, 12));
        descifrar.setAuthTag(datos.subarray(-16));
        const contenido = Buffer.concat([descifrar.update(datos.subarray(12, -16)), descifrar.final()]);
        const pase = JSON.parse(contenido.toString());
        if (pase.hasta > ahora()) return pase;
      } catch {
        return undefined;
      }
    },
  };
}
