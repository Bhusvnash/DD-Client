/**
 * Utilidades de formateo para duración de respuesta, tamaños en bytes, expiración y fechas.
 */

export function formatearDuracion(segundos) {
  if (typeof segundos !== 'number' || !Number.isFinite(segundos) || segundos < 0) {
    return ''
  }
  if (segundos < 60) {
    return `${segundos.toFixed(1)} s`
  }
  const totalSeg = Math.round(segundos)
  const min = Math.floor(totalSeg / 60)
  const seg = totalSeg % 60
  return `${min} m ${String(seg).padStart(2, '0')} s`
}

export function formatearTamano(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) {
    return '—'
  }
  const unidades = ['B', 'KB', 'MB', 'GB', 'TB']
  let valor = bytes
  let i = 0
  while (valor >= 1024 && i < unidades.length - 1) {
    valor /= 1024
    i++
  }
  return `${valor.toFixed(i === 0 || valor >= 10 ? 0 : 1)} ${unidades[i]}`
}

export function formatearExpira(iso) {
  if (typeof iso !== 'string' || !iso) return '—'
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return '—'
  const diff = fecha.getTime() - Date.now()
  if (diff <= 0) return 'expirado'
  const min = Math.round(diff / 60000)
  if (min < 1) return '< 1 min'
  if (min < 60) return `en ${min} min`
  const h = Math.round(min / 60)
  if (h < 48) return `en ${h} h`
  const d = Math.round(h / 24)
  return `en ${d} d`
}

export function formatearFechaCorta(iso) {
  if (typeof iso !== 'string' || !iso) return ''
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return ''
  return new Intl.DateTimeFormat('es', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(fecha)
}
