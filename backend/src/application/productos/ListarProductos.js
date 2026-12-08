export class ListarProductos {
  constructor({ productoRepository }) {
    this.productoRepository = productoRepository
  }

  async execute({ buscar, idCategoria, estado, tipo, esVendible, pagina = 1, limite = 10 } = {}) {
    const { datos, ...meta } = await this.productoRepository.buscarConFiltros({
      buscar, idCategoria, estado, tipo, esVendible, pagina: Number(pagina), limite: Number(limite),
    })
    return { ...meta, items: datos }
  }
}
