import { useCallback } from 'react'
import { Alert } from '../../../components/Alert'
import { DataTable } from '../../../components/DataTable'
import { useAsyncData } from '../../../hooks/useAsyncData'
import { boletosService } from '../../../services'
import { formatDateTime } from '../../../utils/format'
import { dinero, estadoLabel, nombrePartido } from './pagosUtils'
import './pagos.css'

export function MisEntradasPage() {
  const cargar = useCallback(() => boletosService.misBoletos(), [])
  const { data, loading, error, reload } = useAsyncData(cargar)
  const columns = [
    { key: 'partido', label: 'Partido', render: (row) => nombrePartido(row.partido) },
    { key: 'fechaCompra', label: 'Compra', sortable: true, render: (row) => formatDateTime(row.fechaCompra) },
    { key: 'localidad', label: 'Localidad', render: (row) => row.localidad.nombre },
    { key: 'valor', label: 'Valor', sortable: true, render: (row) => dinero(row.valor) },
    { key: 'estado', label: 'Estado', sortable: true, render: (row) => estadoLabel(row.estado) },
    { key: 'referencia', label: 'Referencia' },
    { key: 'refPayco', label: 'Referencia ePayco', render: (row) => row.refPayco ?? '—' },
  ]

  return (
    <div className="page-stack gd-skin pagos-page">
      <div className="section-heading"><div><h1>Mis entradas</h1><p className="text-muted">Las entradas quedan confirmadas cuando ePayco notifica el pago al servidor.</p></div></div>
      {error && <Alert type="error">No se pudieron cargar tus entradas.</Alert>}
      <DataTable columns={columns} rows={data ?? []} loading={loading} error={error} onRetry={reload} emptyMessage="Todavía no tienes entradas." />
    </div>
  )
}
