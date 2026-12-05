import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../../../components/Alert'
import { DataTable } from '../../../components/DataTable'
import { FormField } from '../../../components/FormField'
import { Spinner } from '../../../components/Spinner'
import { useAsyncData } from '../../../hooks/useAsyncData'
import { useAuth } from '../../../hooks/useAuth'
import { useToast } from '../../../hooks/useToast'
import { boletosService, pagosService } from '../../../services'
import { partidosService } from '../../../services/gestion/partidosService'
import { env } from '../../../config/env'
import { getApiErrorMessage } from '../../../utils/apiError'
import { formatDateTime } from '../../../utils/format'
import { dinero, estadoLabel, nombrePartido } from './pagosUtils'
import './pagos.css'

const SCRIPT_URL = 'https://checkout.epayco.co/checkout.js'
let checkoutPromise

function cargarCheckout() {
  if (window.ePayco?.checkout) return Promise.resolve(window.ePayco)
  if (checkoutPromise) return checkoutPromise
  checkoutPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${SCRIPT_URL}"]`)
    const script = existing ?? document.createElement('script')
    const onLoad = () => {
      if (window.ePayco?.checkout) resolve(window.ePayco)
      else reject(new Error('El checkout de ePayco se cargó, pero no está disponible.'))
    }
    script.addEventListener('load', onLoad, { once: true })
    script.addEventListener('error', () => reject(new Error('No fue posible cargar el checkout de ePayco.')), { once: true })
    if (!existing) {
      script.src = SCRIPT_URL
      script.async = true
      document.head.appendChild(script)
    } else if (existing.dataset.loaded === 'true') {
      onLoad()
    }
    script.addEventListener('load', () => { script.dataset.loaded = 'true' }, { once: true })
  }).catch((error) => {
    checkoutPromise = null
    throw error
  })
  return checkoutPromise
}

function MetodoPagoSelect({ metodos, value, onChange }) {
  return (
    <FormField label="Método de pago" htmlFor="boleto-metodo-pago" required>
      <select id="boleto-metodo-pago" className="input" value={value} onChange={(event) => onChange(event.target.value)} required>
        <option value="">Selecciona un método</option>
        {metodos.map((metodo) => <option key={metodo.id} value={metodo.id}>{metodo.alias} · {metodo.metodoPago?.nombre}</option>)}
      </select>
    </FormField>
  )
}

function AdministracionBoletos() {
  const cargarPartidos = useCallback(() => partidosService.list(), [])
  const partidos = useAsyncData(cargarPartidos)
  const [partidoSeleccionado, setPartidoSeleccionado] = useState('')
  const partidoId = partidoSeleccionado || String(partidos.data?.[0]?.id ?? '')
  const cargarBoletos = useCallback(
    () => (partidoId ? boletosService.boletosDelPartido(partidoId) : Promise.resolve([])),
    [partidoId],
  )
  const boletos = useAsyncData(cargarBoletos)
  const columns = [
    { key: 'id', label: 'Boleto', sortable: true },
    { key: 'aficionado', label: 'Aficionado', render: (row) => row.aficionado.nombre },
    { key: 'localidad', label: 'Localidad', render: (row) => row.localidad.nombre },
    { key: 'valor', label: 'Valor', sortable: true, render: (row) => dinero(row.valor) },
    { key: 'estado', label: 'Estado', sortable: true, render: (row) => estadoLabel(row.estado) },
    { key: 'referencia', label: 'Referencia' },
  ]

  return (
    <section className="panel pagos-admin">
      <div className="section-heading"><div><h2>Boletos del partido</h2><p className="text-muted">Consulta las ventas y el estado de pago de cada entrada.</p></div></div>
      {partidos.error && <Alert type="error">No se pudieron cargar los partidos.</Alert>}
      <FormField label="Partido" htmlFor="boletos-partido">
        <select id="boletos-partido" className="input" value={partidoId} onChange={(event) => setPartidoSeleccionado(event.target.value)}>
          <option value="">Selecciona un partido</option>
          {(partidos.data ?? []).map((partido) => <option key={partido.id} value={partido.id}>{nombrePartido(partido)}</option>)}
        </select>
      </FormField>
      {boletos.error && <Alert type="error">No se pudieron consultar los boletos del partido.</Alert>}
      <DataTable columns={columns} rows={boletos.data ?? []} loading={boletos.loading} error={boletos.error} onRetry={boletos.reload} emptyMessage="No hay boletos para este partido." />
    </section>
  )
}

export function EntradasPage() {
  const toast = useToast()
  const { can } = useAuth()
  const cargarPartidos = useCallback(() => boletosService.partidosDisponibles(), [])
  const cargarMetodos = useCallback(() => pagosService.misMetodos({ activo: true }), [])
  const partidos = useAsyncData(cargarPartidos)
  const metodos = useAsyncData(cargarMetodos)
  const listaPartidos = partidos.data ?? []
  const metodosActivos = (metodos.data ?? []).filter((metodo) => metodo.activo)
  const [partidoSeleccionado, setPartidoSeleccionado] = useState('')
  const partidoId = partidoSeleccionado || String(listaPartidos[0]?.id ?? '')
  const [localidadId, setLocalidadId] = useState('')
  const [metodoPagoId, setMetodoPagoId] = useState('')
  const [buying, setBuying] = useState(false)
  const [error, setError] = useState('')
  const [checkoutNotice, setCheckoutNotice] = useState('')

  const cargarLocalidades = useCallback(
    () => (partidoId ? boletosService.localidadesDisponibles(partidoId) : Promise.resolve([])),
    [partidoId],
  )
  const localidades = useAsyncData(cargarLocalidades)

  const comprar = async (event) => {
    event.preventDefault()
    setError('')
    setCheckoutNotice('')
    setBuying(true)
    try {
      const epayco = await cargarCheckout()
      const compra = await boletosService.comprar({
        partidoId: Number(partidoId),
        localidadId: Number(localidadId),
        metodoPagoId: Number(metodoPagoId),
      })
      const checkout = compra.epayco
      const publicKey = checkout.publicKey || env.epaycoPublicKey
      if (!publicKey) throw new Error('Falta la llave pública de ePayco en la respuesta del servidor o en VITE_EPAYCO_PUBLIC_KEY.')
      const handler = epayco.checkout.configure({ key: publicKey, test: checkout.test })
      handler.open({
        name: checkout.name,
        description: checkout.description,
        invoice: checkout.invoice,
        currency: checkout.currency,
        amount: checkout.amount,
        tax_base: '0',
        tax: '0',
        country: 'co',
        lang: 'es',
        confirmation: checkout.confirmation,
        response: checkout.response,
      })
      setCheckoutNotice(`Checkout abierto para la referencia ${compra.boleto.referencia}. El estado final se confirma por webhook.`)
      toast.info('Completa el pago en la ventana de ePayco.')
    } catch (requestError) {
      setError(
        requestError instanceof Error && !requestError.response
          ? requestError.message
          : getApiErrorMessage(requestError, 'No se pudo iniciar el checkout.'),
      )
    } finally {
      setBuying(false)
    }
  }

  return (
    <div className="page-stack gd-skin pagos-page">
      <div className="section-heading">
        <div><h1>Comprar entradas</h1><p className="text-muted">Elige partido y localidad; ePayco confirmará el pago de forma segura.</p></div>
        <Link className="btn btn-outline-info" to="/mis-entradas">Ver mis entradas</Link>
      </div>
      {metodos.error && <Alert type="error">No se pudieron cargar tus métodos de pago. Verifica tu perfil de hincha y los métodos activos.</Alert>}
      {!metodos.loading && !metodos.error && metodosActivos.length === 0 && <Alert type="info">No tienes métodos de pago activos. Registra uno con la colección Postman de HU-GC-10 para comprar entradas.</Alert>}
      {partidos.error && <Alert type="error">No se pudieron cargar los partidos en venta.</Alert>}
      {partidos.loading && <Spinner label="Cargando partidos en venta…" />}
      {!partidos.loading && !partidos.error && listaPartidos.length === 0 && <div className="panel"><p>No hay partidos disponibles para la venta de entradas.</p></div>}
      {listaPartidos.length > 0 && (
        <section className="panel pagos-purchase">
          <form className="pagos-form" onSubmit={comprar}>
            <FormField label="Partido" htmlFor="entrada-partido" required>
              <select id="entrada-partido" className="input" value={partidoId} onChange={(event) => { setPartidoSeleccionado(event.target.value); setLocalidadId('') }} required>
                <option value="">Selecciona un partido</option>
                {listaPartidos.map((partido) => <option key={partido.id} value={partido.id}>{nombrePartido(partido)} · {formatDateTime(partido.fechaHora)}</option>)}
              </select>
            </FormField>
            <FormField label="Localidad" htmlFor="entrada-localidad" required>
              <select id="entrada-localidad" className="input" value={localidadId} onChange={(event) => setLocalidadId(event.target.value)} disabled={localidades.loading || !partidoId} required>
                <option value="">{localidades.loading ? 'Cargando localidades…' : 'Selecciona una localidad'}</option>
                {(localidades.data ?? []).map((item) => <option key={item.localidad.id} value={item.localidad.id}>{item.localidad.nombre} · {dinero(item.precio)} · {item.disponibles} disponibles</option>)}
              </select>
            </FormField>
            <MetodoPagoSelect metodos={metodosActivos} value={metodoPagoId} onChange={setMetodoPagoId} />
            {localidades.error && <Alert type="error">No se pudieron cargar las localidades. Selecciona de nuevo el partido o reintenta.</Alert>}
            {error && <Alert type="error">{error}</Alert>}
            {checkoutNotice && <Alert type="info">{checkoutNotice}</Alert>}
            <button type="submit" className="btn btn-primary" disabled={buying || !partidoId || !localidadId || !metodoPagoId}>
              {buying ? 'Preparando checkout…' : 'Continuar con ePayco'}
            </button>
          </form>
        </section>
      )}
      {can('partidos', 'listar') && can('boletos', 'listar') && <AdministracionBoletos />}
    </div>
  )
}
