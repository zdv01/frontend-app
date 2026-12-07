import { MessageSquare, Plus, Search } from 'lucide-react'
import { Avatar } from '../../../components/Avatar'
import { Spinner } from '../../../components/Spinner'
import { etiquetaListaFecha } from './chatFormat'

export function ProfileBadges({ perfiles = [] }) {
  if (!Array.isArray(perfiles) || perfiles.length === 0) return null

  return perfiles.map((perfil) => {
    const esJugador = String(perfil).toUpperCase() === 'JUGADOR'
    return (
      <span
        key={perfil}
        className={`chat-role-badge ${esJugador ? 'chat-role-badge--jugador' : 'chat-role-badge--hincha'}`}
      >
        {esJugador ? 'Jugador' : 'Hincha'}
      </span>
    )
  })
}

export function ConversationList({
  conversaciones,
  activaId,
  busqueda,
  onBusquedaChange,
  onSeleccionar,
  onNuevoChat,
  cargando,
  sinPerfilChat,
}) {
  return (
    <section className="chat-panel chat-panel--list" aria-label="Conversaciones">
      <div className="chat-list-header">
        <h2>Conversaciones</h2>
        <button
          type="button"
          className="btn btn-primary chat-new-btn"
          onClick={onNuevoChat}
          disabled={sinPerfilChat}
        >
          <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
          Nuevo chat
        </button>
      </div>

      <div className="chat-search-wrap">
        <div className="chat-search-field">
          <Search size={16} className="chat-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="chat-search-input"
            placeholder="Buscar conversación..."
            value={busqueda}
            onChange={(event) => onBusquedaChange(event.target.value)}
            aria-label="Buscar conversación"
          />
        </div>
      </div>

      <div className="chat-conv-list">
        {cargando ? (
          <div className="chat-empty-state">
            <Spinner size={22} label="Cargando chats..." />
          </div>
        ) : conversaciones.length === 0 ? (
          <div className="chat-empty-state">
            <MessageSquare size={32} aria-hidden="true" />
            <p>
              {busqueda.trim()
                ? 'No hay conversaciones que coincidan con tu búsqueda.'
                : 'Aún no tienes conversaciones. Inicia un chat desde el panel derecho.'}
            </p>
          </div>
        ) : (
          conversaciones.map((conv) => {
            const activa = conv.id === activaId
            const nombreVisible = conv.otroUsuario?.nombre || conv.otroUsuario?.correo || 'Usuario'
            const fechaEtiqueta = etiquetaListaFecha(conv.ultimoMensaje?.fechaEnvio)

            return (
              <button
                key={conv.id}
                type="button"
                className={`chat-conv-item ${activa ? 'chat-conv-item--active' : ''}`}
                onClick={() => onSeleccionar(conv)}
                aria-current={activa ? 'true' : undefined}
              >
                <Avatar name={nombreVisible} size={44} />

                <div className="chat-conv-content">
                  <div className="chat-conv-top">
                    <div className="chat-conv-identity">
                      <span className="chat-conv-name">{nombreVisible}</span>
                      <ProfileBadges perfiles={conv.otroUsuario?.perfiles} />
                    </div>
                    {fechaEtiqueta && <span className="chat-conv-time">{fechaEtiqueta}</span>}
                  </div>

                  <div className="chat-conv-bottom">
                    <span className="chat-conv-preview">
                      {conv.ultimoMensaje?.contenido || 'Sin mensajes aún'}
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
  )
}
