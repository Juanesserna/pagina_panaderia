// Datos de ejemplo (mock) del módulo "compras".
// TEMPORAL: se elimina cuando las pantallas lean de la API (ver services/comprasService.js).
// Aquí NO van constantes ni reglas de negocio: eso vive en constants/ y utils/.
//
// Los proveedores y los insumos NO viven aquí: se leen de sus módulos (features/proveedores y
// features/insumos). Estas órdenes usan sus ids y coinciden con los lotes que ya muestra Insumos.

// Forma de una orden de compra (refleja tb_compras + tb_detalle_compra + tb_lote):
//  - fecha: "dd/mm/yyyy" (fecha_solicitud) · fechaFactura y fechaVencimiento: "yyyy-mm-dd"
//  - dinero en pesos (número, sin formato); el formato se aplica al mostrarlo
//  - descuento (general) y descuento de cada línea: porcentaje 0-100
//  - iva de cada línea: valor en pesos · ivaTotal: suma de esos IVA o el valor que se ajustó a mano
//  - subtotal de la línea = cantidad × valorUnitario − descuento de la línea (sin IVA)
//  - total = suma de subtotales − descuento general + ivaTotal
//  - idLote / codigoLote: el lote que la compra creó en el insumo
export const initialCompras = [
  {
    id: 46,
    fecha: '18/06/2026',
    proveedorId: 2002,
    categoria: 'Lácteos y Grasas',
    estado: 'Registrada',
    numeroFactura: 'LP-88123',
    fechaFactura: '2026-06-18',
    horaFacturacion: '14:15',
    descuento: 0,
    ivaTotal: 30400,
    total: 190400,
    detalle: [
      {
        idInsumo: 1002, nombre: 'Mantequilla Sin Sal 80% Grasa', unidad: 'kg', cantidad: 25,
        valorUnitario: 6400, descuento: 0, iva: 30400, subtotal: 160000,
        idLote: 31, codigoLote: 'LT-20260618-00031', fechaVencimiento: '2026-07-15',
      },
    ],
    notas: 'Llegó refrigerada, sin novedad.',
  },
  {
    id: 45,
    fecha: '22/06/2026',
    proveedorId: 2001,
    categoria: 'Harinas y Cereales',
    estado: 'Registrada',
    numeroFactura: 'FET-00921',
    fechaFactura: '2026-06-22',
    horaFacturacion: '08:30',
    descuento: 0,
    ivaTotal: 0,
    total: 11750,
    detalle: [
      {
        idInsumo: 1001, nombre: 'Harina de Trigo Fortificada Multipropósito', unidad: 'kg', cantidad: 5,
        valorUnitario: 2350, descuento: 0, iva: 0, subtotal: 11750,
        idLote: 12, codigoLote: 'LT-20260622-00012', fechaVencimiento: '2026-08-15',
      },
    ],
    notas: 'Entrega verificada en bodega central.',
  },
  {
    id: 41,
    fecha: '30/05/2026',
    proveedorId: 2001,
    categoria: 'Harinas y Cereales',
    estado: 'Registrada',
    numeroFactura: 'FET-00874',
    fechaFactura: '2026-05-30',
    horaFacturacion: '',
    descuento: 0,
    ivaTotal: 0,
    total: 11000,
    detalle: [
      {
        idInsumo: 1001, nombre: 'Harina de Trigo Fortificada Multipropósito', unidad: 'kg', cantidad: 5,
        valorUnitario: 2200, descuento: 0, iva: 0, subtotal: 11000,
        idLote: 14, codigoLote: 'LT-20260530-00014', fechaVencimiento: '2026-07-20',
      },
    ],
    notas: '',
  },
]
