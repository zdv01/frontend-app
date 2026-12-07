import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Alert } from '../../components/Alert'
import { FormField } from '../../components/FormField'
import { PasswordChecklist, PasswordInput } from '../../components/PasswordInput'
import { Spinner } from '../../components/Spinner'
import { useAuth } from '../../hooks/useAuth'
import { aficionadoService, authService } from '../../services'
import { getApiErrorCase, getApiErrorMessage, getApiFieldErrors } from '../../utils/apiError'
import { saveSession } from '../../utils/authStorage'
import {
  hasErrors,
  validateEmail,
  validatePassword,
  validatePasswordConfirmation,
} from '../../utils/validators'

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

function validate(form) {
  const name = form.name.trim()
  const errors = {
    name: !name
      ? 'El nombre es obligatorio.'
      : name.length < 2 || name.length > 100
        ? 'El nombre debe tener entre 2 y 100 caracteres.'
        : '',
    email: validateEmail(form.email),
    password: validatePassword(form.password),
    confirmPassword: validatePasswordConfirmation(form.password, form.confirmPassword),
  }

  if (form.esHincha && form.telefonoHincha.trim().length > 20) {
    errors.telefonoHincha = 'El teléfono admite máximo 20 caracteres.'
  }

  if (form.esJugador) {
    if (!TIPOS_DOCUMENTO.includes(form.tipoDocumento)) {
      errors.tipoDocumento = 'Selecciona un tipo de documento válido.'
    }
    const numeroDocumento = form.numeroDocumento.trim()
    if (!numeroDocumento) {
      errors.numeroDocumento = 'El número de documento es obligatorio.'
    } else if (numeroDocumento.length > 20) {
      errors.numeroDocumento = 'El documento admite máximo 20 caracteres.'
    }

    const nombres = form.nombres.trim()
    if (!nombres) {
      errors.nombres = 'Los nombres son obligatorios.'
    } else if (nombres.length > 100) {
      errors.nombres = 'Los nombres admiten máximo 100 caracteres.'
    }

    const apellidos = form.apellidos.trim()
    if (!apellidos) {
      errors.apellidos = 'Los apellidos son obligatorios.'
    } else if (apellidos.length > 100) {
      errors.apellidos = 'Los apellidos admiten máximo 100 caracteres.'
    }

    if (!form.fechaNacimiento) {
      errors.fechaNacimiento = 'La fecha de nacimiento es obligatoria.'
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(form.fechaNacimiento)) {
      errors.fechaNacimiento = 'Usa el formato yyyy-MM-dd.'
    } else {
      const today = new Date().toISOString().slice(0, 10)
      if (form.fechaNacimiento > today) {
        errors.fechaNacimiento = 'La fecha de nacimiento no puede ser futura.'
      }
    }

    if (form.telefonoJugador.trim().length > 20) {
      errors.telefonoJugador = 'El teléfono admite máximo 20 caracteres.'
    }
  }

  return errors
}

// HU-SE-07 + ACUERDOS 17.6: registro con cuenta base y perfiles iniciales (Hincha, Jugador o Ambos)
export function RegisterPage() {
  const { startSession } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    esHincha: true,
    esJugador: false,
    telefonoHincha: '',
    tipoDocumento: 'CC',
    numeroDocumento: '',
    nombres: '',
    apellidos: '',
    fechaNacimiento: '',
    telefonoJugador: '',
  })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '' }))
  }

  const handleToggleProfile = (field) => (event) => {
    const checked = event.target.checked
    setForm((current) => {
      const next = { ...current, [field]: checked }
      // Precarga sugerida de nombres/apellidos al activar Jugador si aún están vacíos
      if (field === 'esJugador' && checked && !current.nombres.trim() && !current.apellidos.trim() && current.name.trim()) {
        const sugerido = splitNombre(current.name)
        next.nombres = sugerido.nombres
        next.apellidos = sugerido.apellidos
      }
      return next
    })
    setErrors({})
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const newErrors = validate(form)
    setErrors(newErrors)
    if (hasErrors(newErrors)) return

    setSubmitting(true)
    setFormError('')

    const nombreLimpio = form.name.trim()
    const correoLimpio = form.email.trim()

    // 1. Registrar cuenta base en ms_security
    let registerResult
    try {
      registerResult = await authService.register({
        name: nombreLimpio,
        email: correoLimpio,
        password: form.password,
      })
    } catch (err) {
      if (getApiErrorCase(err) === 'ALREADY_EXISTS') {
        setErrors({ email: 'El correo ya está registrado.' })
      } else if (hasErrors(getApiFieldErrors(err))) {
        setErrors(getApiFieldErrors(err))
      } else {
        setFormError(getApiErrorMessage(err, 'No se pudo crear la cuenta.'))
      }
      setSubmitting(false)
      return
    }

    // 2. Obtener sesión con JWT (rol USUARIO INICIAL)
    let session = registerResult?.token ? registerResult : null
    if (!session) {
      try {
        const loginResult = await authService.login(correoLimpio, form.password)
        if (loginResult?.requires2FA) {
          navigate('/verify-2fa', {
            replace: true,
            state: {
              challengeId: loginResult.challengeId,
              email: loginResult.email,
              expiresAt: loginResult.expiresAt,
            },
          })
          return
        }
        session = loginResult
      } catch {
        navigate('/login', {
          replace: true,
          state: {
            notice:
              'Cuenta creada correctamente. Inicia sesión para completar tus perfiles deportivos.',
          },
        })
        return
      }
    }

    // Guarda el token en localStorage para gestionClient sin desmontar esta pantalla antes de terminar
    saveSession(session)

    // 3. Crear los perfiles deportivos seleccionados (Hincha, Jugador o Ambos)
    const perfilesCreados = []
    const erroresPerfiles = []

    if (form.esHincha) {
      try {
        await aficionadoService.crearPerfilHincha({
          nombre: nombreLimpio,
          telefono: form.telefonoHincha.trim() || null,
        })
        perfilesCreados.push('Hincha')
      } catch (err) {
        erroresPerfiles.push(
          `Perfil de hincha: ${getApiErrorMessage(err, 'no se pudo activar en este momento.')}`,
        )
      }
    }

    if (form.esJugador) {
      try {
        await aficionadoService.crearPerfilJugador({
          tipoDocumento: form.tipoDocumento,
          numeroDocumento: form.numeroDocumento.trim(),
          nombres: form.nombres.trim(),
          apellidos: form.apellidos.trim(),
          fechaNacimiento: form.fechaNacimiento,
          telefono: form.telefonoJugador.trim() || null,
        })
        perfilesCreados.push('Jugador')
      } catch (err) {
        erroresPerfiles.push(
          `Perfil de jugador: ${getApiErrorMessage(err, 'no se pudo crear o enlazar en este momento.')}`,
        )
      }
    }

    // 4. Activar sesión en el contexto y navegar a /mi-perfil con el resultado
    const notice =
      perfilesCreados.length > 0
        ? `Cuenta creada correctamente con perfil de ${perfilesCreados.join(' y ')}.`
        : 'Cuenta creada correctamente. Desde aquí puedes activar tus perfiles deportivos.'

    const warning =
      erroresPerfiles.length > 0
        ? `Tu cuenta quedó activa, pero hubo inconvenientes al completar algunos perfiles: ${erroresPerfiles.join(' · ')}`
        : ''

    startSession(session)
    navigate('/mi-perfil', {
      replace: true,
      state: { notice, warning },
    })
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <div className="auth-heading">
        <h1 className="auth-title">Crear cuenta</h1>
        <p className="auth-subtitle">
          Regístrate con tu correo y elige si participas como hincha, jugador o ambos.
        </p>
      </div>

      {formError && <Alert type="error">{formError}</Alert>}

      <FormField label="Nombre completo" htmlFor="register-name" required error={errors.name}>
        <input
          id="register-name"
          name="name"
          className="input"
          value={form.name}
          onChange={handleChange}
          autoComplete="name"
          maxLength={100}
          autoFocus
        />
      </FormField>

      <FormField label="Correo electrónico" htmlFor="register-email" required error={errors.email}>
        <input
          id="register-email"
          name="email"
          type="email"
          className="input"
          value={form.email}
          onChange={handleChange}
          autoComplete="email"
        />
      </FormField>

      <FormField label="Contraseña" htmlFor="register-password" required error={errors.password}>
        <PasswordInput
          id="register-password"
          name="password"
          value={form.password}
          onChange={handleChange}
          autoComplete="new-password"
          invalid={Boolean(errors.password)}
        />
        <PasswordChecklist password={form.password} />
      </FormField>

      <FormField
        label="Confirmar contraseña"
        htmlFor="register-confirm"
        required
        error={errors.confirmPassword}
      >
        <PasswordInput
          id="register-confirm"
          name="confirmPassword"
          value={form.confirmPassword}
          onChange={handleChange}
          autoComplete="new-password"
          invalid={Boolean(errors.confirmPassword)}
        />
      </FormField>

      <section className="auth-profiles-section" aria-label="Perfiles deportivos iniciales">
        <div className="auth-profiles-header">
          <span className="auth-profiles-title">Perfiles en la plataforma</span>
          <span className="auth-profiles-subtitle">
            Puedes activar uno o ambos perfiles a la vez (también podrás completarlos luego en Mi perfil).
          </span>
        </div>

        <div className="auth-profile-options">
          <label
            className={`auth-profile-option ${form.esHincha ? 'auth-profile-option-active' : ''}`}
          >
            <input
              type="checkbox"
              checked={form.esHincha}
              onChange={handleToggleProfile('esHincha')}
            />
            <span className="auth-profile-option-text">
              <strong>Hincha</strong>
              <small>Equipos favoritos, chat, entradas y apuestas</small>
            </span>
          </label>

          <label
            className={`auth-profile-option ${form.esJugador ? 'auth-profile-option-active' : ''}`}
          >
            <input
              type="checkbox"
              checked={form.esJugador}
              onChange={handleToggleProfile('esJugador')}
            />
            <span className="auth-profile-option-text">
              <strong>Jugador</strong>
              <small>Enlaza o crea tu ficha deportiva</small>
            </span>
          </label>
        </div>

        {form.esHincha && form.esJugador && (
          <Alert type="info">
            Se crearán tus perfiles de <strong>Hincha</strong> y <strong>Jugador</strong> en la
            misma cuenta.
          </Alert>
        )}

        {form.esHincha && (
          <div className="auth-profile-fields">
            <span className="auth-profile-fields-title">Datos de perfil Hincha</span>
            <FormField
              label="Teléfono de contacto (opcional)"
              htmlFor="register-telefono-hincha"
              error={errors.telefonoHincha}
            >
              <input
                id="register-telefono-hincha"
                name="telefonoHincha"
                type="tel"
                className="input"
                value={form.telefonoHincha}
                onChange={handleChange}
                maxLength={20}
                placeholder="Ej. 3001234567"
              />
            </FormField>
          </div>
        )}

        {form.esJugador && (
          <div className="auth-profile-fields">
            <span className="auth-profile-fields-title">Datos de perfil Jugador</span>

            <div className="auth-profile-grid">
              <FormField
                label="Tipo de documento"
                htmlFor="register-tipo-doc"
                required
                error={errors.tipoDocumento}
              >
                <select
                  id="register-tipo-doc"
                  name="tipoDocumento"
                  className="input"
                  value={form.tipoDocumento}
                  onChange={handleChange}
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
                htmlFor="register-num-doc"
                required
                error={errors.numeroDocumento}
              >
                <input
                  id="register-num-doc"
                  name="numeroDocumento"
                  className="input"
                  value={form.numeroDocumento}
                  onChange={handleChange}
                  maxLength={20}
                />
              </FormField>
            </div>

            <div className="auth-profile-grid">
              <FormField
                label="Nombres"
                htmlFor="register-nombres"
                required
                error={errors.nombres}
              >
                <input
                  id="register-nombres"
                  name="nombres"
                  className="input"
                  value={form.nombres}
                  onChange={handleChange}
                  maxLength={100}
                />
              </FormField>

              <FormField
                label="Apellidos"
                htmlFor="register-apellidos"
                required
                error={errors.apellidos}
              >
                <input
                  id="register-apellidos"
                  name="apellidos"
                  className="input"
                  value={form.apellidos}
                  onChange={handleChange}
                  maxLength={100}
                />
              </FormField>
            </div>

            <div className="auth-profile-grid">
              <FormField
                label="Fecha de nacimiento"
                htmlFor="register-fecha-nac"
                required
                error={errors.fechaNacimiento}
              >
                <input
                  id="register-fecha-nac"
                  name="fechaNacimiento"
                  type="date"
                  className="input"
                  value={form.fechaNacimiento}
                  onChange={handleChange}
                />
              </FormField>

              <FormField
                label="Teléfono (opcional)"
                htmlFor="register-telefono-jugador"
                error={errors.telefonoJugador}
              >
                <input
                  id="register-telefono-jugador"
                  name="telefonoJugador"
                  type="tel"
                  className="input"
                  value={form.telefonoJugador}
                  onChange={handleChange}
                  maxLength={20}
                  placeholder="Ej. 3001234567"
                />
              </FormField>
            </div>
          </div>
        )}
      </section>

      <button type="submit" className="btn btn-primary" disabled={submitting}>
        {submitting && <Spinner size={18} />}
        Crear cuenta
      </button>

      <Alert type="info">
        Si ingresas con Google, GitHub o Microsoft no necesitas registrarte: tu cuenta se crea
        automáticamente la primera vez.
      </Alert>

      <p className="auth-footer-text">
        ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
      </p>
    </form>
  )
}
