// Un borrador por opción mientras siga abierta la página, sin guardar datos en disco.
export function activarConsulta() {
  const opciones = document.querySelectorAll('input[name="servicio"]');
  const mensaje = document.getElementById("mensaje");
  const enviar = document.getElementById("enviar");
  const pista = document.getElementById("pista");
  const base = enviar.dataset.base;
  const borradores = new Map();

  function actualizar() {
    const opcion = document.querySelector('input[name="servicio"]:checked');
    const texto = mensaje.value;
    borradores.set(opcion, texto);
    enviar.href = texto.trim() ? base + "?" + new URLSearchParams({ text: texto }) : base;
    const ayuda = opcion.dataset.pista;
    if (pista && ayuda && pista.textContent !== ayuda) pista.textContent = ayuda;
  }

  for (const opcion of opciones) {
    opcion.addEventListener("change", () => {
      mensaje.value = borradores.get(opcion) ?? opcion.value;
      actualizar();
    });
  }
  mensaje.addEventListener("input", actualizar);
  window.addEventListener("pageshow", actualizar);
  actualizar();
}
