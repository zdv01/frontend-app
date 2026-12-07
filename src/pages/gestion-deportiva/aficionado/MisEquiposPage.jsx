import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Calendar, Check, Heart, HeartOff, MapPin, Plus, Search, Shield } from 'lucide-react'
import { Alert } from '../../../components/Alert'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { DataTable } from '../../../components/DataTable'
import { Spinner } from '../../../components/Spinner'
import { useToast } from '../../../hooks/useToast'
import { aficionadoService } from '../../../services'
import { getApiErrorMessage } from '../../../utils/apiError'
import { formatDateTime, matchesSearch } from '../../../utils/format'
import './aficionado.css'

// HU-GE-05: Equipos de interés del aficionado
export function MisEquiposPage() {
  const toast = useToast()

  const [misEquipos, setMisEquipos] = useState([])
  const [disponibles, setDisponibles] = useState([])
  const [loading, setLoading] = useState(true)
  const [sinPerfilHincha, setSinPerfilHincha] = useState(false)
  const [errorMisEquipos, setErrorMisEquipos] = useState('')
  const [errorDisponibles, setErrorDisponibles] = useState('')

  const [busqueda, setBusqueda] = useState('')
  const [siguiendoId, setSiguiendoId] = useState(null)
  const [equipoARetirar, setEquipoARetirar] = useState(null)
  const [retirando, setRetirando] = useState(false)

  const aplicarResultadoCarga = useCallback((resMisEquipos, resDisponibles) => {
    if (resMisEquipos.status === 'fulfilled') {
      setSinPerfilHincha(false)
      setErrorMisEquipos('')
      setMisEquipos(Array.isArray(resMisEquipos.value) ? resMisEquipos.value : [])
    } else {
      const err = resMisEquipos.reason
      if (err?.response?.status === 403) {
        setSinPerfilHincha(true)
        setErrorMisEquipos('')
        setMisEquipos([])
      } else {
        setSinPerfilHincha(false)
        setErrorMisEquipos(getApiErrorMessage(err, 'No se pudieron cargar los equipos que sigues.'))
      }
    }

    if (resDisponibles.status === 'fulfilled') {
      setErrorDisponibles('')
      setDisponibles(Array.isArray(resDisponibles.value) ? resDisponibles.value : [])
    } else {
      setErrorDisponibles(
        getApiErrorMessage(resDisponibles.reason, 'No se pudieron cargar los equipos disponibles.'),
      )
    }

    setLoading(false)
  }, [])

  const cargarDatos = useCallback(async () => {
    setLoading(true)
    const [resMisEquipos, resDisponibles] = await Promise.allSettled([
      aficionadoService.listarMisEquipos(),
      aficionadoService.listarEquiposDisponibles(),
    ])
    aplicarResultadoCarga(resMisEquipos, resDisponibles)
  }, [aplicarResultadoCarga])

  useEffect(() => {
    let active = true
    Promise.allSettled([
      aficionadoService.listarMisEquipos(),
      aficionadoService.listarEquiposDisponibles(),
    ]).then(([resMisEquipos, resDisponibles]) => {
      if (!active) return
      aplicarResultadoCarga(resMisEquipos, resDisponibles)
    })
    return () => {
      active = false
    }
  }, [aplicarResultadoCarga])

  const idsSeguidos = useMemo(
    () => new Set(misEquipos.map((item) => item.equipo?.id).filter(Boolean)),
    [misEquipos],
  )

  const equiposFiltrados = useMemo(
    () =>
      disponibles.filter((equipo) =>
        matchesSearch(busqueda, equipo.nombre, equipo.ciudad, equipo.descripcion),
      ),
    [disponibles, busqueda],
  )

  const handleSeguir = async (equipo) => {
    setSiguiendoId(equipo.id)
    try {
      await aficionadoService.agregarEquipoInteres(equipo.id)
      toast.success(`Ahora sigues a ${equipo.nombre}.`)
      await cargarDatos()
    } catch (err) {
      if (err?.response?.status === 403) {
        setSinPerfilHincha(true)
      }
      toast.error(getApiErrorMessage(err, 'No se pudo agregar el equipo a tus favoritos.'))
    } finally {
      setSiguiendoId(null)
    }
  }

  const handleConfirmRetirar = async () => {
    if (!equipoARetirar) return
    setRetirando(true)
    try {
      const response = await aficionadoService.retirarEquipoInteres(equipoARetirar.equipo.id)
      toast.success(
        response?.mensaje || `Ya no sigues a ${equipoARetirar.equipo.nombre}.`,
      )
      setEquipoARetirar(null)
      await cargarDatos()
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo retirar el equipo de tus favoritos.'))
    } finally {
      setRetirando(false)
    }
  }

  const columnsMisEquipos = [
    {
      key: 'equipo',
      label: 'Equipo',
      render: (row) => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
          <Shield size={16} style={{ color: 'var(--primary)' }} aria-hidden="true" />
          {row.equipo?.nombre ?? '—'}
        </span>
      ),
    },
    {
      key: 'fechaAsociacion',
      label: 'Siguiendo desde',
      sortable: true,
      render: (row) => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Calendar size={14} className="text-muted" aria-hidden="true" />
          {formatDateTime(row.fechaAsociacion)}
        </span>
      ),
    },
    {
      key: 'acciones',
      label: 'Acción',
      render: (row) => (
        <button
          type="button"
          className="btn btn-sm btn-danger"
          onClick={() => setEquipoARetirar(row)}
        >
          <HeartOff size={15} /> Dejar de seguir
        </button>
      ),
    },
  ]

  return (
    <div className="aficionado-page">
      {sinPerfilHincha && (
        <Alert type="info">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span>
              Aún no tienes activo tu <strong>perfil de hincha</strong>. Actívalo para seguir tus
              equipos de interés y recibir notificaciones de sus partidos.
            </span>
            <Link to="/mi-perfil" className="btn btn-primary btn-sm">
              Completar mi perfil de hincha
            </Link>
          </div>
        </Alert>
      )}

      {/* Sección 1: Equipos que sigo */}
      <section className="equipos-section" aria-label="Equipos que sigo">
        <div className="equipos-section-header">
          <div>
            <h2>Equipos que sigo</h2>
            <p>
              {misEquipos.length === 1
                ? 'Sigues 1 equipo actualmente.'
                : `Sigues ${misEquipos.length} equipos actualmente.`}
            </p>
          </div>
          <span className="perfil-badge perfil-badge-hincha">
            <Heart size={14} aria-hidden="true" /> {misEquipos.length} favoritos
          </span>
        </div>

        {errorMisEquipos && <Alert type="error">{errorMisEquipos}</Alert>}

        <DataTable
          columns={columnsMisEquipos}
          rows={misEquipos}
          loading={loading}
          error={errorMisEquipos}
          onRetry={cargarDatos}
          emptyMessage={
            sinPerfilHincha
              ? 'Activa tu perfil de hincha en Mi perfil para seguir equipos.'
              : 'Todavía no sigues ningún equipo. Explora los equipos disponibles abajo.'
          }
        />
      </section>

      {/* Sección 2: Equipos disponibles */}
      <section className="equipos-section" aria-label="Equipos disponibles">
        <div className="equipos-section-header">
          <div>
            <h2>Equipos disponibles</h2>
            <p>Explora los equipos activos de la plataforma y agrégalos a tu lista de interés.</p>
          </div>

          <div className="equipos-search">
            <Search size={16} className="equipos-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="input"
              placeholder="Buscar por nombre o ciudad..."
              value={busqueda}
              onChange={(event) => setBusqueda(event.target.value)}
              aria-label="Buscar equipos disponibles"
            />
          </div>
        </div>

        {errorDisponibles && <Alert type="error">{errorDisponibles}</Alert>}

        {loading ? (
          <div className="empty-state">
            <Spinner size={24} label="Cargando equipos disponibles..." />
          </div>
        ) : equiposFiltrados.length === 0 ? (
          <div className="empty-state">
            <Shield size={36} className="empty-state-icon" aria-hidden="true" />
            <p className="text-muted">
              {busqueda.trim()
                ? 'No se encontraron equipos que coincidan con tu búsqueda.'
                : 'No hay equipos activos disponibles por el momento.'}
            </p>
          </div>
        ) : (
          <div className="equipos-grid">
            {equiposFiltrados.map((equipo) => {
              const yaSeguido = idsSeguidos.has(equipo.id)
              const procesando = siguiendoId === equipo.id

              return (
                <article
                  key={equipo.id}
                  className={`equipo-card ${yaSeguido ? 'equipo-card-followed' : ''}`}
                >
                  <div>
                    <div className="equipo-card-top">
                      <h3 className="equipo-card-title">{equipo.nombre}</h3>
                      {yaSeguido && (
                        <span className="perfil-badge perfil-badge-hincha">
                          <Check size={12} aria-hidden="true" /> Siguiendo
                        </span>
                      )}
                    </div>
                    <div className="equipo-card-meta">
                      {equipo.ciudad && (
                        <span>
                          <MapPin size={13} aria-hidden="true" /> {equipo.ciudad}
                        </span>
                      )}
                      {equipo.descripcion && <span>{equipo.descripcion}</span>}
                    </div>
                  </div>

                  <div>
                    {yaSeguido ? (
                      <button type="button" className="btn btn-sm" disabled>
                        <Check size={15} /> Siguiendo
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={sinPerfilHincha || procesando}
                        onClick={() => handleSeguir(equipo)}
                      >
                        {procesando ? <Spinner size={14} /> : <Plus size={15} />}
                        Seguir
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {equipoARetirar && (
        <ConfirmDialog
          title="Dejar de seguir equipo"
          message={
            <>
              ¿Seguro que deseas dejar de seguir a{' '}
              <strong>{equipoARetirar.equipo?.nombre}</strong>? Podrás volver a seguirlo cuando
              quieras.
            </>
          }
          confirmLabel="Dejar de seguir"
          loading={retirando}
          onConfirm={handleConfirmRetirar}
          onCancel={() => setEquipoARetirar(null)}
        />
      )}
    </div>
  )
}
