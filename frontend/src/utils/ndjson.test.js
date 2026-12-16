import { describe, expect, it } from 'vitest'
import { crearParserNdjson } from './ndjson'

describe('crearParserNdjson', () => {
  it('procesa líneas partidas entre chunks, ignora líneas vacías/rotas y lee total_duration', () => {
    const parser = crearParserNdjson()

    const ev1 = parser.alimentar(
      '{"message":{"content":"Ho"}}\n\n{json roto\n{"message":{"con'
    )
    expect(ev1).toEqual([
      { content: 'Ho', error: null, done: false, totalDurationNs: null },
    ])

    const ev2 = parser.alimentar(
      'tent":"la"}}\r\n{"done":true,"total_duration":2400000000}'
    )
    expect(ev2).toEqual([
      { content: 'la', error: null, done: false, totalDurationNs: null },
    ])

    const evFinal = parser.finalizar()
    expect(evFinal).toEqual([
      {
        content: '',
        error: null,
        done: true,
        totalDurationNs: 2400000000,
      },
    ])
  })

  it('propaga errores del stream NDJSON', () => {
    const parser = crearParserNdjson()
    const eventos = parser.alimentar('{"error":"modelo no encontrado"}\n')
    expect(eventos).toEqual([
      {
        content: '',
        error: 'modelo no encontrado',
        done: false,
        totalDurationNs: null,
      },
    ])
  })
})
