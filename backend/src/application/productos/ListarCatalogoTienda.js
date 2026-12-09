// Catálogo público de la tienda: lo que un visitante puede comprar, sin iniciar sesión.
// Solo productos activos con stock (incluye stock bajo), vendibles y hechos en la panadería
// (quedan fuera los de reventa). Devuelve solo los datos que muestra la tienda: nada de stock,
// recetas ni costos.
const ESTADOS_EN_VENTA = ['ACTIVO', 'STOCK_BAJO']
const POR_PAGINA = 200

const aProductoTienda = (p) => ({
  id: p.id,
  nombre: p.nombre,
  idCategoria: p.idCategoria,
  categoria: p.categoria,
  precio: Number(p.precio) || 0,
  imagen: p.imagen ?? null,
  unidadMedida: p.unidadMedida,
})

export class ListarCatalogoTienda {
  constructor({ productoRepository }) {
    this.productoRepository = productoRepository
  }

  async execute() {
    const productos = []
    for (const estado of ESTADOS_EN_VENTA) {
      let pagina = 1
      let totalPaginas
      do {
        const r = await this.productoRepository.buscarConFiltros({ estado, esVendible: true, pagina, limite: POR_PAGINA })
        productos.push(...r.datos)
        totalPaginas = r.totalPaginas || 1
        pagina += 1
      } while (pagina <= totalPaginas)
    }
    return productos
      .filter((p) => p.requiereProduccion !== false)
      .sort((a, b) => a.id - b.id)
      .map(aProductoTienda)
  }
}
