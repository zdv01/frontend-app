import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, CheckCheck, Info, MessageSquare, Plus, Search, Send } from 'lucide-react'
import { Alert } from '../../../components/Alert'
import { Avatar } from '../../../components/Avatar'
import { FormField } from '../../../components/FormField'
import { Spinner } from '../../../components/Spinner'
import { useAuth } from '../../../hooks/useAuth'
import { useToast } from '../../../hooks/useToast'
import { chatService } from '../../../services'
import { getApiErrorMessage } from '../../../utils/apiError'
import { matchesSearch } from '../../../utils/format'
import { validateEmail } from '../../../utils/validators'
import './ChatPage.css'

function formatHora(fechaIso) {
  if (!fechaIso) return ''
  const date = new Date(fechaIso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false })
}

function getDayKey(fechaIso) {
  if (!fechaIso) return ''
  const date = new Date(fechaIso)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function formatDayLabel(fechaIso) {
  if (!fechaIso) return ''
  const date = new Date(fechaIso)
  if (Number.isNaN(date.getTime())) return ''

  const hoy = new Date()
  const ayer = new Date()
  ayer.setDate(hoy.getDate() - 1)

  const key = getDayKey(fechaIso)
  if (key === getDayKey(hoy.toISOString())) return 'Hoy'
  if (key === getDayKey(ayer.toISOString())) return 'Ayer'
  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
}

function formatListTime(fechaIso) {
  if (!fechaIso) return ''
  const date = new Date(fechaIso)
  if (Number.isNaN(date.getTime())) return ''

  const hoy = new Date()
  const ayer = new Date()
  ayer.setDate(hoy.getDate() - 1)

  const key = getDayKey(fechaIso)
  if (key === getDayKey(hoy.toISOString())) return formatHora(fechaIso)
  if (key === getDayKey(ayer.toISOString())) return 'Ayer'
  return date.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit' })
}

function ordenarConversaciones(lista) {
  return [...lista].sort((a, b) => {
    const fechaA = a.ultimoMensaje?.fechaEnvio ? new Date(a.ultimoMensaje.fechaEnvio).getTime() : 0
    const fechaB = b.ultimoMensaje?.fechaEnvio ? new Date(b.ultimoMensaje.fechaEnvio).getTime() : 0
    if (fechaB !== fechaA) return fechaB - fechaA
    return (b.id ?? 0) - (a.id ?? 0)
  })
}

function ProfileBadges({ perfiles = [] }) {
  if (!perfiles.length) return null
  return perfiles.map((perfil) => {
    const esJugador = String(perfil).toUpperCase() === 'JUGADOR'
    return (
      <span
        key={perfil}
        className={`chat-role-badge ${esJugador ? 'chat-role-badge-jugador' : 'chat-role-badge-hincha'}`}
      >
        {esJugador ? 'Jugador' : 'Hincha'}
      </span>
    )
  })
}

// HU-GH-01: Chat individual en tiempo real entre hinchas y jugadores
export function ChatPage() {
  const { user } = useAuth()
  const toast = useToast()

  const [conversaciones, setConversaciones] = useState([])
  const [loadingList, setLoadingList] = useState(true)
  const [sinPerfilChat, setSinPerfilChat] = useState(false)
  const [errorList, setErrorList] = useState('')
  const [busqueda, setBusqueda] = useState('')

  const [activeId, setActiveId] = useState(null)
  const [mensajes, setMensajes] = useState([])
  const [loadingMensajes, setLoadingMensajes] = useState(false)
  const [errorMensajes, setErrorMensajes] = useState('')
  const [borrador, setBorrador] = useState('')
  const [enviando, setEnviando] = useState(false)

  const [correoDestino, setCorreoDestino] = useState('')
  const [correoError, setCorreoError] = useState('')
  const [iniciandoChat, setIniciandoChat] = useState(false)

  const [socketConectado, setSocketConectado] = useState(false)

  const socketRef = useRef(null)
  const activeIdRef = useRef(null)
  const currentUserIdRef = useRef(user?.id)
  const conversacionesIdsRef = useRef(new Set())
  const correoInputRef = useRef(null)
  const messagesEndRef = useRef(null)

  useEffect(() => {
    activeIdRef.current = activeId
  }, [activeId])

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
      setErrorList('')
      setConversaciones(ordenadas)
      setSinPerfilChat(false)
      if (seleccionarPrimera && !activeIdRef.current && ordenadas.length > 0) {
        setActiveId(ordenadas[0].id)
      }
    } catch (err) {
      if (err?.response?.status === 403) {
        setSinPerfilChat(true)
        setConversaciones([])
      } else {
        setErrorList(getApiErrorMessage(err, 'No se pudieron cargar tus conversaciones.'))
      }
    } finally {
      setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    chatService.listarConversaciones().then(
      (data) => {
        if (!active) return
        const ordenadas = ordenarConversaciones(Array.isArray(data) ? data : [])
        setErrorList('')
        setConversaciones(ordenadas)
        setSinPerfilChat(false)
        if (!activeIdRef.current && ordenadas.length > 0) {
          setActiveId(ordenadas[0].id)
        }
        setLoadingList(false)
      },
      (err) => {
        if (!active) return
        if (err?.response?.status === 403) {
          setSinPerfilChat(true)
          setConversaciones([])
        } else {
          setErrorList(getApiErrorMessage(err, 'No se pudieron cargar tus conversaciones.'))
        }
        setLoadingList(false)
      },
    )
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!activeId) return undefined
    let active = true

    chatService.listarMensajes(activeId).then(
      (data) => {
        if (!active) return
        const lista = Array.isArray(data) ? data : []
        setErrorMensajes('')
        setMensajes(lista)
        setLoadingMensajes(false)

        const hayNoLeidosDeOtro = lista.some(
          (m) => Number(m.remitenteId) !== Number(currentUserIdRef.current) && !m.leido,
        )
        if (hayNoLeidosDeOtro && socketRef.current?.connected) {
          socketRef.current.emit('marcar_leidos', { conversacionId: activeId })
        }
        setConversaciones((prev) =>
          prev.map((c) => (c.id === activeId ? { ...c, noLeidos: 0 } : c)),
        )
      },
      (err) => {
        if (!active) return
        if (err?.response?.status === 403) {
          setSinPerfilChat(true)
        } else {
          setErrorMensajes(getApiErrorMessage(err, 'No se pudo cargar el historial de mensajes.'))
        }
        setLoadingMensajes(false)
      },
    )

    return () => {
      active = false
    }
  }, [activeId])

  // Auto-scroll al final cuando llegan mensajes o cambia la conversación
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mensajes, activeId])

  // Conexión Socket.IO /chat (ACUERDOS 18.2)
  useEffect(() => {
    if (sinPerfilChat) return undefined

    const socket = chatService.conectarSocketChat()
    socketRef.current = socket

    const onConnect = () => {
      setSocketConectado(true)
      if (activeIdRef.current) {
        socket.emit('marcar_leidos', { conversacionId: activeIdRef.current })
      }
    }

    const onDisconnect = () => {
      setSocketConectado(false)
    }

    const onConnectError = () => {
      setSocketConectado(false)
    }

    const onMensajeNuevo = (mensaje) => {
      if (!mensaje?.id || !mensaje?.conversacionId) return

      const esActiva = Number(mensaje.conversacionId) === Number(activeIdRef.current)
      const esPropio = Number(mensaje.remitenteId) === Number(currentUserIdRef.current)

      if (esActiva) {
        setMensajes((prev) =>
          prev.some((item) => item.id === mensaje.id) ? prev : [...prev, mensaje],
        )
        if (!esPropio) {
          socket.emit('marcar_leidos', { conversacionId: mensaje.conversacionId })
        }
      }

      const existeEnLista = conversacionesIdsRef.current.has(mensaje.conversacionId)
      if (!existeEnLista) {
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
      } else if (Number(evento.conversacionId) === Number(activeIdRef.current)) {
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
    socket.on('mensaje_nuevo', onMensajeNuevo)
    socket.on('mensajes_leidos', onMensajesLeidos)
    socket.on('error_chat', onErrorChat)

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onConnectError)
      socket.off('mensaje_nuevo', onMensajeNuevo)
      socket.off('mensajes_leidos', onMensajesLeidos)
      socket.off('error_chat', onErrorChat)
      socket.disconnect()
      socketRef.current = null
      setSocketConectado(false)
    }
  }, [cargarConversaciones, sinPerfilChat, toast])

  const conversacionesFiltradas = useMemo(
    () =>
      conversaciones.filter((conv) =>
        matchesSearch(busqueda, conv.otroUsuario?.nombre, conv.otroUsuario?.correo),
      ),
    [conversaciones, busqueda],
  )

  const conversacionActiva = useMemo(
    () => conversaciones.find((c) => c.id === activeId) ?? null,
    [conversaciones, activeId],
  )

  const handleSelectConversacion = (conv) => {
    if (conv.id !== activeId) {
      setLoadingMensajes(true)
      setMensajes([])
    }
    setActiveId(conv.id)
    if (conv.noLeidos > 0 && socketRef.current?.connected) {
      socketRef.current.emit('marcar_leidos', { conversacionId: conv.id })
    }
    setConversaciones((prev) =>
      prev.map((item) => (item.id === conv.id ? { ...item, noLeidos: 0 } : item)),
    )
  }

  const handleEnviarMensaje = async (event) => {
    event.preventDefault()
    if (!conversacionActiva) return

    const contenido = borrador.trim()
    if (!contenido) return

    if (socketRef.current?.connected) {
      socketRef.current.emit('enviar_mensaje', {
        conversacionId: conversacionActiva.id,
        contenido,
      })
      setBorrador('')
      return
    }

    // Respaldo REST si el socket está temporalmente reconectando
    setEnviando(true)
    try {
      const enviado = await chatService.enviarMensajeRest(conversacionActiva.id, contenido)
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
      setBorrador('')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo enviar el mensaje.'))
    } finally {
      setEnviando(false)
    }
  }

  const handleIniciarConversacion = async (event) => {
    event.preventDefault()
    const correo = correoDestino.trim()
    const error = validateEmail(correo)
    setCorreoError(error)
    if (error) return

    setIniciandoChat(true)
    try {
      const conv = await chatService.iniciarConversacion(correo)
      setConversaciones((prev) => {
        const sinDuplicado = prev.filter((item) => item.id !== conv.id)
        return ordenarConversaciones([conv, ...sinDuplicado])
      })
      if (conv.id !== activeId) {
        setLoadingMensajes(true)
        setMensajes([])
      }
      setActiveId(conv.id)
      setCorreoDestino('')
      toast.success(`Conversación lista con ${conv.otroUsuario?.nombre || correo}.`)
    } catch (err) {
      if (err?.response?.status === 403) {
        setSinPerfilChat(true)
      }
      const msg = getApiErrorMessage(err, 'No se pudo iniciar la conversación.')
      setCorreoError(msg)
    } finally {
      setIniciandoChat(false)
    }
  }

  const handleNuevoChatClick = () => {
    correoInputRef.current?.focus()
    correoInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div className="chat-page">
      {sinPerfilChat && (
        <Alert type="info">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span>
              Para usar el chat necesitas tener activo un <strong>perfil de hincha</strong> o un{' '}
              <strong>perfil de jugador</strong>.
            </span>
            <Link to="/mi-perfil" className="btn btn-primary btn-sm">
              Activar mi perfil
            </Link>
          </div>
        </Alert>
      )}

      {errorList && <Alert type="error">{errorList}</Alert>}

      <div className="chat-layout">
        {/* Columna izquierda: Conversaciones */}
        <section className="chat-panel" aria-label="Conversaciones">
          <div className="chat-sidebar-header">
            <h2>Conversaciones</h2>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleNuevoChatClick}
              disabled={sinPerfilChat}
            >
              <Plus size={16} /> Nuevo chat
            </button>
          </div>

          <div className="chat-search-box">
            <Search size={16} className="chat-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="input"
              placeholder="Buscar conversación..."
              value={busqueda}
              onChange={(event) => setBusqueda(event.target.value)}
              aria-label="Buscar conversación"
            />
          </div>

          <div className="chat-list">
            {loadingList ? (
              <div className="chat-empty-thread">
                <Spinner size={22} label="Cargando chats..." />
              </div>
            ) : conversacionesFiltradas.length === 0 ? (
              <div className="chat-empty-thread">
                <MessageSquare size={32} aria-hidden="true" />
                <p>
                  {busqueda.trim()
                    ? 'No hay conversaciones que coincidan.'
                    : 'Aún no tienes conversaciones. Inicia un chat desde el panel derecho.'}
                </p>
              </div>
            ) : (
              conversacionesFiltradas.map((conv) => {
                const activa = conv.id === activeId
                return (
                  <button
                    key={conv.id}
                    type="button"
                    className={`chat-list-item ${activa ? 'chat-list-item-active' : ''}`}
                    onClick={() => handleSelectConversacion(conv)}
                  >
                    <Avatar name={conv.otroUsuario?.nombre || conv.otroUsuario?.correo} size={42} />
                    <div className="chat-list-body">
                      <div className="chat-list-row">
                        <div className="chat-list-name-wrap">
                          <span className="chat-list-name">
                            {conv.otroUsuario?.nombre || conv.otroUsuario?.correo}
                          </span>
                          <ProfileBadges perfiles={conv.otroUsuario?.perfiles} />
                        </div>
                        <span className="chat-list-time">
                          {formatListTime(conv.ultimoMensaje?.fechaEnvio)}
                        </span>
                      </div>

                      <div className="chat-list-row">
                        <span className="chat-list-preview">
                          {conv.ultimoMensaje?.contenido || 'Sin mensajes todavía'}
                        </span>
                        {conv.noLeidos > 0 && (
                          <span
                            className="chat-unread-badge"
                            aria-label={`${conv.noLeidos} mensajes sin leer`}
                          >
                            {conv.noLeidos}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </section>

        {/* Columna central: Conversación activa */}
        <section className="chat-panel chat-thread-panel" aria-label="Conversación activa">
          {conversacionActiva ? (
            <>
              <header className="chat-thread-header">
                <div className="chat-thread-user">
                  <Avatar
                    name={conversacionActiva.otroUsuario?.nombre || conversacionActiva.otroUsuario?.correo}
                    size={44}
                  />
                  <div className="chat-thread-user-info">
                    <div className="chat-thread-title">
                      <h2>
                        {conversacionActiva.otroUsuario?.nombre ||
                          conversacionActiva.otroUsuario?.correo}
                      </h2>
                      <ProfileBadges perfiles={conversacionActiva.otroUsuario?.perfiles} />
                    </div>
                    <span className="chat-socket-status">
                      <span
                        className={`chat-status-dot ${socketConectado ? '' : 'chat-status-dot-reconnecting'}`}
                        aria-hidden="true"
                      />
                      {socketConectado ? 'En línea' : 'Reconectando...'}
                    </span>
                  </div>
                </div>
              </header>

              <div className="chat-messages">
                {errorMensajes && <Alert type="error">{errorMensajes}</Alert>}

                {loadingMensajes ? (
                  <div className="chat-empty-thread">
                    <Spinner size={24} label="Cargando mensajes..." />
                  </div>
                ) : mensajes.length === 0 ? (
                  <div className="chat-empty-thread">
                    <MessageSquare size={36} aria-hidden="true" />
                    <p>Escribe el primer mensaje para comenzar la conversación.</p>
                  </div>
                ) : (
                  mensajes.map((msg, index) => {
                    const esPropio = Number(msg.remitenteId) === Number(user?.id)
                    const prevMsg = index > 0 ? mensajes[index - 1] : null
                    const mostrarFecha =
                      !prevMsg || getDayKey(prevMsg.fechaEnvio) !== getDayKey(msg.fechaEnvio)

                    return (
                      <div key={msg.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {mostrarFecha && (
                          <div className="chat-date-divider">
                            <span>{formatDayLabel(msg.fechaEnvio)}</span>
                          </div>
                        )}
                        <div
                          className={`chat-message-row ${esPropio ? 'chat-message-row-mine' : 'chat-message-row-theirs'}`}
                        >
                          {!esPropio && (
                            <Avatar
                              name={
                                conversacionActiva.otroUsuario?.nombre ||
                                conversacionActiva.otroUsuario?.correo
                              }
                              size={32}
                            />
                          )}
                          <div
                            className={`chat-bubble ${esPropio ? 'chat-bubble-mine' : 'chat-bubble-theirs'}`}
                          >
                            {msg.contenido}
                          </div>
                          <span className="chat-message-meta">
                            {formatHora(msg.fechaEnvio)}
                            {esPropio &&
                              (msg.leido ? (
                                <CheckCheck
                                  size={14}
                                  className="chat-read-check"
                                  aria-label="Leído"
                                />
                              ) : (
                                <Check size={14} aria-label="Enviado" />
                              ))}
                          </span>
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <form className="chat-composer" onSubmit={handleEnviarMensaje}>
                <input
                  type="text"
                  className="input"
                  placeholder="Escribe un mensaje..."
                  value={borrador}
                  onChange={(event) => setBorrador(event.target.value)}
                  maxLength={1000}
                  disabled={sinPerfilChat || enviando}
                  aria-label="Escribe un mensaje"
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={sinPerfilChat || enviando || !borrador.trim()}
                >
                  {enviando ? <Spinner size={16} /> : <Send size={16} />}
                  Enviar
                </button>
              </form>
            </>
          ) : (
            <div className="chat-empty-thread">
              <MessageSquare size={44} aria-hidden="true" />
              <h3>Selecciona una conversación</h3>
              <p>
                Elige un chat de la columna izquierda o inicia uno nuevo ingresando el correo de un
                hincha o jugador.
              </p>
            </div>
          )}
        </section>

        {/* Columna derecha: Iniciar conversación */}
        <aside className="chat-panel chat-new-panel" aria-label="Iniciar conversación">
          <h2>Iniciar conversación</h2>

          <form className="chat-new-form" onSubmit={handleIniciarConversacion} noValidate>
            <FormField
              label="Correo electrónico del destinatario"
              htmlFor="chat-correo-destino"
              required
              error={correoError}
            >
              <input
                ref={correoInputRef}
                id="chat-correo-destino"
                type="email"
                className="input"
                placeholder="juan.perez@ejemplo.com"
                value={correoDestino}
                onChange={(event) => {
                  setCorreoDestino(event.target.value)
                  if (correoError) setCorreoError('')
                }}
                disabled={sinPerfilChat || iniciandoChat}
              />
            </FormField>

            {conversacionActiva && (
              <div className="chat-active-preview">
                <Avatar
                  name={
                    conversacionActiva.otroUsuario?.nombre ||
                    conversacionActiva.otroUsuario?.correo
                  }
                  size={40}
                />
                <div className="chat-active-preview-info">
                  <strong>{conversacionActiva.otroUsuario?.nombre}</strong>
                  <span>{conversacionActiva.otroUsuario?.correo}</span>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
                    <ProfileBadges perfiles={conversacionActiva.otroUsuario?.perfiles} />
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={sinPerfilChat || iniciandoChat}
            >
              {iniciandoChat && <Spinner size={16} />}
              Iniciar chat
            </button>
          </form>

          <div className="chat-privacy-note">
            <Info size={18} aria-hidden="true" />
            <span>Las conversaciones son privadas entre dos personas.</span>
          </div>
        </aside>
      </div>
    </div>
  )
}
