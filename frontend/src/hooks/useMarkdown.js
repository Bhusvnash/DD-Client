/**
 * Hook para procesar y renderizar texto en formato Markdown sanitizado y con resaltado de sintaxis.
 */
// src/hooks/useMarkdown.js
import { useMemo } from 'react'
import { marked, Renderer } from 'marked'
import DOMPurify from 'dompurify'
import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import css from 'highlight.js/lib/languages/css'
import json from 'highlight.js/lib/languages/json'
import csharp from 'highlight.js/lib/languages/csharp'
import python from 'highlight.js/lib/languages/python'
import php from 'highlight.js/lib/languages/php'
import sql from 'highlight.js/lib/languages/sql'
import bash from 'highlight.js/lib/languages/bash'
import powershell from 'highlight.js/lib/languages/powershell'
import markdown from 'highlight.js/lib/languages/markdown'
import yaml from 'highlight.js/lib/languages/yaml'
import diff from 'highlight.js/lib/languages/diff'
import plaintext from 'highlight.js/lib/languages/plaintext'

hljs.registerLanguage('javascript', javascript)
hljs.registerLanguage('typescript', typescript)
hljs.registerLanguage('xml', xml)
hljs.registerLanguage('css', css)
hljs.registerLanguage('json', json)
hljs.registerLanguage('csharp', csharp)
hljs.registerLanguage('python', python)
hljs.registerLanguage('php', php)
hljs.registerLanguage('sql', sql)
hljs.registerLanguage('bash', bash)
hljs.registerLanguage('powershell', powershell)
hljs.registerLanguage('markdown', markdown)
hljs.registerLanguage('yaml', yaml)
hljs.registerLanguage('diff', diff)
hljs.registerLanguage('plaintext', plaintext)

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
    codigo =
      lenguaje && hljs.getLanguage(lenguaje)
        ? hljs.highlight(texto, { language: lenguaje, ignoreIllegals: true })
            .value
        : escaparHtml(texto)
  } catch {
    codigo = escaparHtml(texto)
  }

  const etiqueta = lenguaje
    ? `<span class="lenguaje">${escaparHtml(lenguaje)}</span>`
    : `<span class="lenguaje"></span>`

  return (
    `<div class="bloque-codigo">` +
    `<div class="bloque-cabecera">${etiqueta}` +
    `<button type="button" class="btn-copiar">` +
    `<i class="ph-duotone ph-clipboard" aria-hidden="true"></i>` +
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
