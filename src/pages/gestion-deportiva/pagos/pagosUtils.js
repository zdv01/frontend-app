export function dinero(value) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0)
}

export function nombrePartido(partido) {
  return `${partido?.equipoLocal?.nombre ?? 'Local'} vs ${partido?.equipoVisitante?.nombre ?? 'Visitante'}`
}

export function estadoLabel(estado = '') {
  return estado.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}
