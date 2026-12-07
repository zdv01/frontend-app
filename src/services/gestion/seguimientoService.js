import { io } from 'socket.io-client'
import { gestionClient } from '../../api/gestionClient'
import { env } from '../../config/env'
import { unwrapApiData } from '../../dtos'

// Seguimiento en tiempo real (HU-GC-09): REST (17.4, 17.5) y Socket.IO /seguimiento (18.1)
export const seguimientoService = {
  async obtenerPizarra(partidoId) {
    const { data } = await gestionClient.get(`/partidos/${partidoId}/pizarra`)
    return unwrapApiData(data)
  },

  async listarPartidosEnJuego() {
    const { data } = await gestionClient.get('/partidos/en-juego')
    return unwrapApiData(data)
  },

  async historialPosiciones(partidoId, desde) {
    const { data } = await gestionClient.get(`/partidos/${partidoId}/posiciones`, {
      params: desde ? { desde } : undefined,
    })
    return unwrapApiData(data)
  },

  // Devuelve la funcion de limpieza (salir de la sala y desconectar)
  conectarSeguimiento(partidoId, { onPosiciones, onError, onEstado } = {}) {
    const socket = io(`${env.gestionSocketUrl}/seguimiento`, {
      autoConnect: true,
      reconnection: true,
    })

    // En cada (re)conexion hay que volver a unirse a la sala del partido
    socket.on('connect', () => {
      socket.emit('unirse_partido', { partidoId: Number(partidoId) })
      onEstado?.('conectado')
    })
    socket.on('disconnect', () => onEstado?.('desconectado'))
    socket.on('connect_error', () => onEstado?.('desconectado'))
    socket.on('posicion_actualizada', (posiciones) => onPosiciones?.(posiciones))
    socket.on('error_seguimiento', (payload) => onError?.(payload?.mensaje ?? 'Error de seguimiento.'))

    return () => {
      if (socket.connected) socket.emit('salir_partido', { partidoId: Number(partidoId) })
      socket.removeAllListeners()
      socket.disconnect()
    }
  },
}
