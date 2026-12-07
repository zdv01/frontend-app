import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let gestionClient
let aficionadoService
let chatService
let vite

before(async () => {
  vite = await createServer({
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true },
  })
  const [api, aficionado, chat] = await Promise.all([
    vite.ssrLoadModule('/src/api/gestionClient.js'),
    vite.ssrLoadModule('/src/services/gestion/aficionadoService.js'),
    vite.ssrLoadModule('/src/services/gestion/chatService.js'),
  ])
  gestionClient = api.gestionClient
  aficionadoService = aficionado.aficionadoService
  chatService = chat.chatService
})

after(async () => {
  await vite?.close()
})

test('consulta y guarda perfiles de hincha y jugador (sin enviar email en jugador)', async (context) => {
  const perfiles = {
    usuarioId: 15,
    correo: 'dairo@gmail.com',
    hincha: { id: 3, nombre: 'Dairo Moreno', telefono: '3001234567' },
    jugador: null,
  }
  const get = context.mock.method(gestionClient, 'get', async (...args) => {
    assert.deepEqual(args, ['/mis-perfiles'])
    return { data: perfiles }
  })

  assert.deepEqual(await aficionadoService.obtenerMisPerfiles(), perfiles)
  assert.equal(get.mock.callCount(), 1)

  const hinchaPayload = { nombre: 'Dairo Moreno', telefono: '3001234567' }
  const put = context.mock.method(gestionClient, 'put', async (...args) => {
    assert.deepEqual(args, ['/mis-perfiles/hincha', hinchaPayload])
    return { data: { id: 3, ...hinchaPayload } }
  })
  assert.deepEqual(await aficionadoService.actualizarPerfilHincha(hinchaPayload), {
    id: 3,
    ...hinchaPayload,
  })
  assert.equal(put.mock.callCount(), 1)

  const jugadorConEmail = {
    tipoDocumento: 'CC',
    numeroDocumento: '1053000000',
    nombres: 'Dairo',
    apellidos: 'Moreno',
    fechaNacimiento: '1985-09-16',
    telefono: '3001234567',
    email: 'no-debe-enviarse@ejemplo.com',
  }
  const jugadorEsperado = {
    tipoDocumento: 'CC',
    numeroDocumento: '1053000000',
    nombres: 'Dairo',
    apellidos: 'Moreno',
    fechaNacimiento: '1985-09-16',
    telefono: '3001234567',
  }
  const post = context.mock.method(gestionClient, 'post', async (...args) => {
    assert.deepEqual(args, ['/jugadores/mi-perfil', jugadorEsperado])
    return { data: { id: 7, nombreCompleto: 'Dairo Moreno' } }
  })

  assert.deepEqual(await aficionadoService.crearPerfilJugador(jugadorConEmail), {
    id: 7,
    nombreCompleto: 'Dairo Moreno',
  })
  assert.equal(post.mock.callCount(), 1)
})

test('gestiona equipos de interés y equipos activos disponibles (HU-GE-05)', async (context) => {
  const equiposActivos = [{ id: 4, nombre: 'Once Caldas', ciudad: 'Manizales', activo: true }]
  const get = context.mock.method(gestionClient, 'get', async (...args) => {
    assert.deepEqual(args, ['/equipos', { params: { activo: true } }])
    return { data: equiposActivos }
  })
  assert.deepEqual(await aficionadoService.listarEquiposDisponibles(), equiposActivos)
  assert.equal(get.mock.callCount(), 1)

  const asociacion = {
    id: 1,
    equipo: { id: 4, nombre: 'Once Caldas', activo: true },
    fechaAsociacion: '2026-12-06T18:00:00',
  }
  const post = context.mock.method(gestionClient, 'post', async (...args) => {
    assert.deepEqual(args, ['/mis-equipos', { equipoId: 4 }])
    return { data: asociacion }
  })
  assert.deepEqual(await aficionadoService.agregarEquipoInteres(4), asociacion)
  assert.equal(post.mock.callCount(), 1)

  const del = context.mock.method(gestionClient, 'delete', async (...args) => {
    assert.deepEqual(args, ['/mis-equipos/4'])
    return { data: { mensaje: 'Ya no sigues a Once Caldas.' } }
  })
  assert.deepEqual(await aficionadoService.retirarEquipoInteres(4), {
    mensaje: 'Ya no sigues a Once Caldas.',
  })
  assert.equal(del.mock.callCount(), 1)
})

test('gestiona conversaciones y mensajes REST del chat (HU-GH-01)', async (context) => {
  const conversacion = {
    id: 12,
    otroUsuario: {
      id: 9,
      correo: 'mateo@ejemplo.com',
      nombre: 'Mateo Rivera',
      perfiles: ['JUGADOR'],
    },
    ultimoMensaje: null,
    noLeidos: 0,
  }
  const post = context.mock.method(gestionClient, 'post', async (...args) => {
    if (args[0] === '/chat/conversaciones') {
      assert.deepEqual(args, ['/chat/conversaciones', { correoDestinatario: 'mateo@ejemplo.com' }])
      return { data: conversacion }
    }
    assert.deepEqual(args, ['/chat/conversaciones/12/mensajes', { contenido: '¡Vamos con toda!' }])
    return {
      data: {
        id: 300,
        conversacionId: 12,
        remitenteId: 15,
        contenido: '¡Vamos con toda!',
        fechaEnvio: '2026-12-06T11:24:00',
        leido: false,
      },
    }
  })

  assert.deepEqual(await chatService.iniciarConversacion('mateo@ejemplo.com'), conversacion)
  const msg = await chatService.enviarMensajeRest(12, '¡Vamos con toda!')
  assert.equal(msg.id, 300)
  assert.equal(post.mock.callCount(), 2)

  const get = context.mock.method(gestionClient, 'get', async (...args) => {
    assert.deepEqual(args, ['/chat/conversaciones/12/mensajes'])
    return { data: [msg] }
  })
  assert.deepEqual(await chatService.listarMensajes(12), [msg])
  assert.equal(get.mock.callCount(), 1)
})
