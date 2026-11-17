/**
 * Hook para procesar y renderizar texto en formato Markdown sanitizado y con resaltado de sintaxis.
 */
// src/hooks/useMarkdown.js
import { useMemo } from 'react'
import { marked, Renderer } from 'marked'
import DOMPurify from 'dompurify'
import hljs from 'highlight.js'

function escaparHtml(texto) {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

// Configurar renderer una sola vez
const renderer = new Renderer()
renderer.code = function (token) {
  const texto = typeof token.text === 'string' ? token.text : ''
  const lang = String(token.lang ?? '')
    .trim()
    .split(/\s+/)[0]
  const lenguaje = /^[\w#+.-]+$/.test(lang) ? lang : ''

  let codigo
  try {
    const resultado =
      lenguaje && hljs.getLanguage(lenguaje)
        ? hljs.highlight(texto, { language: lenguaje, ignoreIllegals: true })
        : hljs.highlightAuto(texto)
    codigo = resultado.value
  } catch {
    codigo = escaparHtml(texto)
  }

  const etiqueta = lenguaje
    ? `<span class="lenguaje">${escaparHtml(lenguaje)}</span>`
    : `<span class="lenguaje"></span>`

  return (
    `<div class="bloque-codigo">` +
    `<div class="bloque-cabecera">${etiqueta}` +
    `<button type="button" class="btn-copiar" data-code="${escaparHtml(texto)}">` +
    `<i class="bi bi-clipboard" aria-hidden="true"></i>` +
    `<span class="btn-copiar-texto">Copiar</span></button></div>` +
    `<pre><code class="hljs${lenguaje ? ` language-${lenguaje}` : ''}">${codigo}</code></pre></div>`
  )
}

marked.use({ renderer, gfm: true })

// Hook de DOMPurify para links externos
DOMPurify.addHook('afterSanitizeAttributes', (nodo) => {
  if (nodo.tagName !== 'A') return
  nodo.setAttribute('target', '_blank')
  nodo.setAttribute('rel', 'noopener noreferrer')
})

export function renderizarMarkdown(texto) {
  const origen = typeof texto === 'string' ? texto : ''
  let html
  try {
    html = marked.parse(origen)
  } catch {
    html = `<p>${escaparHtml(origen)}</p>`
  }
  return DOMPurify.sanitize(html)
}

/** Hook que memoiza la conversión markdown → HTML sanitizado */
export function useMarkdown(texto) {
  return useMemo(() => renderizarMarkdown(texto), [texto])
}
