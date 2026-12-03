import { formatFecha } from '@features/produccion/utils/produccionHelpers'

// TEMPORAL: datos de ejemplo. En el paso de hooks/services esto deja de importarse desde la página.

// Receta de insumos por producto: cuánto de cada insumo se necesita por unidad producida.
// En una integración real esto vendría de la base de datos de formulaciones.
export const recetasProductos = {
  Jugo: [
    { nombre: 'Fruta (naranja)', cantidad: 0.3, unidad: 'kg' },
    { nombre: 'Azúcar', cantidad: 0.02, unidad: 'kg' },
    { nombre: 'Agua', cantidad: 0.15, unidad: 'l' },
  ],
  Pan: [
    { nombre: 'Harina de trigo', cantidad: 0.1, unidad: 'kg' },
    { nombre: 'Levadura', cantidad: 0.005, unidad: 'kg' },
    { nombre: 'Sal', cantidad: 0.002, unidad: 'kg' },
    { nombre: 'Mantequilla', cantidad: 0.01, unidad: 'kg' },
  ],
  'Palito Q': [
    { nombre: 'Harina de maíz', cantidad: 0.08, unidad: 'kg' },
    { nombre: 'Queso en polvo', cantidad: 0.03, unidad: 'kg' },
    { nombre: 'Aceite vegetal', cantidad: 0.005, unidad: 'l' },
    { nombre: 'Sal', cantidad: 0.002, unidad: 'kg' },
  ],
  'Palito G': [
    { nombre: 'Harina de maíz', cantidad: 0.12, unidad: 'kg' },
    { nombre: 'Queso en polvo', cantidad: 0.04, unidad: 'kg' },
    { nombre: 'Aceite vegetal', cantidad: 0.008, unidad: 'l' },
    { nombre: 'Sal', cantidad: 0.003, unidad: 'kg' },
  ],
  'Pastel P': [
    { nombre: 'Harina de trigo', cantidad: 0.15, unidad: 'kg' },
    { nombre: 'Huevo', cantidad: 0.05, unidad: 'kg' },
    { nombre: 'Azúcar', cantidad: 0.08, unidad: 'kg' },
    { nombre: 'Mantequilla', cantidad: 0.06, unidad: 'kg' },
  ],
  'Pastel H': [
    { nombre: 'Harina de trigo', cantidad: 0.15, unidad: 'kg' },
    { nombre: 'Huevo', cantidad: 0.05, unidad: 'kg' },
    { nombre: 'Azúcar', cantidad: 0.08, unidad: 'kg' },
    { nombre: 'Chocolate', cantidad: 0.07, unidad: 'kg' },
    { nombre: 'Mantequilla', cantidad: 0.04, unidad: 'kg' },
  ],
  'Pastel A': [
    { nombre: 'Harina de trigo', cantidad: 0.15, unidad: 'kg' },
    { nombre: 'Huevo', cantidad: 0.05, unidad: 'kg' },
    { nombre: 'Arequipe', cantidad: 0.09, unidad: 'kg' },
    { nombre: 'Mantequilla', cantidad: 0.04, unidad: 'kg' },
  ],
  'Palito GQ': [
    { nombre: 'Harina de maíz', cantidad: 0.1, unidad: 'kg' },
    { nombre: 'Queso en polvo', cantidad: 0.05, unidad: 'kg' },
    { nombre: 'Aceite vegetal', cantidad: 0.006, unidad: 'l' },
    { nombre: 'Sal', cantidad: 0.002, unidad: 'kg' },
    { nombre: 'Ajo en polvo', cantidad: 0.001, unidad: 'kg' },
  ],
}

// Minutos de producción por unidad. TEMPORAL: será el campo "tiempo de producción" de Productos.
export const tiemposProduccion = {
  Jugo: 3,
  Pan: 5,
  'Palito Q': 4,
  'Palito G': 4,
  'Pastel P': 15,
  'Pastel H': 20,
  'Pastel A': 20,
  'Palito GQ': 5,
  // Productos que se venden en Pedidos (todavía sin ficha técnica).
  'Pan francés': 3,
  Croissant: 6,
  'Pan integral': 5,
  'Torta de chocolate': 40,
  'Empanada de pollo': 5,
  'Muffin de arándano': 4,
  Baguette: 6,
  'Donut glaseado': 4,
  'Pan dulce': 4,
  'Galletas de avena': 2,
  'Cupcake de vainilla': 4,
  'Pan de yema': 5,
}

// Unidad de medida por producto (abreviatura). TEMPORAL: será el campo "id_unidad_medida" de Productos.
export const unidadesProducto = {
  Jugo: 'L',
  Pan: 'und',
  'Palito Q': 'und',
  'Palito G': 'und',
  'Pastel P': 'und',
  'Pastel H': 'und',
  'Pastel A': 'und',
  'Palito GQ': 'und',
  'Pan francés': 'und',
  Croissant: 'und',
  'Pan integral': 'und',
  'Torta de chocolate': 'und',
  'Empanada de pollo': 'und',
  'Muffin de arándano': 'und',
  Baguette: 'und',
  'Donut glaseado': 'und',
  'Pan dulce': 'und',
  'Galletas de avena': 'und',
  'Cupcake de vainilla': 'und',
  'Pan de yema': 'und',
}

// Fecha de ejemplo relativa a hoy, para tener órdenes recientes en los datos de prueba.
const haceMinutos = (minutos) => formatFecha(new Date(Date.now() - minutos * 60000))

// Calcula el total consolidado de insumos para todos los ítems de una orden,

// Catálogo de productos disponibles para armar una orden (panel "Nueva orden" / "Editar").
export const catalogoProductos = Object.keys(tiemposProduccion)

// Usuario actualmente autenticado en el sistema (operador que registra la orden manualmente
// desde este panel). En una integración real este dato debe obtenerse del contexto de
// autenticación / sesión activa, no de un valor fijo como aquí.
export const usuarioAutenticado = { nombre: 'Andrea Gómez', nit: '1020304050', rol: 'admin' }

// Entrega del pedido 101 (la misma que en los datos de Pedidos): mañana a las 15:00.
const entregaPedido101 = `${haceMinutos(-24 * 60).split(' ')[0]} 15:00`

// `ventaId`: pedido asociado. Esas órdenes no se pueden eliminar.
export const initialOrdenes = [
  // Automática: sin empleado asociado. 30 unidades = cantidad mínima de producción de ejemplo.
  {
    id: 11,
    producto: 'Automatica',
    items: [{ nombre: 'Palito Q', unidadMedida: 'und', cantidadSolicitada: 30, cantidadProducida: null, estadoActual: 'pendiente', fechaEstado: haceMinutos(5) }],
    fechaSolicitud: haceMinutos(5),
    fechaFabricacion: '',
    estado: 'pendiente',
    historial: [{ estado: 'pendiente', fechaEstado: haceMinutos(5) }],
    generadoPor: null,
  },
  // A tiempo y asociada al pedido 101: se planifica según su entrega.
  {
    id: 10,
    producto: 'Manual',
    items: [
      { nombre: 'Torta de chocolate', unidadMedida: 'und', cantidadSolicitada: 1, cantidadProducida: null, estadoActual: 'pendiente', fechaEstado: haceMinutos(10) },
      { nombre: 'Croissant', unidadMedida: 'und', cantidadSolicitada: 10, cantidadProducida: null, estadoActual: 'pendiente', fechaEstado: haceMinutos(10) },
      { nombre: 'Empanada de pollo', unidadMedida: 'und', cantidadSolicitada: 5, cantidadProducida: null, estadoActual: 'pendiente', fechaEstado: haceMinutos(10) },
      { nombre: 'Baguette', unidadMedida: 'und', cantidadSolicitada: 6, cantidadProducida: null, estadoActual: 'pendiente', fechaEstado: haceMinutos(10) },
    ],
    fechaSolicitud: haceMinutos(10),
    fechaFabricacion: '',
    fechaEntrega: entregaPedido101,
    ventaId: '101',
    estado: 'pendiente',
    historial: [{ estado: 'pendiente', fechaEstado: haceMinutos(10) }],
    generadoPor: { nombre: 'Andrea Gómez', documento: '1020304050' },
  },
  // Retrasada 1 hora: 120 minutos de producción, solicitada hace 180.
  {
    id: 9,
    producto: 'Manual',
    items: [{ nombre: 'Pan', unidadMedida: 'und', cantidadSolicitada: 24, cantidadProducida: null, estadoActual: 'en proceso', fechaEstado: haceMinutos(170) }],
    fechaSolicitud: haceMinutos(180),
    fechaFabricacion: '',
    estado: 'en proceso',
    historial: [
      { estado: 'pendiente', fechaEstado: haceMinutos(180) },
      { estado: 'en proceso', fechaEstado: haceMinutos(170) },
    ],
    generadoPor: { nombre: 'Andrea Gómez', documento: '1020304050' },
    encargado: '1067890123',
  },
  {
    id: 1,
    producto: 'Manual',
    items: [
      { nombre: 'Pan', unidadMedida: 'und', cantidadSolicitada: 3, cantidadProducida: 3, estadoActual: 'completado', fechaEstado: '20/06/2026 06:10' },
      { nombre: 'Palito G', unidadMedida: 'und', cantidadSolicitada: 2, cantidadProducida: 2, estadoActual: 'completado', fechaEstado: '20/06/2026 06:15' },
    ],
    fechaSolicitud: '20/06/2026 05:30',
    fechaFabricacion: '20/06/2026 06:15',
    estado: 'completado',
    historial: [
      { estado: 'pendiente', fechaEstado: '20/06/2026 05:30' },
      { estado: 'en proceso', fechaEstado: '20/06/2026 05:45' },
      { estado: 'completado', fechaEstado: '20/06/2026 06:15' },
    ],
    generadoPor: { nombre: 'Andrea Gómez', documento: '1020304050' },
  },
  {
    id: 2,
    producto: 'Manual',
    items: [
      { nombre: 'Pastel A', unidadMedida: 'und', cantidadSolicitada: 20, cantidadProducida: 19, estadoActual: 'completado', fechaEstado: '20/06/2026 07:15' },
      { nombre: 'Pastel P', unidadMedida: 'und', cantidadSolicitada: 10, cantidadProducida: 11, estadoActual: 'completado', fechaEstado: '20/06/2026 07:30' },
    ],
    fechaSolicitud: '20/06/2026 06:00',
    fechaFabricacion: '20/06/2026 07:30',
    estado: 'completado',
    historial: [
      { estado: 'pendiente', fechaEstado: '20/06/2026 06:00' },
      { estado: 'en proceso', fechaEstado: '20/06/2026 06:30' },
      { estado: 'completado', fechaEstado: '20/06/2026 07:30' },
    ],
    generadoPor: { nombre: 'Andrea Gómez', documento: '1020304050' },
  },
  {
    id: 3,
    producto: 'Manual',
    items: [{ nombre: 'Palito G', unidadMedida: 'und', cantidadSolicitada: 15, cantidadProducida: null, estadoActual: 'en proceso', fechaEstado: '20/06/2026 07:20' }],
    fechaSolicitud: '20/06/2026 07:00',
    fechaFabricacion: '',
    estado: 'en proceso',
    historial: [
      { estado: 'pendiente', fechaEstado: '20/06/2026 07:00' },
      { estado: 'en proceso', fechaEstado: '20/06/2026 07:20' },
    ],
    generadoPor: { nombre: 'Andrea Gómez', documento: '1020304050' },
    encargado: '1067890123',
  },
  {
    id: 4,
    producto: 'Manual',
    items: [
      { nombre: 'Jugo', unidadMedida: 'L', cantidadSolicitada: 10, cantidadProducida: 10, estadoActual: 'completado', fechaEstado: '20/06/2026 09:15' },
      { nombre: 'Palito Q', unidadMedida: 'und', cantidadSolicitada: 10, cantidadProducida: null, estadoActual: 'en proceso', fechaEstado: '20/06/2026 08:50' },
    ],
    fechaSolicitud: '20/06/2026 08:30',
    fechaFabricacion: '',
    estado: 'en proceso',
    historial: [
      { estado: 'pendiente', fechaEstado: '20/06/2026 08:30' },
      { estado: 'en proceso', fechaEstado: '20/06/2026 08:50' },
    ],
    generadoPor: { nombre: 'Juan Pablo Restrepo', documento: '1015223344' },
    encargado: '1067890123',
  },
  {
    id: 5,
    producto: 'Manual',
    items: [
      { nombre: 'Pastel H', unidadMedida: 'und', cantidadSolicitada: 40, cantidadProducida: null, estadoActual: 'pendiente', fechaEstado: '20/06/2026 09:00' },
      { nombre: 'Palito GQ', unidadMedida: 'und', cantidadSolicitada: 20, cantidadProducida: null, estadoActual: 'pendiente', fechaEstado: '20/06/2026 09:00' },
    ],
    fechaSolicitud: '20/06/2026 09:00',
    fechaFabricacion: '',
    estado: 'pendiente',
    historial: [
      { estado: 'pendiente', fechaEstado: '20/06/2026 09:00' },
    ],
    generadoPor: { nombre: 'Andrea Gómez', documento: '1020304050' },
  },
  {
    id: 6,
    producto: 'Manual',
    items: [{ nombre: 'Palito Q', unidadMedida: 'und', cantidadSolicitada: 30, cantidadProducida: null, estadoActual: 'pendiente', fechaEstado: '20/06/2026 09:30' }],
    fechaSolicitud: '20/06/2026 09:30',
    fechaFabricacion: '',
    estado: 'pendiente',
    historial: [
      { estado: 'pendiente', fechaEstado: '20/06/2026 09:30' },
    ],
    generadoPor: { nombre: 'Andrea Gómez', documento: '1020304050' },
  },
  {
    id: 7,
    producto: 'Manual',
    items: [
      { nombre: 'Palito GQ', unidadMedida: 'und', cantidadSolicitada: 20, cantidadProducida: null, estadoActual: 'pendiente', fechaEstado: '20/06/2026 10:00' },
      { nombre: 'Pastel H', unidadMedida: 'und', cantidadSolicitada: 20, cantidadProducida: null, estadoActual: 'pendiente', fechaEstado: '20/06/2026 10:00' },
    ],
    fechaSolicitud: '20/06/2026 10:00',
    fechaFabricacion: '',
    estado: 'pendiente',
    historial: [
      { estado: 'pendiente', fechaEstado: '20/06/2026 10:00' },
    ],
    generadoPor: { nombre: 'Andrea Gómez', documento: '1020304050' },
  },
  {
    id: 8,
    producto: 'Manual',
    items: [
      { nombre: 'Jugo', unidadMedida: 'L', cantidadSolicitada: 6, cantidadProducida: null, estadoActual: 'pendiente', fechaEstado: '20/06/2026 11:00' },
      { nombre: 'Palito Q', unidadMedida: 'und', cantidadSolicitada: 4, cantidadProducida: null, estadoActual: 'pendiente', fechaEstado: '20/06/2026 11:00' },
    ],
    fechaSolicitud: '20/06/2026 11:00',
    fechaFabricacion: '',
    estado: 'pendiente',
    historial: [
      { estado: 'pendiente', fechaEstado: '20/06/2026 11:00' },
    ],
    generadoPor: { nombre: 'Andrea Gómez', documento: '1020304050' },
  },
]
