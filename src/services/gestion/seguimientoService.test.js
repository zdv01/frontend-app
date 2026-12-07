import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let gestionClient
let seguimientoService
let vite

before(async () => {
  vite = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } })
  const [api, seg] = await Promise.all([
    vite.ssrLoadModule('/src/api/gestionClient.js'),
    vite.ssrLoadModule('/src/services/gestion/seguimientoService.js'),
  ])
  gestionClient = api.gestionClient
  seguimientoService = seg.seguimientoService
})

after(async () => {
  await vite?.close()
})

test('obtiene la pizarra y lista partidos en juego con las rutas del contrato', async (context) => {
  const get = context.mock.method(gestionClient, 'get', async (url) => ({ data: { url } }))
  await seguimientoService.obtenerPizarra(30)
  await seguimientoService.listarPartidosEnJuego()
  assert.deepEqual(get.mock.calls.map((c) => c.arguments[0]), ['/partidos/30/pizarra', '/partidos/en-juego'])
})
