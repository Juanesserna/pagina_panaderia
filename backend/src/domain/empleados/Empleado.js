import { validarDocumento, validarNombrePersonal, validarTelefono, validarTipoDocumento } from '../shared/personas.js'

// Empleados (tb_empleados). Solo con CC, CE o PPT y celular obligatorio.
// No se eliminan: desactivar = retirado (activo false), y se puede volver a activar.
// La cuenta de usuario (id_usuario) se vincula con el login real (fase 4.9).
export const TIPOS_DOCUMENTO = ['CC', 'CE', 'PPT']

// { nombre, tipoDocumento, numeroDocumento, telefono } listos para guardar
export function prepararEmpleado({ nombre, tipoDocumento, numeroDocumento, telefono }) {
  const tipo = validarTipoDocumento(tipoDocumento, TIPOS_DOCUMENTO)
  return {
    nombre: validarNombrePersonal(nombre),
    tipoDocumento: tipo,
    numeroDocumento: validarDocumento(tipo, numeroDocumento),
    telefono: validarTelefono(telefono),
  }
}
