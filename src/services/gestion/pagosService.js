import { gestionClient } from '../../api/gestionClient'
import { unwrapApiData } from '../../dtos'

export const pagosService = {
  async catalogo() {
    const { data } = await gestionClient.get('/metodos-pago')
    return unwrapApiData(data)
  },
  async misMetodos(params = {}) {
    const { data } = await gestionClient.get('/mis-metodos-pago', { params })
    return unwrapApiData(data)
  },
}
