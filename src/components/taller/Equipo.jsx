import { useEffect, useState } from "react";
import { ArrowRight, UserPlus, UserRound, UserRoundCheck, UserRoundMinus } from "lucide-react";

export default function Equipo({ lista, ficticio, ocupado, gestionar, activa, verOrdenes }) {
  const [aviso, avisar] = useState("");
  const pendientes = new Map();
  for (const o of lista.ordenes.filter(activa)) {
    const id = o.tecnico ?? "sin";
    pendientes.set(id, (pendientes.get(id) ?? 0) + 1);
  }
  const cantidad = (id) => pendientes.get(id) ?? 0;

  function alta(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const datos = Object.fromEntries(new FormData(form));
    datos.nombre = datos.nombre.trim();
    if (datos.nombre.length < 2) {
      avisar("El nombre tiene que tener al menos dos caracteres.");
      form.elements.nombre.focus();
      return;
    }
    avisar("");
    gestionar("altaTecnico", datos, () => {
      form.reset();
      avisar(datos.nombre + " ya puede recibir órdenes.");
    });
  }

  function habilitar(t) {
    if (
      t.habilitado &&
      !confirm(
        "¿Pausás el acceso de " +
          t.nombre +
          "? Sus órdenes activas quedarán sin asignar. Se conserva el historial.",
      )
    )
      return;
    avisar("");
    gestionar("habilitarTecnico", { id: t.id, habilitado: !t.habilitado }, () => {
      avisar(
        t.habilitado
          ? "Pausaste el acceso de " + t.nombre + "."
          : t.nombre + " ya puede volver a entrar.",
      );
    });
  }
  return (
    <section className="equipoTaller">
      <div className="encabezado">
        <h1 tabIndex={-1}>Equipo</h1>
        <button onClick={() => verOrdenes("sin")}>
          Sin asignar ({cantidad("sin")}) <ArrowRight size={16} />
        </button>
      </div>
      <div className="organizacion">
        <form className="bloque altaTecnico" onSubmit={alta} autoComplete="off">
          <h2>Nuevo técnico</h2>
          <p>Cada técnico entra con su cuenta y ve sólo las órdenes que le asignás.</p>
          <label>
            Nombre del técnico
            <input name="nombre" required minLength={2} maxLength={60} placeholder="Nombre y apellido" />
          </label>
          {ficticio ? (
            <p>Usá un nombre ficticio. Para probar su cuenta, salí y elegila al entrar.</p>
          ) : (
            <>
              <label>
                ID de Supabase Auth
                <input
                  name="uid"
                  required
                  maxLength={36}
                  pattern="[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"
                  aria-describedby="ayudaUid"
                />
              </label>
              <p id="ayudaUid">
                Pegá el UUID de una cuenta existente con doble factor. No se envían invitaciones.
              </p>
            </>
          )}
          <button className="principal" disabled={ocupado}>
            <UserPlus size={18} />
            Agregar técnico
          </button>
        </form>
        <div className="turnos">
          <h2>Órdenes activas por técnico</h2>
          <div className="listado">
            {lista.tecnicos.map((t) => (
              <article className="miembro" key={t.id}>
                <div className="inicial" aria-hidden="true">
                  {Array.from(t.nombre)[0]?.toUpperCase()}
                </div>
                <div>
                  <h3>{t.nombre}</h3>
                  <span>
                    {t.administrador ? "Administrador" : t.habilitado ? "Técnico" : "Acceso pausado"}
                    {t.id === lista.yo && " · Vos"}
                  </span>
                </div>
                <button className="verCarga" onClick={() => verOrdenes(t.id)}>
                  {cantidad(t.id)} {cantidad(t.id) === 1 ? "activa" : "activas"} <ArrowRight size={15} />
                  <span className="oculto">Ver órdenes de {t.nombre}</span>
                </button>
                {!t.administrador && (
                  <button
                    className="habilitar"
                    disabled={ocupado}
                    onClick={() => habilitar(t)}
                    aria-label={(t.habilitado ? "Pausar " : "Reactivar ") + t.nombre}
                  >
                    {t.habilitado ? <UserRoundMinus size={16} /> : <UserRoundCheck size={16} />}
                    {t.habilitado ? "Pausar" : "Reactivar"}
                  </button>
                )}
              </article>
            ))}
          </div>
          <p role="status">{aviso}</p>
        </div>
      </div>
    </section>
  );
}

export function Asignacion({ orden, tecnicos, ocupado, gestionar }) {
  const [destino, elegir] = useState(orden.tecnico || "");
  const [aviso, avisar] = useState("");
  useEffect(() => elegir(orden.tecnico || ""), [orden.tecnico]);
  function asignar(e) {
    e.preventDefault();
    if (destino === (orden.tecnico || "")) return;
    gestionar(
      "asignar",
      { id: orden.id, tecnico: destino || null, anterior: orden.tecnico || null },
      () => {
        avisar(
          destino
            ? "Ahora a cargo de " + tecnicos.find((t) => t.id === destino).nombre + "."
            : "La orden quedó sin asignar.",
        );
      },
    );
  }
  return (
    <form className="asignacion" onSubmit={asignar}>
      <label>
        <span>
          <UserRound size={15} />
          Técnico a cargo
        </span>
        <select
          aria-label="Técnico a cargo"
          disabled={ocupado}
          value={destino}
          onChange={(e) => {
            elegir(e.target.value);
            avisar("");
          }}
        >
          <option value="">Sin asignar</option>
          {tecnicos
            .filter((t) => t.habilitado || t.id === orden.tecnico)
            .map((t) => (
              <option key={t.id} value={t.id} disabled={!t.habilitado}>
                {t.nombre}
                {!t.habilitado && " · Pausado"}
              </option>
            ))}
        </select>
      </label>
      <button
        disabled={ocupado || destino === (orden.tecnico || "")}
        className={destino !== (orden.tecnico || "") ? "principal" : undefined}
      >
        {orden.tecnico && !destino ? "Quitar asignación" : "Asignar"}
      </button>
      <span className="estadoAsignacion" role="status">
        {aviso}
      </span>
    </form>
  );
}
