import { io } from 'socket.io-client'
import { gestionClient } from '../../api/gestionClient'
import { env } from '../../config/env'
import { unwrapApiData } from '../../dtos'
import { getToken } from '../../utils/authStorage'

// Servicios de Persona C: chat individual REST (17.7) y Socket.IO /chat (18.2)
export const chatService = {
  async listarConversaciones() {
    const { data } = await gestionClient.get('/chat/conversaciones')
    return unwrapApiData(data)
  },

  async iniciarConversacion(correoDestinatario) {
    const { data } = await gestionClient.post('/chat/conversaciones', {
      correoDestinatario,
    })
    return unwrapApiData(data)
  },

  async listarMensajes(conversacionId) {
    const { data } = await gestionClient.get(`/chat/conversaciones/${conversacionId}/mensajes`)
    return unwrapApiData(data)
  },

  async enviarMensajeRest(conversacionId, contenido) {
    const { data } = await gestionClient.post(`/chat/conversaciones/${conversacionId}/mensajes`, {
      contenido,
    })
    return unwrapApiData(data)
  },

  crearSocketChat(token = getToken()) {
    return io(`${env.gestionSocketUrl}/chat`, {
      auth: { token },
      autoConnect: true,
      reconnection: true,
    })
  },

  conectarSocketChat(token = getToken()) {
    return this.crearSocketChat(token)
  },
}
