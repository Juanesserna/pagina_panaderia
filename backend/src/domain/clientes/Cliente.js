import { validarDocumento, validarNombrePersonal, validarRazonSocial, validarTipoDocumento } from '../shared/personas.js'

// Clientes (tb_clientes). Se crean desde la pantalla de Clientes o desde Ventas y Pedidos.
// No tienen estado: el acceso se desactiva en su cuenta de usuario (fase 4.9).
// El cliente genérico (tipo NN) es el de las ventas sin documento: no se crea, no se edita
// y no aparece en el listado de Clientes.
export const TIPOS_DOCUMENTO = ['CC', 'TI', 'CE', 'NIT', 'PAS', 'PPT']
export const TIPO_GENERICO = 'NN'

// { nombre, tipoDocumento, numeroDocumento } listos para guardar.
// Con NIT el nombre es una razón social; si no, el nombre de una persona.
export function prepararCliente({ nombre, tipoDocumento, numeroDocumento }) {
  const tipo = validarTipoDocumento(tipoDocumento, TIPOS_DOCUMENTO)
  return {
    nombre: tipo === 'NIT' ? validarRazonSocial(nombre) : validarNombrePersonal(nombre),
    tipoDocumento: tipo,
    numeroDocumento: validarDocumento(tipo, numeroDocumento),
  }
}
