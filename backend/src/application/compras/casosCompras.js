import { ConflictError, NotFoundError, ValidationError } from '../../domain/shared/errors.js'
import {
  ESTADOS_COMPRA,
  calcularTotales,
  claveFactura,
  costoUnitarioNeto,
  prepararCompra,
} from '../../domain/compras/Compra.js'

// Casos de uso de Compras. El repositorio (memoria o Postgres) cumple:
//   listar() · buscarPorId(id) · existeFactura(idProveedor, claveFactura)
//   registrar(compra) → crea compra + líneas + lotes y sube el costo máximo, todo junto
//   anular(id)
// Cada compra trae { id, fechaRegistro, idProveedor, proveedor, numeroFactura, fechaFactura, horaFactura,
// descuento, ivaTotal, estado, notas, detalle: [{ id, idInsumo, insumo, categoria, unidad, cantidad, valorUnitario,
// descuento, idLote, codigoLote, cantidadDisponible, fechaVencimiento }] }. Aquí se suman subtotal y total.
export function crearCasosCompras({ compraRepository: repo, proveedorRepository, insumoRepository, hoy }) {
  const conTotales = (compra) => compra && { ...compra, ...calcularTotales(compra) }

  const obtenerExistente = async (id) => {
    const compra = await repo.buscarPorId(id)
    if (!compra) throw new NotFoundError(`La compra ${id} no existe`)
    return compra
  }

  return {
    listar: async () => (await repo.listar()).map(conTotales),

    obtener: async (id) => conTotales(await obtenerExistente(id)),

    async registrar(datos) {
      const compra = prepararCompra(datos, { hoy: hoy?.() })

      const proveedor = await proveedorRepository.buscarPorId(compra.idProveedor)
      if (!proveedor) throw new ValidationError(`El proveedor ${compra.idProveedor} no existe`)
      if (!proveedor.activo) throw new ValidationError(`El proveedor "${proveedor.nombre}" está inactivo`)

      if (await repo.existeFactura(compra.idProveedor, claveFactura(compra.numeroFactura))) {
        throw new ConflictError(`Ya hay una compra de "${proveedor.nombre}" con la factura ${compra.numeroFactura}`)
      }

      // Cada línea lleva la unidad de stock de su insumo y su costo neto por unidad
      const detalle = []
      for (const [i, linea] of compra.detalle.entries()) {
        const insumo = await insumoRepository.buscarPorId(linea.idInsumo)
        if (!insumo) throw new ValidationError(`Línea ${i + 1}: el insumo ${linea.idInsumo} no existe`)
        if (!insumo.activo) throw new ValidationError(`Línea ${i + 1}: el insumo "${insumo.nombre}" está inactivo`)
        detalle.push({ ...linea, idUnidadMedida: insumo.idUnidadMedida, costoNeto: costoUnitarioNeto(linea) })
      }

      const id = await repo.registrar({ ...compra, detalle })
      return conTotales(await repo.buscarPorId(id))
    },

    async anular(id) {
      const actual = await obtenerExistente(id)
      if (actual.estado === ESTADOS_COMPRA.ANULADA) throw new ConflictError(`La compra ${id} ya está anulada`)
      const usados = actual.detalle.filter((l) => l.cantidadDisponible < l.cantidad)
      if (usados.length > 0) {
        const lotes = usados.map((l) => l.codigoLote).join(', ')
        throw new ConflictError(`Ya se usó parte del lote ${lotes}: la compra no se puede anular`)
      }
      await repo.anular(actual.id)
      return conTotales(await repo.buscarPorId(actual.id))
    },
  }
}
