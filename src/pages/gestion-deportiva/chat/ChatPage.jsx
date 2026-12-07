import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../../../components/Alert'
import { useAuth } from '../../../hooks/useAuth'
import { useToast } from '../../../hooks/useToast'
import { chatService } from '../../../services'
import { getApiErrorMessage } from '../../../utils/apiError'
import { matchesSearch } from '../../../utils/format'
import { validateEmail } from '../../../utils/validators'
import { ChatWindow } from './ChatWindow'
import { ConversationList } from './ConversationList'
import { NewConversationPanel } from './NewConversationPanel'
import { ordenarConversaciones } from './chatFormat'
import './ChatPage.css'

// HU-GH-01: Chat individual en tiempo real entre hinchas y jugadores
export function ChatPage() {
  const { user } = useAuth()
  const toast = useToast()

  const [conversaciones, setConversaciones] = useState([])
  const [cargandoLista, setCargandoLista] = useState(true)
  const [sinPerfilChat, setSinPerfilChat] = useState(false)
  const [errorLista, setErrorLista] = useState('')
  const [busqueda, setBusqueda] = useState('')

  const [activaId, setActivaId] = useState(null)
  const [mensajes, setMensajes] = useState([])
  const [cargandoMensajes, setCargandoMensajes] = useState(false)
  const [errorMensajes, setErrorMensajes] = useState('')
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)

  const [correoDestino, setCorreoDestino] = useState('')
  const [errorInicio, setErrorInicio] = useState('')
  const [iniciandoChat, setIniciandoChat] = useState(false)
  const [destinatarioResuelto, setDestinatarioResuelto] = useState(null)

  const [socketEstado, setSocketEstado] = useState('reconectando')
  const [vistaMovilHilo, setVistaMovilHilo] = useState(false)

  const socketRef = useRef(null)
  const activaIdRef = useRef(null)
  const currentUserIdRef = useRef(user?.id)
  const conversacionesIdsRef = useRef(new Set())
  const correoInputRef = useRef(null)

  useEffect(() => {
    activaIdRef.current = activaId
  }, [activaId])

  useEffect(() => {
    currentUserIdRef.current = user?.id
  }, [user?.id])

  useEffect(() => {
    conversacionesIdsRef.current = new Set(conversaciones.map((c) => c.id))
  }, [conversaciones])

  const cargarConversaciones = useCallback(async ({ seleccionarPrimera = false } = {}) => {
    try {
      const data = await chatService.listarConversaciones()
      const ordenadas = ordenarConversaciones(Array.isArray(data) ? data : [])
      setErrorLista('')
      setConversaciones(ordenadas)
      setSinPerfilChat(false)
      if (seleccionarPrimera && !activaIdRef.current && ordenadas.length > 0) {
        setActivaId(ordenadas[0].id)
      }
    } catch (err) {
      if (err?.response?.status === 403) {
        setSinPerfilChat(true)
        setConversaciones([])
      } else {
        setErrorLista(getApiErrorMessage(err, 'No se pudieron cargar tus conversaciones.'))
      }
    } finally {
      setCargandoLista(false)
    }
  }, [])

  // Carga inicial de conversaciones
  useEffect(() => {
    let activo = true
    chatService.listarConversaciones().then(
      (data) => {
        if (!activo) return
        const ordenadas = ordenarConversaciones(Array.isArray(data) ? data : [])
        setErrorLista('')
        setConversaciones(ordenadas)
        setSinPerfilChat(false)
        if (!activaIdRef.current && ordenadas.length > 0) {
          setCargandoMensajes(true)
          setActivaId(ordenadas[0].id)
        }
        setCargandoLista(false)
      },
      (err) => {
        if (!activo) return
        if (err?.response?.status === 403) {
          setSinPerfilChat(true)
          setConversaciones([])
        } else {
          setErrorLista(getApiErrorMessage(err, 'No se pudieron cargar tus conversaciones.'))
        }
        setCargandoLista(false)
      },
    )

    return () => {
      activo = false
    }
  }, [])

  // Carga del historial de la conversación activa
  useEffect(() => {
    if (!activaId) return undefined
    let activo = true

    chatService.listarMensajes(activaId).then(
      (data) => {
        if (!activo) return
        const lista = Array.isArray(data) ? data : []
        setErrorMensajes('')
        setMensajes(lista)
        setCargandoMensajes(false)

        const tieneNoLeidosDeOtro = lista.some(
          (m) => Number(m.remitenteId) !== Number(currentUserIdRef.current) && !m.leido,
        )
        if (tieneNoLeidosDeOtro && socketRef.current?.connected) {
          socketRef.current.emit('marcar_leidos', { conversacionId: activaId })
        }
        setConversaciones((prev) =>
          prev.map((c) => (c.id === activaId ? { ...c, noLeidos: 0 } : c)),
        )
      },
      (err) => {
        if (!activo) return
        if (err?.response?.status === 403) {
          setSinPerfilChat(true)
        } else {
          setErrorMensajes(getApiErrorMessage(err, 'No se pudo cargar el historial de mensajes.'))
        }
        setCargandoMensajes(false)
      },
    )

    return () => {
      activo = false
    }
  }, [activaId])

  // Ciclo de vida del WebSocket (/chat · ACUERDOS 18.2)
  useEffect(() => {
    if (sinPerfilChat) return undefined

    const socket = chatService.crearSocketChat()
    socketRef.current = socket

    const onConnect = () => {
      setSocketEstado('conectado')
      if (activaIdRef.current) {
        socket.emit('marcar_leidos', { conversacionId: activaIdRef.current })
      }
    }

    const onDisconnect = () => {
      setSocketEstado('desconectado')
    }

    const onReconnectAttempt = () => {
      setSocketEstado('reconectando')
    }

    const onConnectError = () => {
      setSocketEstado('reconectando')
    }

    const onMensajeNuevo = (mensaje) => {
      if (!mensaje?.id || !mensaje?.conversacionId) return

      const esActiva = Number(mensaje.conversacionId) === Number(activaIdRef.current)
      const esPropio = Number(mensaje.remitenteId) === Number(currentUserIdRef.current)

      if (esActiva) {
        setMensajes((prev) =>
          prev.some((item) => item.id === mensaje.id) ? prev : [...prev, mensaje],
        )
        if (!esPropio) {
          socket.emit('marcar_leidos', { conversacionId: mensaje.conversacionId })
        }
      }

      if (!conversacionesIdsRef.current.has(mensaje.conversacionId)) {
        cargarConversaciones()
        return
      }

      setConversaciones((prev) => {
        const actualizadas = prev.map((conv) => {
          if (conv.id !== mensaje.conversacionId) return conv
          const nuevosNoLeidos = esActiva || esPropio ? 0 : (conv.noLeidos ?? 0) + 1
          return {
            ...conv,
            ultimoMensaje: {
              contenido: mensaje.contenido,
              fechaEnvio: mensaje.fechaEnvio,
              remitenteId: mensaje.remitenteId,
            },
            noLeidos: nuevosNoLeidos,
          }
        })
        return ordenarConversaciones(actualizadas)
      })
    }

    const onMensajesLeidos = (evento) => {
      if (!evento?.conversacionId) return
      const esLectorActual = Number(evento.lectorId) === Number(currentUserIdRef.current)

      if (esLectorActual) {
        setConversaciones((prev) =>
          prev.map((c) => (c.id === evento.conversacionId ? { ...c, noLeidos: 0 } : c)),
        )
      } else if (Number(evento.conversacionId) === Number(activaIdRef.current)) {
        setMensajes((prev) =>
          prev.map((m) =>
            Number(m.remitenteId) === Number(currentUserIdRef.current) ? { ...m, leido: true } : m,
          ),
        )
      }
    }

    const onErrorChat = (payload) => {
      toast.error(payload?.mensaje || 'Ocurrió un error en el chat.')
    }

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('connect_error', onConnectError)
    socket.io.on('reconnect_attempt', onReconnectAttempt)
    socket.on('mensaje_nuevo', onMensajeNuevo)
    socket.on('mensajes_leidos', onMensajesLeidos)
    socket.on('error_chat', onErrorChat)

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onConnectError)
      socket.io.off('reconnect_attempt', onReconnectAttempt)
      socket.off('mensaje_nuevo', onMensajeNuevo)
      socket.off('mensajes_leidos', onMensajesLeidos)
      socket.off('error_chat', onErrorChat)
      socket.disconnect()
      socketRef.current = null
      setSocketEstado('desconectado')
    }
  }, [cargarConversaciones, sinPerfilChat, toast])

  const conversacionesFiltradas = useMemo(
    () =>
      conversaciones.filter((conv) =>
        matchesSearch(
          busqueda,
          conv.otroUsuario?.nombre,
          conv.otroUsuario?.correo,
          conv.ultimoMensaje?.contenido,
        ),
      ),
    [conversaciones, busqueda],
  )

  const conversacionActiva = useMemo(
    () => conversaciones.find((c) => c.id === activaId) ?? null,
    [conversaciones, activaId],
  )

  const handleSeleccionarConversacion = (conv) => {
    if (conv.id !== activaId) {
      setCargandoMensajes(true)
      setErrorMensajes('')
      setMensajes([])
    }
    setActivaId(conv.id)
    setVistaMovilHilo(true)

    if (conv.noLeidos > 0 && socketRef.current?.connected) {
      socketRef.current.emit('marcar_leidos', { conversacionId: conv.id })
    }
    setConversaciones((prev) =>
      prev.map((item) => (item.id === conv.id ? { ...item, noLeidos: 0 } : item)),
    )
  }

  const handleIniciarConversacion = async (event) => {
    event.preventDefault()
    const correo = correoDestino.trim()
    const validacion = validateEmail(correo)
    setErrorInicio(validacion)
    if (validacion) return

    setIniciandoChat(true)
    setErrorInicio('')
    try {
      const conv = await chatService.iniciarConversacion(correo)
      setConversaciones((prev) => {
        const existe = prev.some((item) => item.id === conv.id)
        if (existe) {
          return prev.map((item) => (item.id === conv.id ? { ...item, ...conv } : item))
        }
        return [conv, ...prev]
      })

      setDestinatarioResuelto(conv.otroUsuario ?? null)
      setCorreoDestino('')
      setVistaMovilHilo(true)

      if (conv.id !== activaId) {
        setCargandoMensajes(true)
        setErrorMensajes('')
        setMensajes([])
        setActivaId(conv.id)
      } else {
        const historial = await chatService.listarMensajes(conv.id)
        setMensajes(Array.isArray(historial) ? historial : [])
      }
    } catch (err) {
      if (err?.response?.status === 403) {
        setSinPerfilChat(true)
      }
      setErrorInicio(getApiErrorMessage(err, 'No se pudo iniciar la conversación.'))
    } finally {
      setIniciandoChat(false)
    }
  }

  const handleEnviarMensaje = async (event) => {
    event.preventDefault()
    if (!conversacionActiva) return

    const limpio = texto.trim()
    if (!limpio) return

    if (socketRef.current?.connected) {
      socketRef.current.emit('enviar_mensaje', {
        conversacionId: conversacionActiva.id,
        contenido: limpio,
      })
      setTexto('')
      return
    }

    // Respaldo REST si el socket está reconectando
    setEnviando(true)
    try {
      const enviado = await chatService.enviarMensajeRest(conversacionActiva.id, limpio)
      setMensajes((prev) =>
        prev.some((item) => item.id === enviado.id) ? prev : [...prev, enviado],
      )
      setConversaciones((prev) =>
        ordenarConversaciones(
          prev.map((conv) =>
            conv.id === conversacionActiva.id
              ? {
                  ...conv,
                  ultimoMensaje: {
                    contenido: enviado.contenido,
                    fechaEnvio: enviado.fechaEnvio,
                    remitenteId: enviado.remitenteId,
                  },
                }
              : conv,
          ),
        ),
      )
      setTexto('')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo enviar el mensaje.'))
    } finally {
      setEnviando(false)
    }
  }

  const handleNuevoChat = () => {
    setVistaMovilHilo(false)
    requestAnimationFrame(() => {
      correoInputRef.current?.focus()
      correoInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }

  const handleCorreoChange = (valor) => {
    setCorreoDestino(valor)
    if (errorInicio) setErrorInicio('')
  }

  return (
    <div className="chat-page">
      {sinPerfilChat && (
        <Alert type="info">
          <div className="chat-profile-alert">
            <span>
              Para usar el chat necesitas tener activo un <strong>perfil de hincha</strong> o un{' '}
              <strong>perfil de jugador</strong>.
            </span>
            <Link to="/mi-perfil" className="btn btn-primary chat-profile-alert-btn">
              Activar mi perfil
            </Link>
          </div>
        </Alert>
      )}

      {errorLista && <Alert type="error">{errorLista}</Alert>}

      <div className={`chat-shell ${vistaMovilHilo ? 'chat-shell--mobile-thread' : ''}`}>
        <ConversationList
          conversaciones={conversacionesFiltradas}
          activaId={activaId}
          busqueda={busqueda}
          onBusquedaChange={setBusqueda}
          onSeleccionar={handleSeleccionarConversacion}
          onNuevoChat={handleNuevoChat}
          cargando={cargandoLista}
          sinPerfilChat={sinPerfilChat}
        />

        <ChatWindow
          conversacion={conversacionActiva}
          mensajes={mensajes}
          currentUserId={user?.id}
          socketEstado={socketEstado}
          cargandoMensajes={cargandoMensajes}
          errorMensajes={errorMensajes}
          texto={texto}
          onTextoChange={setTexto}
          onEnviar={handleEnviarMensaje}
          enviando={enviando}
          sinPerfilChat={sinPerfilChat}
          onVolverLista={() => setVistaMovilHilo(false)}
        />

        <NewConversationPanel
          correo={correoDestino}
          onCorreoChange={handleCorreoChange}
          onIniciar={handleIniciarConversacion}
          error={errorInicio}
          cargando={iniciandoChat}
          sinPerfilChat={sinPerfilChat}
          conversaciones={conversaciones}
          destinatarioResuelto={destinatarioResuelto}
          inputRef={correoInputRef}
        />
      </div>
    </div>
  )
}
