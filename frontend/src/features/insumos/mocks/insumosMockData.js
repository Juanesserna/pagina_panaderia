// TEMPORAL: datos de ejemplo (reflejan tb_insumo, tb_categoria, tb_unidad_medida y lotes).
// Se eliminan cuando exista el backend real.

export const initialCategorias = [
  { id: 1, nombre: 'Harinas y Cereales', tipo: 'Insumo' },
  { id: 2, nombre: 'Lácteos y Grasas', tipo: 'Insumo' },
  { id: 3, nombre: 'Endulzantes y Azúcares', tipo: 'Insumo' },
  { id: 4, nombre: 'Levaduras y Leudantes', tipo: 'Insumo' },
  { id: 5, nombre: 'Esencias y Especias', tipo: 'Insumo' },
]

export const initialUnidadesMedida = [
  // Stock en kg, L o und; g y ml solo se usan en la ficha técnica (por unidad de producto)
  { id: 1, nombre: 'Kilogramo', abreviatura: 'kg' },
  { id: 2, nombre: 'Gramo', abreviatura: 'g' },
  { id: 3, nombre: 'Litro', abreviatura: 'L' },
  { id: 4, nombre: 'Mililitro', abreviatura: 'ml' },
  { id: 5, nombre: 'Unidad', abreviatura: 'und' },
]

export const initialInsumos = [
  {
    id: 1001,
    nombre: 'Harina de Trigo Fortificada Multipropósito',
    descripcion: 'Harina de trigo de alta calidad para pan artesanal',
    idCategoria: 1,
    idUnidadMedida: 1,
    stockActual: 8,
    stockMinimo: 50,
    costoMaximo: 2350,
    estado: true,
    lotes: [
      {
        id: 14,
        idCompra: 41,
        codigoLote: 'LT-20260530-00014',
        cantidadRecibida: 5,
        cantidadDisponible: 3,
        fechaRecepcion: '2026-05-30',
        fechaVencimiento: '2026-07-20',
      },
      {
        id: 12,
        idCompra: 45,
        codigoLote: 'LT-20260622-00012',
        cantidadRecibida: 5,
        cantidadDisponible: 5,
        fechaRecepcion: '2026-06-22',
        fechaVencimiento: '2026-08-15',
      },
    ],
  },
  {
    id: 1002,
    nombre: 'Mantequilla Sin Sal 80% Grasa',
    descripcion: 'Mantequilla sin sal para repostería fina',
    idCategoria: 2,
    idUnidadMedida: 1,
    stockActual: 65,
    stockMinimo: 20,
    costoMaximo: 6400,
    estado: true,
    lotes: [
      {
        id: 31,
        idCompra: 46,
        codigoLote: 'LT-20260618-00031',
        cantidadRecibida: 25,
        cantidadDisponible: 25,
        fechaRecepcion: '2026-06-18',
        fechaVencimiento: '2026-07-15',
      },
    ],
  },
  {
    id: 1003,
    nombre: 'Azúcar Refinada Blanco Especial',
    descripcion: 'Azúcar blanca refinada de caña',
    idCategoria: 3,
    idUnidadMedida: 1,
    stockActual: 180,
    stockMinimo: 30,
    costoMaximo: 1800,
    estado: true,
    lotes: [],
  },
  {
    id: 1004,
    nombre: 'Levadura Fresca en Pasta',
    descripcion: 'Levadura fresca para fermentación de panes',
    idCategoria: 4,
    idUnidadMedida: 1,
    stockActual: 0,
    stockMinimo: 5,
    costoMaximo: 0,
    estado: false,
    lotes: [],
  },
  {
    id: 1005,
    nombre: 'Esencia de Vainilla Negra',
    descripcion: 'Extracto puro de vainilla',
    idCategoria: 5,
    idUnidadMedida: 3,
    stockActual: 0.89,
    stockMinimo: 0.2,
    costoMaximo: 350000,
    estado: true,
    lotes: [],
  },
]
