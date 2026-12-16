/**
 * Efecto de texto descifrado ligero inspirado en React Bits (mount-once y hover, respetando prefers-reduced-motion).
 */
import { useEffect, useRef, useState } from 'react'

const CARACTERES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%*/<>'

function prefiereMovimientoReducido() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default function DecryptedText({
  text,
  animateOn = 'mount',
  className = '',
  as: Tag = 'span',
}) {
  const [mostrado, setMostrado] = useState(text)
  const timerRef = useRef(null)

  const limpiarTimer = () => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  const ejecutarAnimacion = (objetivo) => {
    limpiarTimer()
    if (!objetivo || prefiereMovimientoReducido()) {
      setMostrado(objetivo)
      return
    }

    let iteracion = 0
    const longitud = objetivo.length
    timerRef.current = setInterval(() => {
      iteracion += 0.5
      const revelado = Math.floor(iteracion)
      const siguiente = objetivo
        .split('')
        .map((char, idx) => {
          if (char === ' ') return ' '
          if (idx < revelado) return objetivo[idx]
          return CARACTERES[Math.floor(Math.random() * CARACTERES.length)]
        })
        .join('')

      setMostrado(siguiente)

      if (revelado >= longitud) {
        limpiarTimer()
        setMostrado(objetivo)
      }
    }, 24)
  }

  useEffect(() => {
    if (animateOn !== 'mount') {
      return limpiarTimer
    }

    let activo = true
    const arranque = setTimeout(() => {
      if (activo) ejecutarAnimacion(text)
    }, 0)

    return () => {
      activo = false
      clearTimeout(arranque)
      limpiarTimer()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, animateOn])

  const propsHover =
    animateOn === 'hover'
      ? {
          onMouseEnter: () => ejecutarAnimacion(text),
        }
      : {}

  return (
    <Tag className={className} {...propsHover}>
      {animateOn === 'mount' ? mostrado : animateOn === 'hover' ? mostrado : text}
    </Tag>
  )
}
