import { gestionClient } from '../../api/gestionClient'
import { unwrapApiData } from '../../dtos'

export const apuestasService = {
  async partidosDisponibles() {
    const { data } = await gestionClient.get('/apuestas/partidos-disponibles')
    return unwrapApiData(data)
  },
  async misApuestas(params = {}) {
    const { data } = await gestionClient.get('/mis-apuestas', { params })
    return unwrapApiData(data)
  },
  async crear(payload) {
    const { data } = await gestionClient.post('/mis-apuestas', payload)
    return unwrapApiData(data)
  },
  async cancelar(id) {
    const { data } = await gestionClient.patch(`/mis-apuestas/${id}/cancelacion`)
    return unwrapApiData(data)
  },
  async guardarCuotas(partidoId, payload) {
    const { data } = await gestionClient.put(`/partidos/${partidoId}/cuotas`, payload)
    return unwrapApiData(data)
  },
  async porPartido(partidoId) {
    const { data } = await gestionClient.get(`/partidos/${partidoId}/apuestas`)
    return unwrapApiData(data)
  },
  async liquidar(partidoId) {
    const { data } = await gestionClient.post(`/partidos/${partidoId}/apuestas/liquidacion`)
    return unwrapApiData(data)
  },
}
