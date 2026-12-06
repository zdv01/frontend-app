import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let gestionClient
let apuestasService
let boletosService
let pagosService
let vite

before(async () => {
  vite = await createServer({
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true },
  })
  const [api, apuestas, boletos, pagos] = await Promise.all([
    vite.ssrLoadModule('/src/api/gestionClient.js'),
    vite.ssrLoadModule('/src/services/gestion/apuestasService.js'),
    vite.ssrLoadModule('/src/services/gestion/boletosService.js'),
    vite.ssrLoadModule('/src/services/gestion/pagosService.js'),
  ])
  gestionClient = api.gestionClient
  apuestasService = apuestas.apuestasService
  boletosService = boletos.boletosService
  pagosService = pagos.pagosService
})

after(async () => {
  await vite?.close()
})

test('consulta los métodos de pago propios con el filtro solicitado', async (context) => {
  const params = { activo: true }
  const metodos = [{ id: 8, alias: 'Visa', activo: true }]
  const get = context.mock.method(gestionClient, 'get', async (...args) => {
    assert.deepEqual(args, ['/mis-metodos-pago', { params }])
    return { data: { data: metodos } }
  })

  assert.deepEqual(await pagosService.misMetodos(params), metodos)
  assert.equal(get.mock.callCount(), 1)
})

test('envía la selección y el valor de apuesta al endpoint acordado', async (context) => {
  const payload = {
    partidoId: 12,
    seleccion: 'LOCAL',
    valor: 2500,
    metodoPagoId: 8,
  }
  const apuesta = { id: 31, cuota: 1.85, estado: 'PENDIENTE' }
  const post = context.mock.method(gestionClient, 'post', async (...args) => {
    assert.deepEqual(args, ['/mis-apuestas', payload])
    return { data: apuesta }
  })

  assert.deepEqual(await apuestasService.crear(payload), apuesta)
  assert.equal(post.mock.callCount(), 1)
})

test('envía la compra de boleto y devuelve la configuración del checkout', async (context) => {
  const payload = { partidoId: 12, localidadId: 4, metodoPagoId: 8 }
  const checkout = {
    boleto: { id: 55, valor: 45000, estado: 'PENDIENTE_PAGO' },
    epayco: { amount: '45000', currency: 'cop', invoice: 'BOL-55-1' },
  }
  const post = context.mock.method(gestionClient, 'post', async (...args) => {
    assert.deepEqual(args, ['/mis-boletos', payload])
    return { data: { data: checkout } }
  })

  assert.deepEqual(await boletosService.comprar(payload), checkout)
  assert.equal(post.mock.callCount(), 1)
})
