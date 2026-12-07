import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  etiquetaListaFecha,
  etiquetaSeparadorDia,
  formatearHora,
  ordenarConversaciones,
} from './chatFormat.js'

test('formatearHora formatea en 24h con ceros a la izquierda', () => {
  const fecha = new Date(2026, 11, 6, 9, 5, 0)
  assert.equal(formatearHora(fecha.toISOString()), '09:05')
  assert.equal(formatearHora(null), '')
  assert.equal(formatearHora('fecha-invalida'), '')
})

test('etiquetaListaFecha y etiquetaSeparadorDia distinguen hoy, ayer y fechas anteriores', () => {
  const ahora = new Date(2026, 11, 6, 14, 0, 0)
  const hoy = new Date(2026, 11, 6, 11, 24, 0).toISOString()
  const ayer = new Date(2026, 11, 5, 18, 10, 0).toISOString()
  const anterior = new Date(2026, 10, 9, 8, 30, 0).toISOString()

  assert.equal(etiquetaListaFecha(hoy, ahora), '11:24')
  assert.equal(etiquetaListaFecha(ayer, ahora), 'Ayer')
  assert.equal(etiquetaListaFecha(anterior, ahora), '09/11')

  assert.equal(etiquetaSeparadorDia(hoy, ahora), 'Hoy')
  assert.equal(etiquetaSeparadorDia(ayer, ahora), 'Ayer')
  assert.equal(etiquetaSeparadorDia(anterior, ahora), '09/11/2026')
})

test('ordenarConversaciones prioriza la fecha del último mensaje descendente', () => {
  const ordenadas = ordenarConversaciones([
    { id: 1, ultimoMensaje: { fechaEnvio: '2026-12-06T09:15:00' } },
    { id: 2, ultimoMensaje: { fechaEnvio: '2026-12-06T11:24:00' } },
    { id: 3, ultimoMensaje: null },
  ])
  assert.deepEqual(
    ordenadas.map((c) => c.id),
    [2, 1, 3],
  )
})
