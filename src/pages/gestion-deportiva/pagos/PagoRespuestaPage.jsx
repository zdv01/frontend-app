import { Link } from 'react-router-dom'
import { CircleCheck } from 'lucide-react'
import './pagos.css'

export function PagoRespuestaPage() {
  return (
    <div className="page-stack gd-skin pagos-page">
      <section className="panel pagos-response">
        <CircleCheck size={42} aria-hidden="true" />
        <h1>Respuesta de ePayco recibida</h1>
        <p>El pago puede tardar unos momentos en confirmarse. El estado definitivo de la entrada se actualiza mediante la notificación segura del servidor.</p>
        <Link className="btn btn-primary" to="/mis-entradas">Consultar mis entradas</Link>
      </section>
    </div>
  )
}
