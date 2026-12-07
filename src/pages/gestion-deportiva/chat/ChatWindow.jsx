import { useEffect, useRef } from 'react'
import { ArrowLeft, Check, CheckCheck, MessageSquare, Send } from 'lucide-react'
import { Alert } from '../../../components/Alert'
import { Avatar } from '../../../components/Avatar'
import { Spinner } from '../../../components/Spinner'
import { ProfileBadges } from './ConversationList'
import { claveDia, etiquetaSeparadorDia, formatearHora } from './chatFormat'

const SOCKET_STATUS_META = {
  conectado: { label: 'En línea', dotClass: 'chat-status-dot--online' },
  reconectando: { label: 'Reconectando...', dotClass: 'chat-status-dot--reconnecting' },
  desconectado: { label: 'Sin conexión', dotClass: 'chat-status-dot--offline' },
}

export function ChatWindow({
  conversacion,
  mensajes,
  currentUserId,
  socketEstado,
  cargandoMensajes,
  errorMensajes,
  texto,
  onTextoChange,
  onEnviar,
  enviando,
  sinPerfilChat,
  onVolverLista,
}) {
  const messagesEndRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mensajes, conversacion?.id])

  const statusMeta = SOCKET_STATUS_META[socketEstado] ?? SOCKET_STATUS_META.desconectado

  if (!conversacion) {
    return (
      <section className="chat-panel chat-panel--window" aria-label="Conversación activa">
        <div className="chat-empty-state chat-empty-state--window">
          <div className="chat-empty-icon">
            <MessageSquare size={36} aria-hidden="true" />
          </div>
          <h3>Chat de hinchas y jugadores</h3>
          <p>
            Selecciona una conversación o inicia un chat con el correo de otro hincha o jugador.
          </p>
        </div>
      </section>
    )
  }

  const otroUsuario = conversacion.otroUsuario ?? {}
  const nombreDestinatario = otroUsuario.nombre || otroUsuario.correo || 'Usuario'

  return (
    <section className="chat-panel chat-panel--window" aria-label="Conversación activa">
      <header className="chat-window-header">
        <button
          type="button"
          className="chat-back-btn"
          onClick={onVolverLista}
          aria-label="Volver a conversaciones"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Conversaciones
        </button>

        <div className="chat-window-user">
          <Avatar name={nombreDestinatario} size={46} />
          <div className="chat-window-user-meta">
            <div className="chat-window-user-title">
              <h2>{nombreDestinatario}</h2>
              <ProfileBadges perfiles={otroUsuario.perfiles} />
            </div>
            <span className="chat-socket-status">
              <span className={`chat-status-dot ${statusMeta.dotClass}`} aria-hidden="true" />
              {statusMeta.label}
            </span>
          </div>
        </div>
      </header>

      <div className="chat-messages">
        {errorMensajes && <Alert type="error">{errorMensajes}</Alert>}

        {cargandoMensajes ? (
          <div className="chat-empty-state">
            <Spinner size={24} label="Cargando mensajes..." />
          </div>
        ) : mensajes.length === 0 ? (
          <div className="chat-empty-state">
            <MessageSquare size={34} aria-hidden="true" />
            <p>Aún no hay mensajes. Escribe el primero para comenzar la conversación.</p>
          </div>
        ) : (
          mensajes.map((msg, index) => {
            const esPropio = Number(msg.remitenteId) === Number(currentUserId)
            const anterior = index > 0 ? mensajes[index - 1] : null
            const mostrarSeparador =
              !anterior || claveDia(anterior.fechaEnvio) !== claveDia(msg.fechaEnvio)

            return (
              <div key={msg.id} className="chat-message-group">
                {mostrarSeparador && (
                  <div className="chat-day-divider">
                    <span>{etiquetaSeparadorDia(msg.fechaEnvio)}</span>
                  </div>
                )}

                <div
                  className={`chat-message-row ${esPropio ? 'chat-message-row--mine' : 'chat-message-row--theirs'}`}
                >
                  {!esPropio && <Avatar name={nombreDestinatario} size={32} />}

                  <div
                    className={`chat-bubble ${esPropio ? 'chat-bubble--mine' : 'chat-bubble--theirs'}`}
                  >
                    {msg.contenido}
                  </div>

                  <span className="chat-message-meta">
                    <span>{formatearHora(msg.fechaEnvio)}</span>
                    {esPropio &&
                      (msg.leido ? (
                        <CheckCheck
                          size={15}
                          className="chat-read-check"
                          aria-label="Leído"
                        />
                      ) : (
                        <Check
                          size={15}
                          className="chat-sent-check"
                          aria-label="Enviado"
                        />
                      ))}
                  </span>
                </div>
              </div>
            )
          })
        )}

        <div ref={messagesEndRef} />
      </div>

      <form className="chat-composer" onSubmit={onEnviar}>
        <input
          type="text"
          className="chat-composer-input"
          placeholder="Escribe un mensaje..."
          value={texto}
          onChange={(event) => onTextoChange(event.target.value)}
          maxLength={1000}
          disabled={sinPerfilChat || enviando}
          aria-label="Escribe un mensaje"
        />
        <button
          type="submit"
          className="btn btn-primary chat-send-btn"
          disabled={sinPerfilChat || enviando || !texto.trim()}
        >
          {enviando ? <Spinner size={16} /> : <Send size={16} aria-hidden="true" />}
          Enviar
        </button>
      </form>
    </section>
  )
}
