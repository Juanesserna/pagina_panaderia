import { validarNavegacion } from '../../../shared/utils/validarNavegacion.js'
import { useRef, useState } from 'react'
import {
  validarCampo,
  errorEntradaDocumento,
  restringirPegado,
  excedeLimitePassword,
  ERROR_LIMITE_PASSWORD,
  limpiarCampo,
  normalizarNombre,
  normalizarCorreo,
} from '../utils/authValidations'

// Valores iniciales compartidos por los formularios de acceso.
export const EMPTY_FORM = {
  documentType: '',
  documentNumber: '',
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
  code: '',
  acceptTerms: false,
  acceptPrivacy: false,
}

export const LOGIN_FIELDS = ['email', 'password']

export const REGISTER_FIELDS = [
  'documentType',
  'documentNumber',
  'firstName',
  'lastName',
  'email',
  'password',
  'confirmPassword',
  'acceptTerms',
  'acceptPrivacy',
]

export default function useAuthForm({
  fields = LOGIN_FIELDS,
  mode = 'login',
} = {}) {
  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [touched, setTouched] = useState({})
  const [limitesPassword, setLimitesPassword] = useState({})
  const [errorDocumento, setErrorDocumento] = useState('')
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Bloqueo inmediato para prevenir envíos simultáneos.
  const submittingRef = useRef(false)

  const errors = Object.fromEntries(
    fields.map((name) => [
      name,
      limitesPassword[name] || (name === 'documentNumber' && errorDocumento) || validarCampo(name, form, mode),
    ])
  )

  const isValid = fields.every((name) => !errors[name])

  const isDirty = Object.keys(EMPTY_FORM).some(
    (name) => form[name] !== EMPTY_FORM[name]
  )

  const updateField = (name, value) => {
    if (submittingRef.current) return

    if (name === 'confirmPassword' || (name === 'password' && mode !== 'login')) {
      const excede = excedeLimitePassword(value)
      setLimitesPassword(prev => ({ ...prev, [name]: excede ? ERROR_LIMITE_PASSWORD : '' }))
      if (excede) {
        setTouched(prev => ({ ...prev, [name]: true }))
        return
      }
    }

    if (name === 'documentNumber') {
      const error = errorEntradaDocumento(value, form.documentType)
      setErrorDocumento(error)
      if (error) {
        setTouched(prev => ({ ...prev, documentNumber: true }))
        return
      }
    }

    if (name === 'documentType') setErrorDocumento('')

    if (name === 'documentType') {
      setForm((prev) => ({
        ...prev,
        documentType: value,
        documentNumber: '',
      }))

      setTouched((prev) => ({
        ...prev,
        documentNumber: false,
      }))

      return
    }

    if (name !== 'acceptTerms' && name !== 'acceptPrivacy') setTouched(prev => ({ ...prev, [name]: true }))
    setForm((prev) => ({
      ...prev,
      [name]: typeof value === 'boolean'
        ? value
        : limpiarCampo(name, value, prev.documentType),
    }))
  }

  const touch = (name) => {
  if (name === 'firstName' || name === 'lastName') {
    setForm((prev) => ({
      ...prev,
      [name]: normalizarNombre(prev[name]),
    }))
  }

  setTouched((prev) => ({
    ...prev,
    [name]: true,
  }))
}

  const handleFieldKeyDown = (event, name) => {
    if (!submittingRef.current) validarNavegacion(event, errors[name], () => touch(name))
  }

  const manejarPegadoDocumento = event => restringirPegado(
    event,
    value => errorEntradaDocumento(value, form.documentType),
    error => {
      setErrorDocumento(error)
      touch('documentNumber')
    },
  )

  const touchAll = () => {
    setTouched((prev) => ({
      ...prev,
      ...Object.fromEntries(
        fields.map((name) => [name, true])
      ),
    }))
  }

  const resetValidation = () => {
    setTouched({})
    setErrorDocumento('')
    setLimitesPassword({})
    setNotice('')
  }

  const resetForm = (values = {}) => {
    if (submittingRef.current) return

    setForm({
      ...EMPTY_FORM,
      ...values,
    })

    resetValidation()
  }

  // Limpia los datos antes de cambiar de flujo.
  // Las contraseñas nunca se conservan entre formularios.
  const clearSensitiveFields = () => {
    setForm((prev) => ({
      ...prev,
      password: '',
      confirmPassword: '',
      code: '',
    }))

    resetValidation()
  }

  const getPayload = () => {
    const payload = Object.fromEntries(
      fields.map((name) => [name, form[name]])
    )

    // Normaliza nombres y apellidos de forma independiente.
    if ('firstName' in payload) {
      payload.firstName = normalizarNombre(payload.firstName)
    }

    if ('lastName' in payload) {
      payload.lastName = normalizarNombre(payload.lastName)
    }

    if ('email' in payload) {
      payload.email = normalizarCorreo(payload.email)
    }

    return payload
  }

  const handleSubmit = async (event, action) => {
    event.preventDefault()

    if (submittingRef.current) return false

    touchAll()
    setNotice('')

    if (!isValid) {
      setNotice(
        'validacion'
      )

      return false
    }

    try {
      submittingRef.current = true
      setSubmitting(true)

      await action(getPayload())

      return true
    } catch (error) {
      // Mensaje del backend (p. ej. "Correo o contraseña incorrectos.") o uno genérico
      setNotice(
        error?.message || 'No se pudo completar la operación. Inténtalo nuevamente.'
      )

      return false
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return {
    form,
    errors,
    limitesPassword,
    manejarPegadoDocumento,
    touched,
    notice,
    submitting,
    isValid,
    isDirty,
    setNotice,
    setErrorDocumento,
    updateField,
    touch,
    handleFieldKeyDown,
    handleSubmit,
    resetForm,
    resetValidation,
    clearSensitiveFields,
  }
}
