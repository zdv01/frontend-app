import { useCallback, useState } from 'react'
import { Alert } from '../../../components/Alert'
import { DataTable } from '../../../components/DataTable'
import { useAsyncData } from '../../../hooks/useAsyncData'
import { useToast } from '../../../hooks/useToast'
import { apuestasService } from '../../../services'
import { getApiErrorMessage } from '../../../utils/apiError'
import { formatDateTime } from '../../../utils/format'
import { dinero, estadoLabel, nombrePartido } from './pagosUtils'
import './pagos.css'

export function MisApuestasPage() {
  const toast = useToast()
  const cargar = useCallback(() => apuestasService.misApuestas(), [])
  const { data, loading, error, reload } = useAsyncData(cargar)
  const [actionError, setActionError] = useState('')
  const [cancellingId, setCancellingId] = useState(null)

  const cancelar = async (id) => {
    setActionError('')
    setCancellingId(id)
    try {
      await apuestasService.cancelar(id)
      toast.success('Apuesta cancelada.')
      reload()
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError, 'No se pudo cancelar la apuesta.'))
    } finally {
      setCancellingId(null)
    }
  }

  const columns = [
    { key: 'partido', label: 'Partido', render: (row) => nombrePartido(row.partido) },
    { key: 'fechaApuesta', label: 'Fecha', sortable: true, render: (row) => formatDateTime(row.fechaApuesta) },
    { key: 'seleccion', label: 'Selección', sortable: true },
    { key: 'valor', label: 'Valor', sortable: true, render: (row) => dinero(row.valor) },
    { key: 'cuota', label: 'Cuota', sortable: true },
    { key: 'valorPagado', label: 'Pago', sortable: true, render: (row) => row.valorPagado === null ? '—' : dinero(row.valorPagado) },
    { key: 'estado', label: 'Estado', sortable: true, render: (row) => estadoLabel(row.estado) },
    {
      key: 'actions',
      label: 'Acciones',
      render: (row) => row.estado === 'PENDIENTE'
        ? <button className="btn btn-outline-danger" type="button" onClick={() => cancelar(row.id)} disabled={cancellingId === row.id}>{cancellingId === row.id ? 'Cancelando…' : 'Cancelar'}</button>
        : '—',
    },
  ]

  return (
    <div className="page-stack gd-skin pagos-page">
      <div className="section-heading"><div><h1>Mis apuestas</h1><p className="text-muted">Consulta el estado, la cuota y el resultado de tus apuestas.</p></div></div>
      {error && <Alert type="error">No se pudieron cargar tus apuestas.</Alert>}
      {actionError && <Alert type="error">{actionError}</Alert>}
      <DataTable columns={columns} rows={data ?? []} loading={loading} error={error} onRetry={reload} emptyMessage="Todavía no tienes apuestas registradas." />
    </div>
  )
}
