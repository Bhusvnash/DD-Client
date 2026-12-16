import { describe, expect, it } from 'vitest'
import { renderizarMarkdown } from './useMarkdown'

describe('renderizarMarkdown', () => {
  it('renderiza bloques de código sin data-code y conserva comillas y caracteres especiales al copiar desde <code>', () => {
    const codigoOriginal =
      'const msg = "Hola <mundo> & \'comillas\'";\nconsole.log(msg);'
    const md = '```javascript\n' + codigoOriginal + '\n```'

    const html = renderizarMarkdown(md)
    const contenedor = document.createElement('div')
    contenedor.innerHTML = html

    const boton = contenedor.querySelector('.btn-copiar')
    const code = contenedor.querySelector('.bloque-codigo code')

    expect(boton).not.toBeNull()
    expect(boton.hasAttribute('data-code')).toBe(false)
    expect(code).not.toBeNull()
    expect(code.textContent).toBe(codigoOriginal)
  })

  it('añade target="_blank" y rel="noopener noreferrer" a enlaces y neutraliza XSS', () => {
    const md =
      '[Local](http://127.0.0.1:5750) <script>alert(1)</script><img src="x" onerror="alert(2)">'

    const html = renderizarMarkdown(md)
    const contenedor = document.createElement('div')
    contenedor.innerHTML = html

    const enlace = contenedor.querySelector('a')
    expect(enlace).not.toBeNull()
    expect(enlace.getAttribute('target')).toBe('_blank')
    expect(enlace.getAttribute('rel')).toBe('noopener noreferrer')

    expect(contenedor.querySelector('script')).toBeNull()
    const img = contenedor.querySelector('img')
    if (img) {
      expect(img.hasAttribute('onerror')).toBe(false)
    }
  })
})
