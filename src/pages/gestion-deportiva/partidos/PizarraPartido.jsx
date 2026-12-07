import { ArrowLeft } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Alert } from '../../../components/Alert'
import { Spinner } from '../../../components/Spinner'
import { seguimientoService } from '../../../services/gestion/seguimientoService'
import { getApiErrorMessage } from '../../../utils/apiError'
import { EstadoPartidoBadge } from './partidosUi'
import './PizarraPartido.css'

const ANCHO = 100
const ALTO = 60
const COLOR_LOCAL = '#2563eb'
const COLOR_VISITANTE = '#dc2626'
const SIN_DATOS_MS = 5000

const claveDe = (p) => (p.tipo === 'PELOTA' ? 'PELOTA' : `J-${p.jugadorId}`)

const iniciales = (nombre = '') =>
  nombre.split(' ').filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('')

function Cancha() {
  const linea = { fill: 'none', stroke: '#fff', strokeWidth: 0.4 }
  return (
    <g>
      <rect x="0" y="0" width={ANCHO} height={ALTO} fill="#2f8f4e" />
      <rect x="1" y="1" width={ANCHO - 2} height={ALTO - 2} {...linea} />
      <line x1="50" y1="1" x2="50" y2={ALTO - 1} {...linea} />
      <circle cx="50" cy={ALTO / 2} r="7" {...linea} />
      <circle cx="50" cy={ALTO / 2} r="0.6" fill="#fff" />
      <rect x="1" y="17" width="12" height="26" {...linea} />
      <rect x={ANCHO - 13} y="17" width="12" height="26" {...linea} />
      <rect x="1" y="25" width="4" height="10" {...linea} />
      <rect x={ANCHO - 5} y="25" width="4" height="10" {...linea} />
    </g>
  )
}

export function PizarraPartido() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [pizarra, setPizarra] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errorCarga, setErrorCarga] = useState('')
  const [errorSocket, setErrorSocket] = useState('')
  const [posiciones, setPosiciones] = useState(() => new Map())
  const [conectado, setConectado] = useState(false)
  const [ultimoFotograma, setUltimoFotograma] = useState(null)
  const [ahora, setAhora] = useState(() => Date.now())

  useEffect(() => {
    let activo = true
    let limpiar = () => {}
    seguimientoService
      .obtenerPizarra(id)
      .then((data) => {
        if (!activo) return
        setPizarra(data)
        // Estado inicial: solo lo que ya guardo el backend
        setPosiciones(new Map((data.ultimasPosiciones ?? []).map((p) => [claveDe(p), p])))
        setLoading(false)
        limpiar = seguimientoService.conectarSeguimiento(id, {
          onEstado: (estado) => setConectado(estado === 'conectado'),
          onError: (mensaje) => setErrorSocket(mensaje),
          onPosiciones: (fotograma) => {
            setErrorSocket('')
            setUltimoFotograma(Date.now())
            setPosiciones((actual) => {
              const siguiente = new Map(actual)
              fotograma.forEach((p) => siguiente.set(claveDe(p), p))
              return siguiente
            })
          },
        })
        if (!activo) limpiar()
      })
      .catch((error) => {
        if (!activo) return
        setErrorCarga(getApiErrorMessage(error, 'No se pudo cargar la pizarra.'))
        setLoading(false)
      })
    return () => {
      activo = false
      limpiar()
    }
  }, [id])

  // Reloj para detectar falta de fotogramas
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const jugadores = useMemo(() => {
    if (!pizarra) return new Map()
    const mapa = new Map()
    pizarra.equipoLocal.jugadores.forEach((j) => mapa.set(j.id, { ...j, local: true }))
    pizarra.equipoVisitante.jugadores.forEach((j) => mapa.set(j.id, { ...j, local: false }))
    return mapa
  }, [pizarra])

  if (loading) return <Spinner label="Cargando pizarra..." />
  if (errorCarga) {
    return (
      <div className="page-stack gd-skin">
        <Alert type="error">{errorCarga}</Alert>
        <button type="button" className="btn back-link" onClick={() => navigate(`/partidos/${id}`)}><ArrowLeft size={16} /> Volver al partido</button>
      </div>
    )
  }

  const { partido, equipoLocal, equipoVisitante } = pizarra
  const lista = [...posiciones.values()]
  const pelota = lista.find((p) => p.tipo === 'PELOTA')
  const fichas = lista.filter((p) => p.tipo === 'JUGADOR' && jugadores.has(p.jugadorId))

  let estado = { texto: 'En vivo', clase: 'vivo' }
  if (!conectado) estado = { texto: 'Desconectado', clase: 'off' }
  else if (lista.length === 0 || (ultimoFotograma && ahora - ultimoFotograma > SIN_DATOS_MS)) {
    estado = { texto: 'Esperando datos del simulador', clase: 'espera' }
  }

  return (
    <div className="page-stack gd-skin">
      <button type="button" className="btn back-link" onClick={() => navigate(`/partidos/${id}`)}><ArrowLeft size={16} /> Volver al partido</button>

      <section className="panel pizarra-header">
        <h2 className="section-title">{equipoLocal.nombre} vs {equipoVisitante.nombre}</h2>
        <EstadoPartidoBadge estado={partido.estado} />
        <span className={`pizarra-estado pizarra-estado-${estado.clase}`}>{estado.texto}</span>
      </section>

      {errorSocket && <Alert type="error">{errorSocket}</Alert>}

      <section className="panel pizarra-panel">
        <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} className="pizarra-svg" role="img" aria-label="Cancha con la posición de jugadores y pelota">
          <Cancha />
          {fichas.map((p) => {
            const j = jugadores.get(p.jugadorId)
            return (
              <g key={claveDe(p)} className="pizarra-ficha" style={{ transform: `translate(${(p.x / 100) * ANCHO}px, ${(p.y / 100) * ALTO}px)` }}>
                <title>{j.nombreCompleto}</title>
                <circle r="2.4" fill={j.local ? COLOR_LOCAL : COLOR_VISITANTE} stroke="#fff" strokeWidth="0.3" />
                <text textAnchor="middle" dy="0.9" fontSize="2" fill="#fff" fontWeight="700">{iniciales(j.nombreCompleto)}</text>
              </g>
            )
          })}
          {pelota && (
            <g className="pizarra-ficha" style={{ transform: `translate(${(pelota.x / 100) * ANCHO}px, ${(pelota.y / 100) * ALTO}px)` }}>
              <title>Pelota</title>
              <circle r="1.2" fill="#fff" stroke="#111" strokeWidth="0.3" />
            </g>
          )}
        </svg>
      </section>

      <section className="panel pizarra-leyenda">
        {[{ eq: equipoLocal, color: COLOR_LOCAL, rol: 'Local' }, { eq: equipoVisitante, color: COLOR_VISITANTE, rol: 'Visitante' }].map(({ eq, color, rol }) => (
          <div key={rol}>
            <h3><span className="pizarra-dot" style={{ background: color }} /> {eq.nombre} <span className="text-muted">({rol})</span></h3>
            <ul>
              {eq.jugadores.map((j) => <li key={j.id}>{j.nombreCompleto}</li>)}
            </ul>
          </div>
        ))}
      </section>
    </div>
  )
}
