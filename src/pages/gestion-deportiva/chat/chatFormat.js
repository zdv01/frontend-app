function parseFecha(iso) {
  if (!iso) return null
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : date
}

function pad2(numero) {
  return String(numero).padStart(2, '0')
}

export function claveDia(iso) {
  const date = parseFecha(iso)
  if (!date) return ''
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

// "11:24" (formato 24h consistente)
export function formatearHora(iso) {
  const date = parseFecha(iso)
  if (!date) return ''
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

// "11:24" si es hoy / "Ayer" / "dd/MM"
export function etiquetaListaFecha(iso, ahora = new Date()) {
  const date = parseFecha(iso)
  if (!date) return ''

  const ayer = new Date(ahora)
  ayer.setDate(ahora.getDate() - 1)

  const key = claveDia(date)
  if (key === claveDia(ahora)) return formatearHora(date)
  if (key === claveDia(ayer)) return 'Ayer'
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`
}

// "Hoy" / "Ayer" / "dd/MM/yyyy"
export function etiquetaSeparadorDia(iso, ahora = new Date()) {
  const date = parseFecha(iso)
  if (!date) return ''

  const ayer = new Date(ahora)
  ayer.setDate(ahora.getDate() - 1)

  const key = claveDia(date)
  if (key === claveDia(ahora)) return 'Hoy'
  if (key === claveDia(ayer)) return 'Ayer'
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`
}

export function ordenarConversaciones(lista = []) {
  return [...lista].sort((a, b) => {
    const fechaA = parseFecha(a.ultimoMensaje?.fechaEnvio)?.getTime() ?? 0
    const fechaB = parseFecha(b.ultimoMensaje?.fechaEnvio)?.getTime() ?? 0
    if (fechaB !== fechaA) return fechaB - fechaA
    return (b.id ?? 0) - (a.id ?? 0)
  })
}
