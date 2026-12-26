(async () => {
  const el = (id) => document.getElementById(id);
  const cuenta = el("cuenta"), confirmar = el("confirmar"), aviso = el("aviso");
  const {url, key, uid} = await (await fetch("/config.json")).json();
  const {auth} = window.supabase.createClient(url, key, {
    auth: {persistSession:false, autoRefreshToken:false, detectSessionInUrl:false},
  });
  let factorId;
  async function terminar(mensaje) {
    cuenta.hidden = confirmar.hidden = true;
    el("qr").removeAttribute("src");
    el("codigo").value = "";
    aviso.textContent = mensaje;
    aviso.focus();
    await auth.signOut({scope:"local"});
  }
  cuenta.onsubmit = async (e) => {
    e.preventDefault();
    const boton = cuenta.querySelector("button");
    boton.disabled = true;
    aviso.textContent = "Comprobando tu cuenta…";
    try {
      const password = el("clave").value;
      el("clave").value = "";
      const r = await auth.signInWithPassword({email: el("correo").value.trim(), password});
      if (r.error || r.data.user?.id !== uid) {
        if (r.data.user) await auth.signOut({scope:"local"});
        aviso.textContent = "Revisá el correo y la contraseña de la cuenta autorizada.";
        el("clave").focus();
        return;
      }
      if (r.data.user.factors?.some((f) => f.status === "verified"))
        return terminar("Tu cuenta ya tiene un autenticador. Usalo para ingresar al taller.");
      const alta = await auth.mfa.enroll({factorType:"totp", issuer:"TuBit Técnico"});
      if (alta.error) throw Error();
      factorId = alta.data.id;
      el("qr").src = alta.data.totp.qr_code;
      cuenta.hidden = true;
      confirmar.hidden = false;
      aviso.textContent = "";
      el("codigo").focus();
    } catch {
      aviso.textContent = "No se pudo iniciar la vinculación. Revisá la conexión y volvé a intentar.";
    } finally {
      boton.disabled = false;
    }
  };
  confirmar.onsubmit = async (e) => {
    e.preventDefault();
    const boton = confirmar.querySelector("button");
    boton.disabled = true;
    try {
      const code = el("codigo").value;
      el("codigo").value = "";
      const intento = await auth.mfa.challenge({factorId});
      if (intento.error) throw Error();
      const r = await auth.mfa.verify({factorId, challengeId:intento.data.id, code});
      if (r.error || r.data.user?.id !== uid) throw Error();
      return terminar("Listo. Ya podés cerrar esta ventana. Usá el código de la app cada vez que ingreses al taller desde el celular o la PC.");
    } catch {
      aviso.textContent = "Esperá a que cambie el código en la app y volvé a intentar.";
      el("codigo").focus();
    } finally {
      boton.disabled = false;
    }
  };
  cuenta.querySelector("button").disabled = false;
})().catch(() => {
  document.getElementById("aviso").textContent = "No pudimos conectar con la configuración del taller. Volvé a abrir esta página desde tu PC.";
});
