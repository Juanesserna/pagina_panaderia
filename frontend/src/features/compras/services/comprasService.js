// Acceso a datos del módulo "compras": backend /api/compras.
// Una compra solo se registra o se anula. Al registrarla, el backend crea un lote por línea en el insumo
// (sube su stock y, si hace falta, su costo máximo); al anularla, esos lotes dejan de contar en el stock.
//
// Traduce entre la API y la forma que usan las pantallas:
//   API:      { id, fechaRegistro (ISO), idProveedor, numeroFactura, fechaFactura, horaFactura, descuento, ivaTotal,
//               estado: 'registrada'|'anulada', notas, total, detalle: [{ idInsumo, insumo, categoria, unidad,
//               cantidad, valorUnitario, descuento, subtotal, idLote, codigoLote, fechaVencimiento }] }
//   Pantalla: { id, fecha 'dd/mm/yyyy', proveedorId, categoria, estado 'Registrada'|'Anulado', numeroFactura,
//               fechaFactura, horaFacturacion, descuento, ivaTotal, total, notas, detalle: [{ idInsumo, nombre, ... }] }
// Proveedores e insumos se leen y se crean con los servicios de sus módulos.
import { http } from '@shared/api/http'
import { createProveedor, fetchProveedores } from '@features/proveedores/services/proveedoresService'
import { createInsumo, fetchCatalogosInsumo, fetchInsumos } from '@features/insumos/services/insumosService'
import { CATEGORIA_MIXTA, ESTADO } from '../constants/compras.constants'

const ESTADO_A_PANTALLA = { registrada: ESTADO.REGISTRADA, anulada: ESTADO.ANULADO }

const pad = (n) => String(n).padStart(2, '0')
// Fecha de registro (ISO) → "dd/mm/yyyy" en la hora local
const fechaCorta = (iso) => {
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

// La categoría de la orden se deriva de sus insumos: una sola → esa; varias → "Mixto"
const categoriaDe = (detalle) => {
  const categorias = new Set(detalle.map((l) => l.categoria).filter(Boolean))
  if (categorias.size === 1) return [...categorias][0]
  return categorias.size > 1 ? CATEGORIA_MIXTA : ''
}

const aPantalla = (c) => ({
  id: c.id,
  fecha: fechaCorta(c.fechaRegistro),
  proveedorId: c.idProveedor,
  categoria: categoriaDe(c.detalle),
  estado: ESTADO_A_PANTALLA[c.estado] ?? c.estado,
  numeroFactura: c.numeroFactura,
  fechaFactura: c.fechaFactura,
  horaFacturacion: c.horaFactura ?? '',
  descuento: c.descuento,
  ivaTotal: c.ivaTotal,
  total: c.total,
  notas: c.notas ?? '',
  detalle: c.detalle.map((l) => ({
    idInsumo: l.idInsumo,
    nombre: l.insumo,
    unidad: l.unidad,
    cantidad: l.cantidad,
    valorUnitario: l.valorUnitario,
    descuento: l.descuento,
    subtotal: l.subtotal,
    idLote: l.idLote,
    codigoLote: l.codigoLote,
    fechaVencimiento: l.fechaVencimiento,
  })),
})

// Lo que arma el formulario (construirCompra) → lo que recibe la API
const aApi = (datos) => ({
  idProveedor: Number(datos.proveedorId),
  numeroFactura: datos.numeroFactura,
  fechaFactura: datos.fechaFactura,
  horaFactura: datos.horaFacturacion || null,
  descuento: Number(datos.descuento) || 0,
  ivaTotal: Number(datos.ivaTotal) || 0,
  notas: datos.notas || null,
  detalle: datos.detalle.map((l) => ({
    idInsumo: Number(l.idInsumo),
    cantidad: Number(l.cantidad),
    valorUnitario: Number(l.valorUnitario),
    descuento: Number(l.descuento) || 0,
    fechaVencimiento: l.fechaVencimiento,
  })),
})

// Insumo del módulo Insumos → la forma que usa Compras
const aInsumoCompra = (insumo) => ({
  id: insumo.id,
  nombre: insumo.nombre,
  unidad: insumo.unidad ?? '',
  categoria: insumo.categoria ?? '',
  activo: insumo.estado !== false,
})

export const comprasService = {
  async obtenerCompras() {
    return (await http.get('/compras')).map(aPantalla)
  },

  // Todos los proveedores e insumos (también los inactivos, para mostrar compras viejas);
  // el formulario de nueva compra solo ofrece los activos.
  // categorias: las de insumos (el formulario rápido ofrece solo las activas) · unidades: kg, L, und
  async obtenerCatalogos() {
    const [proveedores, insumos, { categorias, unidadesStock }] = await Promise.all([
      fetchProveedores(),
      fetchInsumos(),
      fetchCatalogosInsumo(),
    ])
    return {
      proveedores: proveedores.map((p) => ({ id: p.id, nombre: p.nombre, activo: p.estado !== false })),
      insumos: insumos.map(aInsumoCompra),
      categorias,
      unidades: unidadesStock,
    }
  },

  // Se crea en el módulo de Proveedores (activo: se crea para comprarle)
  async crearProveedor(datos) {
    const nuevo = await createProveedor({ ...datos, estado: true })
    return { id: nuevo.id, nombre: nuevo.nombre, activo: true }
  },

  // Se crea en el módulo de Insumos (activo, sin stock: el stock llega con la compra)
  async crearInsumo(datos) {
    return aInsumoCompra(await createInsumo({ ...datos, estado: true }))
  },

  async crearCompra(datos) {
    return aPantalla(await http.post('/compras', aApi(datos)))
  },

  // Solo se puede anular (y no hay vuelta atrás)
  async cambiarEstado(id, nuevoEstado) {
    if (nuevoEstado !== ESTADO.ANULADO) throw new Error('Una compra solo se puede anular')
    return aPantalla(await http.patch(`/compras/${id}/estado`, { estado: 'anulada' }))
  },
}
