// Acceso a datos del módulo "compras".
// HOY: simula una API con los datos de mocks/ (en memoria, async).
// MAÑANA: se cambia SOLO el cuerpo de estas funciones por fetch/axios; los hooks y las pantallas no cambian.
//
// Proveedores e insumos se leen de SUS módulos (no hay copias aquí). Al registrar una compra, cada
// línea crea un lote en el insumo y suma su stock; al anularla, esos lotes quedan en 0.
import { createProveedor, fetchProveedores } from '@features/proveedores/mocks/proveedoresMockService'
import {
  anularLotesCompra,
  createInsumo,
  fetchInsumos,
  getCategorias,
  getUnidadesMedida,
  registrarLotesCompra,
} from '@features/insumos/mocks/insumosMockService'
import { ESTADO } from '../constants/compras.constants'
import { initialCompras } from '../mocks/comprasMockData'
import { costoUnitarioNeto, esTransicionValida, normalizarTexto, siguienteIdCompra } from '../utils/comprasHelpers'

const clonar = (valor) => structuredClone(valor)

let comprasDB = clonar(initialCompras)

// "18/06/2026" → "2026-06-18"
const fechaISO = (ddmmyyyy) => ddmmyyyy.split('/').reverse().join('-')

// Insumo del módulo Insumos → la forma que usa Compras (nombre de unidad y de categoría resueltos)
const aInsumoCompra = (insumo) => ({
  id: insumo.id,
  nombre: insumo.nombre,
  unidad: getUnidadesMedida().find((u) => u.id === insumo.idUnidadMedida)?.abreviatura ?? '',
  categoria: getCategorias().find((c) => c.id === insumo.idCategoria)?.nombre ?? '',
  activo: insumo.estado !== false,
})

export const comprasService = {
  async obtenerCompras() {
    return clonar(comprasDB)
  },

  // Todos los proveedores e insumos (también los inactivos, para mostrar compras viejas);
  // el formulario de nueva compra solo ofrece los activos.
  async obtenerCatalogos() {
    const [proveedores, insumos] = await Promise.all([fetchProveedores(), fetchInsumos()])
    return {
      proveedores: proveedores.map((p) => ({ id: p.id, nombre: p.nombre, activo: p.estado !== false })),
      insumos: insumos.map(aInsumoCompra),
      categorias: getCategorias(),
      unidades: getUnidadesMedida(),
    }
  },

  // Se crea en el módulo de Proveedores (siempre activo: se crea para comprarle)
  async crearProveedor(datos) {
    const nuevo = await createProveedor({ ...datos, descripcion: '', estado: true })
    return { id: nuevo.id, nombre: nuevo.nombre, activo: true }
  },

  // Se crea en el módulo de Insumos (activo, sin stock: el stock llega con la compra)
  async crearInsumo(datos) {
    const nuevo = await createInsumo({ ...datos, descripcion: '', estado: true })
    return aInsumoCompra(nuevo)
  },

  // El id lo asigna el servicio (en la API real lo asigna el backend). Cada línea crea su lote en Insumos.
  async crearCompra(datos) {
    const repetida = comprasDB.some(
      (c) => c.proveedorId === datos.proveedorId && normalizarTexto(c.numeroFactura) === normalizarTexto(datos.numeroFactura)
    )
    if (repetida) throw new Error('Ya hay una compra de este proveedor con ese número de factura')

    const id = siguienteIdCompra(comprasDB)
    const lotes = await registrarLotesCompra({
      idCompra: id,
      fechaRecepcion: fechaISO(datos.fecha),
      lineas: datos.detalle.map((d) => ({
        idInsumo: d.idInsumo,
        cantidad: d.cantidad,
        costoUnitario: costoUnitarioNeto(d),
        fechaVencimiento: d.fechaVencimiento,
      })),
    })

    const nueva = {
      ...clonar(datos),
      id,
      detalle: datos.detalle.map((d, i) => ({ ...d, idLote: lotes[i].id, codigoLote: lotes[i].codigoLote })),
    }
    comprasDB = [nueva, ...comprasDB]
    return clonar(nueva)
  },

  async cambiarEstado(id, nuevoEstado) {
    const actual = comprasDB.find((c) => c.id === id)
    if (!actual) throw new Error(`La orden ${id} no existe`)
    if (!esTransicionValida(actual.estado, nuevoEstado)) {
      throw new Error(`No se puede pasar de ${actual.estado} a ${nuevoEstado}`)
    }
    // Anular devuelve el stock: falla si algún lote de la compra ya se usó
    if (nuevoEstado === ESTADO.ANULADO && actual.estado !== ESTADO.ANULADO) await anularLotesCompra(id)

    const actualizada = { ...actual, estado: nuevoEstado }
    comprasDB = comprasDB.map((c) => (c.id === id ? actualizada : c))
    return clonar(actualizada)
  },
}
