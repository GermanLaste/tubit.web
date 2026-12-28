export function ocultarTelefono(numero) {
  if (/^•••• •• \d{4}$/.test(numero)) return numero;
  const cifras = String(numero || "").replace(/\D/g, "");
  if (!cifras) return "";
  return cifras.length > 4 ? "•••• •• " + cifras.slice(-4) : "••••";
}
