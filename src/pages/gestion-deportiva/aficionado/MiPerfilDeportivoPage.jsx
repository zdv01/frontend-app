import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Heart,
  MessageSquare,
  Shield,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { Alert } from '../../../components/Alert'
import { Avatar } from '../../../components/Avatar'
import { DetailRow } from '../../../components/DetailPanel'
import { FormField } from '../../../components/FormField'
import { Spinner } from '../../../components/Spinner'
import { useAuth } from '../../../hooks/useAuth'
import { useToast } from '../../../hooks/useToast'
import { aficionadoService } from '../../../services'
import { getApiErrorMessage, getApiFieldErrors } from '../../../utils/apiError'
import { hasErrors } from '../../../utils/validators'
import './aficionado.css'

const TIPOS_DOCUMENTO = ['CC', 'TI', 'CE', 'PASAPORTE']

function splitNombre(nombreCompleto = '') {
  const partes = nombreCompleto.trim().split(/\s+/).filter(Boolean)
  if (partes.length <= 1) return { nombres: partes[0] ?? '', apellidos: '' }
  const mitad = Math.ceil(partes.length / 2)
  return {
    nombres: partes.slice(0, mitad).join(' '),
    apellidos: partes.slice(mitad).join(' '),
  }
}

export function MiPerfilDeportivoPage() {
  const { user, can } = useAuth()
  const toast = useToast()
  const location = useLocation()

  const [notice, setNotice] = useState(location.state?.notice ?? '')
  const [warning, setWarning] = useState(location.state?.warning ?? '')

  const [perfiles, setPerfiles] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  // Formulario de Hincha (crear o actualizar)
  const [hinchaForm, setHinchaForm] = useState({ nombre: user?.name ?? '', telefono: '' })
  const [hinchaErrors, setHinchaErrors] = useState({})
  const [savingHincha, setSavingHincha] = useState(false)

  // Formulario de Jugador (crear/enlazar cuando no existe)
  const sugerido = splitNombre(user?.name ?? '')
  const [jugadorForm, setJugadorForm] = useState({
    tipoDocumento: 'CC',
    numeroDocumento: '',
    nombres: sugerido.nombres,
    apellidos: sugerido.apellidos,
    fechaNacimiento: '',
    telefono: '',
  })
  const [jugadorErrors, setJugadorErrors] = useState({})
  const [savingJugador, setSavingJugador] = useState(false)

  const aplicarPerfiles = useCallback(
    (data) => {
      setPerfiles(data)
      if (data?.hincha) {
        setHinchaForm({
          nombre: data.hincha.nombre ?? '',
          telefono: data.hincha.telefono ?? '',
        })
      } else {
        setHinchaForm((prev) => ({
          nombre: prev.nombre || user?.name || '',
          telefono: prev.telefono,
        }))
      }
    },
    [user?.name],
  )

  const cargarPerfiles = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const data = await aficionadoService.obtenerMisPerfiles()
      aplicarPerfiles(data)
    } catch (err) {
      setLoadError(getApiErrorMessage(err, 'No se pudieron cargar tus perfiles deportivos.'))
    } finally {
      setLoading(false)
    }
  }, [aplicarPerfiles])

  useEffect(() => {
    let active = true
    aficionadoService.obtenerMisPerfiles().then(
      (data) => {
        if (!active) return
        setLoadError('')
        aplicarPerfiles(data)
        setLoading(false)
      },
      (err) => {
        if (!active) return
        setLoadError(getApiErrorMessage(err, 'No se pudieron cargar tus perfiles deportivos.'))
        setLoading(false)
      },
    )
    return () => {
      active = false
    }
  }, [aplicarPerfiles])

  const handleHinchaChange = (event) => {
    const { name, value } = event.target
    setHinchaForm((prev) => ({ ...prev, [name]: value }))
    setHinchaErrors((prev) => ({ ...prev, [name]: '' }))
  }

  const handleJugadorChange = (event) => {
    const { name, value } = event.target
    setJugadorForm((prev) => ({ ...prev, [name]: value }))
    setJugadorErrors((prev) => ({ ...prev, [name]: '' }))
  }

  const handleSaveHincha = async (event) => {
    event.preventDefault()
    const nombre = hinchaForm.nombre.trim()
    const telefono = hinchaForm.telefono.trim()
    const errs = {}
    if (!nombre) errs.nombre = 'El nombre es obligatorio.'
    else if (nombre.length > 150) errs.nombre = 'El nombre admite máximo 150 caracteres.'
    if (telefono.length > 20) errs.telefono = 'El teléfono admite máximo 20 caracteres.'

    setHinchaErrors(errs)
    if (hasErrors(errs)) return

    setSavingHincha(true)
    try {
      const payload = { nombre, telefono: telefono || null }
      if (perfiles?.hincha) {
        await aficionadoService.actualizarPerfilHincha(payload)
        toast.success('Perfil de hincha actualizado correctamente.')
      } else {
        await aficionadoService.crearPerfilHincha(payload)
        toast.success('Perfil de hincha activado correctamente.')
      }
      await cargarPerfiles()
    } catch (err) {
      const fieldErrors = getApiFieldErrors(err)
      if (hasErrors(fieldErrors)) {
        setHinchaErrors(fieldErrors)
      } else {
        toast.error(getApiErrorMessage(err, 'No se pudo guardar tu perfil de hincha.'))
      }
    } finally {
      setSavingHincha(false)
    }
  }

  const handleCreateJugador = async (event) => {
    event.preventDefault()
    const errs = {}
    if (!TIPOS_DOCUMENTO.includes(jugadorForm.tipoDocumento)) {
      errs.tipoDocumento = 'Selecciona un tipo de documento válido.'
    }
    if (!jugadorForm.numeroDocumento.trim()) {
      errs.numeroDocumento = 'El número de documento es obligatorio.'
    } else if (jugadorForm.numeroDocumento.trim().length > 20) {
      errs.numeroDocumento = 'El documento admite máximo 20 caracteres.'
    }
    if (!jugadorForm.nombres.trim()) {
      errs.nombres = 'Los nombres son obligatorios.'
    } else if (jugadorForm.nombres.trim().length > 100) {
      errs.nombres = 'Los nombres admiten máximo 100 caracteres.'
    }
    if (!jugadorForm.apellidos.trim()) {
      errs.apellidos = 'Los apellidos son obligatorios.'
    } else if (jugadorForm.apellidos.trim().length > 100) {
      errs.apellidos = 'Los apellidos admiten máximo 100 caracteres.'
    }
    if (!jugadorForm.fechaNacimiento) {
      errs.fechaNacimiento = 'La fecha de nacimiento es obligatoria.'
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(jugadorForm.fechaNacimiento)) {
      errs.fechaNacimiento = 'Usa el formato yyyy-MM-dd.'
    } else if (jugadorForm.fechaNacimiento > new Date().toISOString().slice(0, 10)) {
      errs.fechaNacimiento = 'La fecha de nacimiento no puede ser futura.'
    }
    if (jugadorForm.telefono.trim().length > 20) {
      errs.telefono = 'El teléfono admite máximo 20 caracteres.'
    }

    setJugadorErrors(errs)
    if (hasErrors(errs)) return

    setSavingJugador(true)
    try {
      await aficionadoService.crearPerfilJugador({
        tipoDocumento: jugadorForm.tipoDocumento,
        numeroDocumento: jugadorForm.numeroDocumento.trim(),
        nombres: jugadorForm.nombres.trim(),
        apellidos: jugadorForm.apellidos.trim(),
        fechaNacimiento: jugadorForm.fechaNacimiento,
        telefono: jugadorForm.telefono.trim() || null,
      })
      toast.success('Perfil de jugador activado correctamente.')
      await cargarPerfiles()
    } catch (err) {
      const fieldErrors = getApiFieldErrors(err)
      if (hasErrors(fieldErrors)) {
        setJugadorErrors(fieldErrors)
      } else {
        toast.error(getApiErrorMessage(err, 'No se pudo activar tu perfil de jugador.'))
      }
    } finally {
      setSavingJugador(false)
    }
  }

  const tieneHincha = Boolean(perfiles?.hincha)
  const tieneJugador = Boolean(perfiles?.jugador)
  const tieneAmbos = tieneHincha && tieneJugador

  return (
    <div className="aficionado-page">
      {notice && (
        <Alert type="success" onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}

      {warning && (
        <Alert type="error" onClose={() => setWarning('')}>
          {warning}
        </Alert>
      )}

      {loadError && (
        <Alert type="error">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span>{loadError}</span>
            <button type="button" className="btn btn-sm" onClick={cargarPerfiles}>
              Reintentar
            </button>
          </div>
        </Alert>
      )}

      {/* Resumen de la cuenta base */}
      <section className="aficionado-summary-card" aria-label="Resumen de cuenta base">
        <div className="aficionado-summary-main">
          <Avatar name={user?.name} photo={user?.photo} size={56} online />
          <div className="aficionado-summary-info">
            <h2>{user?.name || 'Mi cuenta'}</h2>
            <div className="aficionado-summary-meta">
              <span>{perfiles?.correo || user?.email || '—'}</span>
              <span className="mono">ID usuario: {perfiles?.usuarioId ?? user?.id ?? '—'}</span>
            </div>
          </div>
        </div>

        <div className="aficionado-badges">
          {tieneAmbos && (
            <span className="perfil-badge perfil-badge-ambos">
              <Sparkles size={14} aria-hidden="true" />
              Ambos perfiles activos
            </span>
          )}
          <span
            className={`perfil-badge ${tieneHincha ? 'perfil-badge-hincha' : 'perfil-badge-muted'}`}
          >
            <Heart size={14} aria-hidden="true" />
            {tieneHincha ? 'Hincha activo' : 'Sin perfil Hincha'}
          </span>
          <span
            className={`perfil-badge ${tieneJugador ? 'perfil-badge-jugador' : 'perfil-badge-muted'}`}
          >
            <Award size={14} aria-hidden="true" />
            {tieneJugador ? 'Jugador activo' : 'Sin perfil Jugador'}
          </span>
        </div>
      </section>

      {tieneAmbos && (
        <Alert type="success">
          Tu cuenta cuenta con <strong>ambos perfiles activos (Hincha y Jugador)</strong>: puedes
          seguir equipos, chatear con otros usuarios y consultar tu información deportiva desde la
          misma sesión.
        </Alert>
      )}

      {loading ? (
        <div className="empty-state">
          <Spinner size={28} label="Cargando tus perfiles deportivos..." />
        </div>
      ) : (
        <div className="aficionado-profiles-grid">
          {/* Tarjeta 1: Perfil de Hincha (Aficionado) */}
          <section className="aficionado-card" aria-label="Perfil de Hincha">
            <div className="aficionado-card-header">
              <div className="aficionado-card-title">
                <span className="aficionado-card-icon" aria-hidden="true">
                  <Heart size={22} />
                </span>
                <div>
                  <h3>Perfil de Hincha</h3>
                  <p>Aficionado en SportManager</p>
                </div>
              </div>
              <span
                className={`perfil-badge ${tieneHincha ? 'perfil-badge-hincha' : 'perfil-badge-muted'}`}
              >
                {tieneHincha ? 'Activo' : 'Sin activar'}
              </span>
            </div>

            {tieneHincha ? (
              <>
                <dl className="detail-body">
                  <DetailRow label="ID Aficionado">
                    <span className="mono">#{perfiles.hincha.id}</span>
                  </DetailRow>
                  <DetailRow label="Nombre visible">{perfiles.hincha.nombre}</DetailRow>
                  <DetailRow label="Teléfono">{perfiles.hincha.telefono || 'Sin registrar'}</DetailRow>
                </dl>

                <div className="aficionado-actions">
                  {can('aficionados', 'listar') && (
                    <Link to="/mis-equipos" className="btn">
                      <Shield size={16} /> Mis equipos
                    </Link>
                  )}
                  {can('chat', 'listar') && (
                    <Link to="/chat" className="btn">
                      <MessageSquare size={16} /> Ir al chat
                    </Link>
                  )}
                </div>

                <div className="aficionado-divider" />
              </>
            ) : (
              <Alert type="info">
                Activa tu perfil de hincha para seguir tus equipos favoritos, chatear con otros
                aficionados o jugadores, comprar entradas y participar en apuestas.
              </Alert>
            )}

            <form className="aficionado-form" onSubmit={handleSaveHincha} noValidate>
              <FormField
                label="Nombre de aficionado"
                htmlFor="hincha-nombre"
                required
                error={hinchaErrors.nombre}
              >
                <input
                  id="hincha-nombre"
                  name="nombre"
                  className="input"
                  value={hinchaForm.nombre}
                  onChange={handleHinchaChange}
                  maxLength={150}
                />
              </FormField>

              <FormField
                label="Teléfono (opcional)"
                htmlFor="hincha-telefono"
                error={hinchaErrors.telefono}
              >
                <input
                  id="hincha-telefono"
                  name="telefono"
                  type="tel"
                  className="input"
                  value={hinchaForm.telefono}
                  onChange={handleHinchaChange}
                  maxLength={20}
                  placeholder="Ej. 3001234567"
                />
              </FormField>

              <div className="aficionado-actions">
                <button type="submit" className="btn btn-primary" disabled={savingHincha}>
                  {savingHincha ? <Spinner size={16} /> : <CheckCircle2 size={16} />}
                  {tieneHincha ? 'Actualizar perfil de hincha' : 'Activar perfil de hincha'}
                </button>
              </div>
            </form>
          </section>

          {/* Tarjeta 2: Perfil de Jugador */}
          <section className="aficionado-card" aria-label="Perfil de Jugador">
            <div className="aficionado-card-header">
              <div className="aficionado-card-title">
                <span className="aficionado-card-icon aficionado-card-icon-accent" aria-hidden="true">
                  <Award size={22} />
                </span>
                <div>
                  <h3>Perfil de Jugador</h3>
                  <p>Ficha deportiva vinculada a tu cuenta</p>
                </div>
              </div>
              <span
                className={`perfil-badge ${tieneJugador ? 'perfil-badge-jugador' : 'perfil-badge-muted'}`}
              >
                {tieneJugador ? 'Activo' : 'Sin activar'}
              </span>
            </div>

            {tieneJugador ? (
              <>
                <dl className="detail-body">
                  <DetailRow label="ID Jugador">
                    <span className="mono">#{perfiles.jugador.id}</span>
                  </DetailRow>
                  <DetailRow label="Nombre completo">{perfiles.jugador.nombreCompleto}</DetailRow>
                  <DetailRow label="Documento">
                    {perfiles.jugador.tipoDocumento} {perfiles.jugador.numeroDocumento}
                  </DetailRow>
                </dl>

                <div className="aficionado-actions">
                  {can('jugadores', 'ver') && (
                    <Link
                      to={`/jugadores/${perfiles.jugador.id}/perfil`}
                      className="btn btn-primary"
                    >
                      <ExternalLink size={16} /> Ver mi perfil deportivo
                    </Link>
                  )}
                  {can('chat', 'listar') && (
                    <Link to="/chat" className="btn">
                      <MessageSquare size={16} /> Ir al chat
                    </Link>
                  )}
                </div>
              </>
            ) : (
              <>
                <Alert type="info">
                  Si ya estás registrado como jugador por un administrador, ingresa el mismo tipo y
                  número de documento para enlazar automáticamente tu ficha a esta cuenta.
                </Alert>

                <form className="aficionado-form" onSubmit={handleCreateJugador} noValidate>
                  <div className="aficionado-form-grid">
                    <FormField
                      label="Tipo de documento"
                      htmlFor="jugador-tipo-doc"
                      required
                      error={jugadorErrors.tipoDocumento}
                    >
                      <select
                        id="jugador-tipo-doc"
                        name="tipoDocumento"
                        className="input"
                        value={jugadorForm.tipoDocumento}
                        onChange={handleJugadorChange}
                      >
                        {TIPOS_DOCUMENTO.map((tipo) => (
                          <option key={tipo} value={tipo}>
                            {tipo}
                          </option>
                        ))}
                      </select>
                    </FormField>

                    <FormField
                      label="Número de documento"
                      htmlFor="jugador-num-doc"
                      required
                      error={jugadorErrors.numeroDocumento}
                    >
                      <input
                        id="jugador-num-doc"
                        name="numeroDocumento"
                        className="input"
                        value={jugadorForm.numeroDocumento}
                        onChange={handleJugadorChange}
                        maxLength={20}
                      />
                    </FormField>
                  </div>

                  <div className="aficionado-form-grid">
                    <FormField
                      label="Nombres"
                      htmlFor="jugador-nombres"
                      required
                      error={jugadorErrors.nombres}
                    >
                      <input
                        id="jugador-nombres"
                        name="nombres"
                        className="input"
                        value={jugadorForm.nombres}
                        onChange={handleJugadorChange}
                        maxLength={100}
                      />
                    </FormField>

                    <FormField
                      label="Apellidos"
                      htmlFor="jugador-apellidos"
                      required
                      error={jugadorErrors.apellidos}
                    >
                      <input
                        id="jugador-apellidos"
                        name="apellidos"
                        className="input"
                        value={jugadorForm.apellidos}
                        onChange={handleJugadorChange}
                        maxLength={100}
                      />
                    </FormField>
                  </div>

                  <div className="aficionado-form-grid">
                    <FormField
                      label="Fecha de nacimiento"
                      htmlFor="jugador-fecha-nac"
                      required
                      error={jugadorErrors.fechaNacimiento}
                    >
                      <input
                        id="jugador-fecha-nac"
                        name="fechaNacimiento"
                        type="date"
                        className="input"
                        value={jugadorForm.fechaNacimiento}
                        onChange={handleJugadorChange}
                      />
                    </FormField>

                    <FormField
                      label="Teléfono (opcional)"
                      htmlFor="jugador-telefono"
                      error={jugadorErrors.telefono}
                    >
                      <input
                        id="jugador-telefono"
                        name="telefono"
                        type="tel"
                        className="input"
                        value={jugadorForm.telefono}
                        onChange={handleJugadorChange}
                        maxLength={20}
                        placeholder="Ej. 3001234567"
                      />
                    </FormField>
                  </div>

                  <div className="aficionado-actions">
                    <button type="submit" className="btn btn-primary" disabled={savingJugador}>
                      {savingJugador ? <Spinner size={16} /> : <UserRound size={16} />}
                      Activar / enlazar perfil de jugador
                    </button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
