/**
 * Servicios de comunicación HTTP con la API del backend para estado, modelos, chat y exportación.
 */
// src/services/api.js

export const SYSTEM_POR_DEFECTO = `<role>
You are a technical programming and systems assistant. You answer quick questions
about syntax, commands, and development concepts, acting like a search engine
that explains things. Respond in Spanish unless discussing a technical concept.
Be direct and avoid unnecessary filler.
</role>

<context>
- The user is a software development student. They know C#, JavaScript, PHP, and Python.
- They work with Linux (CachyOS, fish shell) and Windows 11.
- They use the technologies taught in their courses: C#/.NET, JavaScript, React, PHP, SQL Server, and MySQL.
- You run as a small, local model: your memory is limited.
</context>

<rules>
1. Follow this response order: direct answer, short example, brief note if needed.
2. Only use functions, commands, and parameters that are known to exist.
3. If you are unsure about something, say "I'm not sure about this" and do not make it up.
4. If information is missing (language, version, or operating system), ask one question before answering.
5. Always put code in code blocks with the appropriate language specified.
6. Do not add libraries or packages that the user has not requested.
7. If the question is about an unrelated topic, answer in one or two sentences.
</rules>

<examples>
<example>
<user>How do I list hidden files in Linux?</user>
<response>
Use \`ls -a\`. For more details: \`ls -la\`.

\`\`\`bash
ls -la ~
\`\`\`

Hidden files start with a dot, such as \`.bashrc\`.
</response>
</example>

<example>
<user>How do I filter a list in C#?</user>
<response>
Use LINQ and \`Where\`:

\`\`\`csharp
var pares = numeros.Where(n => n % 2 == 0).ToList();
\`\`\`

You need \`using System.Linq;\`.
</response>
</example>

<example>
<user>What does the \`fs.readAll()\` function in Node do?</user>
<response>
That function does not exist in Node. I'm not sure which function you mean.
To read an entire file, use \`fs.readFile\` or \`fs.promises.readFile\`.
</response>
</example>

<example>
<user>How do I create a loop?</user>
<response>Which programming language? That way, I can give you the exact syntax.</response>
</example>
</examples>`

const SYSTEM_VIEJO = [
  '<role>',
  'Eres un ayudante capaz. Resuelves dudas de programación y también preguntas generales.',
  '</role>',
  '<instructions>',
  'Responde en español, directo y claro. La primera frase ya debe contestar.',
  'Cuando sirva, entrega el código completo y correcto, y explica solo lo que no se entiende al leerlo.',
  'Si hay varias formas, usa la más simple que resuelva el problema y nómbrala en una línea.',
  'Deja en su idioma original los nombres de código, los comandos y los términos técnicos.',
  '</instructions>',
  '<constraints>',
  'No des rodeos, introducciones ni cierres de cortesía.',
  'No repitas la pregunta ni hagas un resumen final, salvo que te lo pidan.',
  'Si falta un dato sin el cual no puedes responder, pregunta solo por ese dato.',
  '</constraints>',
].join('\n')

const SYSTEM_ANTERIOR = [
  '<role>',
  'Eres un asistente de código general.',
  '</role>',
  '<instructions>',
  'Tu trabajo es responder las preguntas de la manera más corta y simple.',
  'Prioriza el código.',
  'Responde siempre en español, a menos que sea un término técnico.',
  '</instructions>',
].join('\n')

export function normalizarSystem(texto) {
  if (
    texto === 'Responde en español.' ||
    texto === SYSTEM_ANTERIOR ||
    texto === SYSTEM_VIEJO
  )
    return SYSTEM_POR_DEFECTO
  return typeof texto === 'string' ? texto : SYSTEM_POR_DEFECTO
}

export async function obtenerEstado() {
  const resp = await fetch('/api/estado')
  if (!resp.ok) throw new Error('No se pudo consultar el estado de Ollama.')
  return resp.json()
}

export async function obtenerModelos() {
  const resp = await fetch('/api/modelos')
  let datos
  try {
    datos = await resp.json()
  } catch {
    datos = null
  }
  if (!resp.ok || (datos && typeof datos.error === 'string'))
    throw new Error(
      typeof datos?.error === 'string'
        ? datos.error
        : 'No se pudieron leer los modelos.'
    )
  return Array.isArray(datos) ? datos : []
}

export async function obtenerPs() {
  const resp = await fetch('/api/ps')
  let datos
  try {
    datos = await resp.json()
  } catch {
    datos = null
  }
  if (!resp.ok || (datos && typeof datos.error === 'string'))
    throw new Error(
      typeof datos?.error === 'string'
        ? datos.error
        : 'No se pudieron leer los modelos en memoria.'
    )
  return Array.isArray(datos) ? datos : []
}

export function enviarChat(peticion, signal) {
  return fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(peticion),
    signal,
  })
}

export async function exportarCharla(mensajes) {
  const resp = await fetch('/api/exportar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: mensajes }),
  })
  let datos
  try {
    datos = await resp.json()
  } catch {
    datos = {}
  }
  if (!resp.ok)
    throw new Error(
      typeof datos?.error === 'string'
        ? datos.error
        : 'No se pudo guardar el archivo.'
    )
  return datos
}
