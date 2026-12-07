import { gestionClient } from '../../api/gestionClient'
import { unwrapApiData } from '../../dtos'

// Servicios de Persona C: registro/perfiles (17.6) y equipos de interés (17.8)
export const aficionadoService = {
  async obtenerMisPerfiles() {
    const { data } = await gestionClient.get('/mis-perfiles')
    return unwrapApiData(data)
  },

  async crearPerfilHincha(payload) {
    const { data } = await gestionClient.post('/mis-perfiles/hincha', payload)
    return unwrapApiData(data)
  },

  async actualizarPerfilHincha(payload) {
    const { data } = await gestionClient.put('/mis-perfiles/hincha', payload)
    return unwrapApiData(data)
  },

  // Endpoint de B (17.6): nunca enviar email, el backend lo toma del token
  async crearPerfilJugador(payload) {
    const body = { ...payload }
    delete body.email
    const { data } = await gestionClient.post('/jugadores/mi-perfil', body)
    return unwrapApiData(data)
  },

  async listarMisEquipos() {
    const { data } = await gestionClient.get('/mis-equipos')
    return unwrapApiData(data)
  },

  async agregarEquipoInteres(equipoId) {
    const { data } = await gestionClient.post('/mis-equipos', { equipoId })
    return unwrapApiData(data)
  },

  async retirarEquipoInteres(equipoId) {
    const { data } = await gestionClient.delete(`/mis-equipos/${equipoId}`)
    return unwrapApiData(data)
  },

  async listarEquiposDisponibles() {
    const { data } = await gestionClient.get('/equipos', { params: { activo: true } })
    return unwrapApiData(data)
  },

  async listarAficionadosDeEquipo(equipoId) {
    const { data } = await gestionClient.get(`/equipos/${equipoId}/aficionados`)
    return unwrapApiData(data)
  },
}
