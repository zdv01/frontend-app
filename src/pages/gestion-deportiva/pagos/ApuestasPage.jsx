import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../../../components/Alert'
import { DataTable } from '../../../components/DataTable'
import { FormField } from '../../../components/FormField'
import { Spinner } from '../../../components/Spinner'
import { useAsyncData } from '../../../hooks/useAsyncData'
import { useAuth } from '../../../hooks/useAuth'
import { useToast } from '../../../hooks/useToast'
import { apuestasService, pagosService } from '../../../services'
import { partidosService } from '../../../services/gestion/partidosService'
import { getApiErrorMessage } from '../../../utils/apiError'
import { formatDateTime } from '../../../utils/format'
import { dinero, estadoLabel, nombrePartido } from './pagosUtils'
import './pagos.css'

const CUOTAS_INICIALES = { cuotaLocal: '1.85', cuotaEmpate: '3.20', cuotaVisitante: '4.10', apuestasAbiertas: true }

function MetodoPagoSelect({ metodos, value, onChange, id = 'metodoPagoId' }) {
  return (
    <FormField label="Método de pago" htmlFor={id} required>
      <select id={id} className="input" value={value} onChange={(event) => onChange(event.target.value)} required>
        <option value="">Selecciona un método</option>
        {metodos.map((metodo) => (
          <option key={metodo.id} value={metodo.id}>
            {metodo.alias} · {metodo.metodoPago?.nombre}
          </option>
        ))}
      </select>
    </FormField>
  )
}

function TarjetaApuesta({ disponible, metodos, onCreated }) {
  const toast = useToast()
  const { partido, cuotas } = disponible
  const [seleccion, setSeleccion] = useState('LOCAL')
  const [valor, setValor] = useState('')
  const [metodoPagoId, setMetodoPagoId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const cuota = {
    LOCAL: cuotas.cuotaLocal,
    EMPATE: cuotas.cuotaEmpate,
    VISITANTE: cuotas.cuotaVisitante,
  }[seleccion]

  const guardar = async (event) => {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      await apuestasService.crear({
        partidoId: Number(partido.id),
        seleccion,
        valor: Number(valor),
        metodoPagoId: Number(metodoPagoId),
      })
      toast.success('Apuesta registrada correctamente.')
      setValor('')
      onCreated()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'No se pudo registrar la apuesta.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="panel pagos-card">
      <div className="pagos-card-heading">
        <div>
          <h2>{nombrePartido(partido)}</h2>
          <p className="text-muted">{formatDateTime(partido.fechaHora)}</p>
        </div>
        <span className="badge badge-success">Apuestas abiertas</span>
      </div>
      <div className="pagos-odds" aria-label="Cuotas disponibles">
        <div><span>Local</span><strong>{cuotas.cuotaLocal}</strong></div>
        <div><span>Empate</span><strong>{cuotas.cuotaEmpate}</strong></div>
        <div><span>Visitante</span><strong>{cuotas.cuotaVisitante}</strong></div>
      </div>
      <form className="pagos-form" onSubmit={guardar}>
        <FormField label="Tu pronóstico" htmlFor={`seleccion-${partido.id}`} required>
          <select id={`seleccion-${partido.id}`} className="input" value={seleccion} onChange={(event) => setSeleccion(event.target.value)}>
            <option value="LOCAL">{partido.equipoLocal.nombre} gana</option>
            <option value="EMPATE">Empate</option>
            <option value="VISITANTE">{partido.equipoVisitante.nombre} gana</option>
          </select>
        </FormField>
        <FormField label="Valor (COP)" htmlFor={`valor-${partido.id}`} required hint={`Ganancia potencial: ${dinero(Number(valor || 0) * cuota)}`}>
          <input id={`valor-${partido.id}`} className="input" type="number" min="1000" max="1000000" step="100" value={valor} onChange={(event) => setValor(event.target.value)} required />
        </FormField>
        <MetodoPagoSelect metodos={metodos} value={metodoPagoId} onChange={setMetodoPagoId} id={`metodo-${partido.id}`} />
        {error && <Alert type="error">{error}</Alert>}
        <button className="btn btn-primary" type="submit" disabled={saving || !metodoPagoId}>
          {saving ? 'Registrando…' : 'Registrar apuesta'}
        </button>
      </form>
    </article>
  )
}

function AdministracionApuestas() {
  const toast = useToast()
  const cargarPartidos = useCallback(() => partidosService.list(), [])
  const cargarDisponibles = useCallback(() => apuestasService.partidosDisponibles(), [])
  const partidos = useAsyncData(cargarPartidos)
  const disponibles = useAsyncData(cargarDisponibles)
  const listaPartidos = partidos.data ?? []
  const partidosProgramados = listaPartidos.filter((item) => item.estado === 'PROGRAMADO')
  const [partidoCuotasSeleccionado, setPartidoCuotasSeleccionado] = useState('')
  const [partidoLiquidacionSeleccionado, setPartidoLiquidacionSeleccionado] = useState('')
  const partidoId = partidoCuotasSeleccionado || String(partidosProgramados[0]?.id ?? '')
  const partidoLiquidacionId = partidoLiquidacionSeleccionado || String(listaPartidos[0]?.id ?? '')
  const cuotaExistente = (disponibles.data ?? []).find((item) => String(item.partido.id) === partidoId)?.cuotas
  const [edicionesCuotas, setEdicionesCuotas] = useState({})
  const cuotas = edicionesCuotas[partidoId] ?? cuotaExistente ?? CUOTAS_INICIALES
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const cargarApuestas = useCallback(
    () => (partidoLiquidacionId ? apuestasService.porPartido(partidoLiquidacionId) : Promise.resolve([])),
    [partidoLiquidacionId],
  )
  const apuestas = useAsyncData(cargarApuestas)

  const guardarCuotas = async (event) => {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      await apuestasService.guardarCuotas(Number(partidoId), {
        cuotaLocal: Number(cuotas.cuotaLocal),
        cuotaEmpate: Number(cuotas.cuotaEmpate),
        cuotaVisitante: Number(cuotas.cuotaVisitante),
        apuestasAbiertas: cuotas.apuestasAbiertas,
      })
      toast.success('Cuotas actualizadas.')
      disponibles.reload()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'No se pudieron guardar las cuotas.'))
    } finally {
      setSaving(false)
    }
  }

  const liquidar = async () => {
    setError('')
    setSaving(true)
    try {
      const resultado = await apuestasService.liquidar(Number(partidoLiquidacionId))
      toast.success(`Liquidación completada: ${resultado.liquidadas} apuestas procesadas.`)
      apuestas.reload()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'No se pudo liquidar el partido.'))
    } finally {
      setSaving(false)
    }
  }

  const apuestasColumns = [
    { key: 'id', label: 'ID', sortable: true },
    { key: 'seleccion', label: 'Selección', sortable: true },
    { key: 'valor', label: 'Valor', sortable: true, render: (row) => dinero(row.valor) },
    { key: 'cuota', label: 'Cuota', sortable: true },
    { key: 'estado', label: 'Estado', sortable: true, render: (row) => estadoLabel(row.estado) },
  ]

  return (
    <section className="panel pagos-admin">
      <div className="section-heading">
        <div><h2>Administrar apuestas</h2><p className="text-muted">Configura las cuotas y liquida las apuestas al finalizar el partido.</p></div>
      </div>
      {error && <Alert type="error">{error}</Alert>}
      {partidos.error && <Alert type="error">No se pudieron cargar los partidos para administración.</Alert>}
      <form className="pagos-admin-form" onSubmit={guardarCuotas}>
        <FormField label="Partido para cuotas" htmlFor="partido-cuotas" required>
          <select id="partido-cuotas" className="input" value={partidoId} onChange={(event) => setPartidoCuotasSeleccionado(event.target.value)} required>
            <option value="">Selecciona un partido</option>
            {partidosProgramados.map((item) => <option key={item.id} value={item.id}>{nombrePartido(item)}</option>)}
          </select>
        </FormField>
        {['cuotaLocal', 'cuotaEmpate', 'cuotaVisitante'].map((key) => (
          <FormField key={key} label={`Cuota ${key.replace('cuota', '').toLowerCase()}`} htmlFor={key} required>
            <input id={key} className="input" type="number" min="1.01" step="0.01" value={cuotas[key]} onChange={(event) => setEdicionesCuotas((current) => ({ ...current, [partidoId]: { ...cuotas, [key]: event.target.value } }))} required />
          </FormField>
        ))}
        <label className="pagos-checkbox">
          <input type="checkbox" checked={Boolean(cuotas.apuestasAbiertas)} onChange={(event) => setEdicionesCuotas((current) => ({ ...current, [partidoId]: { ...cuotas, apuestasAbiertas: event.target.checked } }))} />
          Apuestas abiertas
        </label>
        <button className="btn btn-primary" type="submit" disabled={saving || !partidoId}>Guardar cuotas</button>
      </form>
      <div className="pagos-admin-divider" />
      <div className="pagos-admin-form">
        <FormField label="Partido para liquidar" htmlFor="partido-liquidacion">
          <select id="partido-liquidacion" className="input" value={partidoLiquidacionId} onChange={(event) => setPartidoLiquidacionSeleccionado(event.target.value)}>
            <option value="">Selecciona un partido</option>
            {listaPartidos.map((item) => <option key={item.id} value={item.id}>{nombrePartido(item)} · {estadoLabel(item.estado)}</option>)}
          </select>
        </FormField>
        <button className="btn btn-outline-info" type="button" onClick={liquidar} disabled={saving || !partidoLiquidacionId}>Liquidar partido</button>
      </div>
      {apuestas.error && <Alert type="error">No se pudieron consultar las apuestas del partido seleccionado.</Alert>}
      {partidoLiquidacionId && <DataTable columns={apuestasColumns} rows={apuestas.data ?? []} loading={apuestas.loading} error={apuestas.error} onRetry={apuestas.reload} emptyMessage="No hay apuestas registradas para este partido." />}
    </section>
  )
}

export function ApuestasPage() {
  const { can } = useAuth()
  const cargarPartidos = useCallback(() => apuestasService.partidosDisponibles(), [])
  const cargarMetodos = useCallback(() => pagosService.misMetodos({ activo: true }), [])
  const partidos = useAsyncData(cargarPartidos)
  const metodos = useAsyncData(cargarMetodos)
  const metodosActivos = (metodos.data ?? []).filter((metodo) => metodo.activo)

  return (
    <div className="page-stack gd-skin pagos-page">
      <div className="section-heading">
        <div><h1>Partidos para apostar</h1><p className="text-muted">Elige un resultado, consulta la cuota y registra tu apuesta.</p></div>
        <Link className="btn btn-outline-info" to="/mis-apuestas">Ver mis apuestas</Link>
      </div>
      {metodos.error && <Alert type="error">No se pudieron cargar tus métodos de pago. Verifica tu perfil de hincha y los métodos activos.</Alert>}
      {!metodos.loading && !metodos.error && metodosActivos.length === 0 && (
        <Alert type="info">No tienes métodos de pago activos. Registra uno con la colección Postman de HU-GC-10 para poder apostar.</Alert>
      )}
      {partidos.error && <Alert type="error">No se pudieron cargar los partidos disponibles para apostar.</Alert>}
      {partidos.loading && <Spinner label="Cargando partidos disponibles…" />}
      {!partidos.loading && !partidos.error && (partidos.data ?? []).length === 0 && <div className="panel"><p>No hay partidos con apuestas abiertas en este momento.</p></div>}
      <div className="pagos-grid">
        {(partidos.data ?? []).map((disponible) => (
          <TarjetaApuesta key={disponible.partido.id} disponible={disponible} metodos={metodosActivos} onCreated={partidos.reload} />
        ))}
      </div>
      {can('apuestas', 'actualizar') && <AdministracionApuestas />}
    </div>
  )
}
