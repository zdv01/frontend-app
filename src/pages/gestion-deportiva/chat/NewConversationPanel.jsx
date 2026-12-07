import { useMemo } from 'react'
import { Info } from 'lucide-react'
import { Alert } from '../../../components/Alert'
import { Avatar } from '../../../components/Avatar'
import { Spinner } from '../../../components/Spinner'
import { ProfileBadges } from './ConversationList'

export function NewConversationPanel({
  correo,
  onCorreoChange,
  onIniciar,
  error,
  cargando,
  sinPerfilChat,
  conversaciones,
  destinatarioResuelto,
  inputRef,
}) {
  const coincidenciaLocal = useMemo(() => {
    const limpio = correo.trim().toLowerCase()
    if (!limpio) return null
    return (
      conversaciones.find(
        (conv) => String(conv.otroUsuario?.correo || '').trim().toLowerCase() === limpio,
      ) ?? null
    )
  }, [conversaciones, correo])

  const previewUsuario = useMemo(() => {
    if (coincidenciaLocal?.otroUsuario) {
      return {
        usuario: coincidenciaLocal.otroUsuario,
        nota: 'Conversación existente — se retomará',
      }
    }
    const limpio = correo.trim().toLowerCase()
    if (
      destinatarioResuelto &&
      (!limpio || String(destinatarioResuelto.correo || '').trim().toLowerCase() === limpio)
    ) {
      return {
        usuario: destinatarioResuelto,
        nota: '',
      }
    }
    return null
  }, [coincidenciaLocal, correo, destinatarioResuelto])

  return (
    <aside className="chat-panel chat-panel--new" aria-label="Iniciar conversación">
      <h2 className="chat-new-title">Iniciar conversación</h2>

      <form className="chat-new-form" onSubmit={onIniciar} noValidate>
        <div className="field">
          <label htmlFor="chat-correo-destinatario">
            Correo electrónico del destinatario <span className="required">*</span>
          </label>
          <input
            ref={inputRef}
            id="chat-correo-destinatario"
            type="email"
            className="chat-new-input"
            placeholder="juan.perez@ejemplo.com"
            value={correo}
            onChange={(event) => onCorreoChange(event.target.value)}
            disabled={sinPerfilChat || cargando}
            autoComplete="email"
          />
        </div>

        {error && <Alert type="error">{error}</Alert>}

        {previewUsuario && (
          <div className="chat-recipient-card">
            <Avatar
              name={previewUsuario.usuario.nombre || previewUsuario.usuario.correo}
              size={46}
            />
            <div className="chat-recipient-info">
              <strong className="chat-recipient-name">
                {previewUsuario.usuario.nombre || previewUsuario.usuario.correo}
              </strong>
              <div className="chat-recipient-badges">
                <ProfileBadges perfiles={previewUsuario.usuario.perfiles} />
              </div>
              {previewUsuario.nota && (
                <span className="chat-recipient-note">{previewUsuario.nota}</span>
              )}
            </div>
          </div>
        )}

        <button
          type="submit"
          className="btn btn-primary chat-start-btn"
          disabled={sinPerfilChat || cargando}
        >
          {cargando && <Spinner size={16} />}
          Iniciar chat
        </button>
      </form>

      <div className="chat-privacy-box">
        <Info size={18} aria-hidden="true" />
        <span>Las conversaciones son privadas entre dos personas.</span>
      </div>
    </aside>
  )
}
