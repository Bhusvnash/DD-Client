// Llamadas al servidor local. El historial no se guarda ahí.
(function () {

async function obtenerEstado() {
  const resp = await fetch("/api/estado");
  if (!resp.ok)
    throw new Error("No se pudo consultar el estado de Ollama.");
  return resp.json();
}

async function obtenerModelos() {
  const resp = await fetch("/api/modelos");
  if (!resp.ok)
    throw new Error("No se pudieron leer los modelos.");
  const datos = await resp.json();
  return Array.isArray(datos) ? datos : [];
}

async function obtenerPs() {
  const resp = await fetch("/api/ps");
  let datos = {};
  try {
    datos = await resp.json();
  } catch {
    datos = {};
  }
  if (!resp.ok || (datos && typeof datos.error === "string"))
    throw new Error(typeof datos.error === "string" ? datos.error : "No se pudieron leer los modelos en memoria.");
  return Array.isArray(datos) ? datos : [];
}

 const systemAnterior = [
  "<role>",
  "Eres un asistente de código general.",
  "</role>",
  "<instructions>",
  "Tu trabajo es responder las preguntas de la manera más corta y simple.",
  "Prioriza el código.",
  "Responde siempre en español, a menos que sea un término técnico.",
  "</instructions>",
].join("\n"); 

const systemPorDefecto = [
  "<role>",
  "Eres un ayudante capaz. Resuelves dudas de programación y también preguntas generales.",
  "</role>",
  "<instructions>",
  "Responde en español, directo y claro. La primera frase ya debe contestar.",
  "Cuando sirva, entrega el código completo y correcto, y explica solo lo que no se entiende al leerlo.",
  "Si hay varias formas, usa la más simple que resuelva el problema y nómbrala en una línea.",
  "Deja en su idioma original los nombres de código, los comandos y los términos técnicos.",
  "</instructions>",
  "<constraints>",
  "No des rodeos, introducciones ni cierres de cortesía.",
  "No repitas la pregunta ni hagas un resumen final, salvo que te lo pidan.",
  "Si falta un dato sin el cual no puedes responder, pregunta solo por ese dato.",
  "</constraints>",
].join("\n");

function normalizarSystem(texto) {
  if (texto === "Responde en español." || texto === systemAnterior)
    return systemPorDefecto;
  return typeof texto === "string" ? texto : systemPorDefecto;
}

function enviarChat(peticion, signal) {
  return fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(peticion),
    signal,
  });
}

window.api = { obtenerEstado, obtenerModelos, obtenerPs, enviarChat, systemPorDefecto, normalizarSystem };
})();
