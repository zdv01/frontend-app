import { gestionClient } from '../../api/gestionClient'
import { unwrapApiData } from '../../dtos'

export const boletosService = {
  async partidosDisponibles() {
    const { data } = await gestionClient.get('/entradas/partidos-disponibles')
    return unwrapApiData(data)
  },
  async localidadesDisponibles(partidoId) {
    const { data } = await gestionClient.get(`/partidos/${partidoId}/localidades-disponibles`)
    return unwrapApiData(data)
  },
  async comprar(payload) {
    const { data } = await gestionClient.post('/mis-boletos', payload)
    return unwrapApiData(data)
  },
  async misBoletos() {
    const { data } = await gestionClient.get('/mis-boletos')
    return unwrapApiData(data)
  },
  async boletosDelPartido(partidoId) {
    const { data } = await gestionClient.get(`/partidos/${partidoId}/boletos`)
    return unwrapApiData(data)
  },
}
