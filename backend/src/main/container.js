// Composition root: único lugar donde se conectan implementaciones concretas con casos de uso.
import { InMemoryVentaRepository } from '../infrastructure/ventas/InMemoryVentaRepository.js'
import { InMemoryCatalogoClientes, InMemoryCatalogoProductos } from '../infrastructure/catalogos/InMemoryCatalogos.js'
import { InMemoryUsuarioRepository } from '../infrastructure/auth/InMemoryUsuarioRepository.js'
import { JwtTokenService } from '../infrastructure/auth/JwtTokenService.js'

import { ListarVentas } from '../application/ventas/ListarVentas.js'
import { ObtenerVenta } from '../application/ventas/ObtenerVenta.js'
import { CrearVenta } from '../application/ventas/CrearVenta.js'
import { CambiarEstadoVenta } from '../application/ventas/CambiarEstadoVenta.js'
import { RegistrarAbono } from '../application/ventas/RegistrarAbono.js'

import { CrearProducto } from '../application/productos/CrearProducto.js'
import { ListarProductos } from '../application/productos/ListarProductos.js'
import { ObtenerProducto } from '../application/productos/ObtenerProducto.js'
import { ActualizarProducto } from '../application/productos/ActualizarProducto.js'
import { CambiarEstadoProducto } from '../application/productos/CambiarEstadoProducto.js'
import { EliminarProducto } from '../application/productos/EliminarProducto.js'

import { InMemoryPedidoRepository } from '../infrastructure/pedidos/InMemoryPedidoRepository.js'
import { ListarPedidos } from '../application/pedidos/ListarPedidos.js'
import { ObtenerPedido } from '../application/pedidos/ObtenerPedido.js'
import { CrearPedido } from '../application/pedidos/CrearPedido.js'
import { CambiarEstadoPedido } from '../application/pedidos/CambiarEstadoPedido.js'
import { RegistrarAbonoPedido } from '../application/pedidos/RegistrarAbonoPedido.js'

import { Login } from '../application/auth/Login.js'
import { config } from './config.js'
import { crearDb, crearPool } from '../infrastructure/database/db.js'
import { CategoriaRepositoryInMemory } from '../infrastructure/categorias/CategoriaRepositoryInMemory.js'
import { CategoriaRepositoryPostgres } from '../infrastructure/categorias/CategoriaRepositoryPostgres.js'
import { CatalogoRepositoryInMemory, CatalogoRepositoryPostgres } from '../infrastructure/catalogos/CatalogoRepositories.js'
import { crearCasosCategorias } from '../application/categorias/casosCategorias.js'
import { ProveedorRepositoryInMemory, ProveedorRepositoryPostgres } from '../infrastructure/proveedores/ProveedorRepositories.js'
import { crearCasosProveedores } from '../application/proveedores/casosProveedores.js'
import { InsumoRepositoryInMemory, InsumoRepositoryPostgres } from '../infrastructure/insumos/InsumoRepositories.js'
import { crearCasosInsumos } from '../application/insumos/casosInsumos.js'
import { CompraRepositoryInMemory, CompraRepositoryPostgres } from '../infrastructure/compras/CompraRepositories.js'
import { crearCasosCompras } from '../application/compras/casosCompras.js'
import { ProductoRepositoryInMemory, ProductoRepositoryPostgres } from '../infrastructure/productos/ProductoRepositories.js'
import { OrdenRepositoryInMemory, OrdenRepositoryPostgres } from '../infrastructure/produccion/OrdenRepositories.js'
import { crearCasosProduccion } from '../application/produccion/casosProduccion.js'

// Un solo pool por proceso, aunque el contenedor se arme varias veces
let dbCompartida
function dbPorDefecto() {
  if (dbCompartida === undefined) dbCompartida = crearDb(crearPool(config))
  return dbCompartida
}

export async function buildContainer(overrides = {}) {
  // Base de datos: null = sin DATABASE_URL, el backend trabaja en memoria.
  // Al conectar un módulo: `db ? new XRepositoryPostgres({ db }) : new InMemoryXRepository()`
  const db = overrides.db !== undefined ? overrides.db : dbPorDefecto()
  const persistencia = db ? 'postgres' : 'memoria'

  // Catálogos (fase 4.2): unidades, franjas y categorías
  const catalogoRepository = overrides.catalogoRepository ??
    (db ? new CatalogoRepositoryPostgres({ db }) : new CatalogoRepositoryInMemory())
  const categoriaRepository = overrides.categoriaRepository ??
    (db ? new CategoriaRepositoryPostgres({ db }) : new CategoriaRepositoryInMemory())
  const categorias = overrides.categorias ?? crearCasosCategorias({ categoriaRepository })

  // Proveedores e insumos (fase 4.3)
  const proveedorRepository = overrides.proveedorRepository ??
    (db ? new ProveedorRepositoryPostgres({ db }) : new ProveedorRepositoryInMemory())
  const proveedores = overrides.proveedores ?? crearCasosProveedores({ proveedorRepository })
  const insumoRepository = overrides.insumoRepository ??
    (db ? new InsumoRepositoryPostgres({ db }) : new InsumoRepositoryInMemory({ categoriaRepository, catalogoRepository }))
  const insumos = overrides.insumos ?? crearCasosInsumos({ insumoRepository, categoriaRepository, catalogoRepository })

  // Compras y lotes (fase 4.4). En memoria, los lotes se guardan en el repositorio de insumos.
  const compraRepository = overrides.compraRepository ??
    (db ? new CompraRepositoryPostgres({ db }) : new CompraRepositoryInMemory({ insumoRepository, proveedorRepository }))
  const compras = overrides.compras ??
    crearCasosCompras({ compraRepository, proveedorRepository, insumoRepository, hoy: overrides.hoy })

  const tokenService = overrides.tokenService ?? new JwtTokenService({
    secret: config.JWT_SECRET,
    expiresIn: config.JWT_EXPIRES_IN,
  })

  const usuarioRepository = overrides.usuarioRepository ?? await InMemoryUsuarioRepository.conAdminSemilla({
    email: config.SEED_ADMIN_EMAIL,
    password: config.SEED_ADMIN_PASSWORD,
  })

  const login = overrides.login ?? new Login({ usuarioRepository, tokenService })
  const auth = overrides.auth ?? { login }

  const ventaRepository = overrides.ventaRepository ?? new InMemoryVentaRepository()
  const catalogoClientes = overrides.catalogoClientes ?? new InMemoryCatalogoClientes()
  const catalogoProductos = overrides.catalogoProductos ?? new InMemoryCatalogoProductos()

  // Productos y fichas técnicas (fase 4.5)
  const productoRepository = overrides.productoRepository ??
    (db ? new ProductoRepositoryPostgres({ db }) : new ProductoRepositoryInMemory({ categoriaRepository }))
  const depsProducto = { productoRepository, categoriaRepository, insumoRepository }
  const productos = overrides.productos ?? {
    crearProducto: new CrearProducto(depsProducto),
    listarProductos: new ListarProductos({ productoRepository }),
    obtenerProducto: new ObtenerProducto({ productoRepository }),
    actualizarProducto: new ActualizarProducto(depsProducto),
    cambiarEstadoProducto: new CambiarEstadoProducto({ productoRepository }),
    eliminarProducto: new EliminarProducto({ productoRepository }),
  }

  // Órdenes de producción (fase 4.6). En memoria, los lotes y el stock viven en los repositorios de insumos y productos.
  const ordenRepository = overrides.ordenRepository ??
    (db ? new OrdenRepositoryPostgres({ db }) : new OrdenRepositoryInMemory({ insumoRepository, productoRepository }))
  const produccion = overrides.produccion ??
    crearCasosProduccion({ ordenRepository, productoRepository, usuarioRepository, catalogoRepository, reloj: overrides.reloj })

  const ventas = overrides.ventas ?? {
    listarVentas: new ListarVentas({ ventaRepository }),
    obtenerVenta: new ObtenerVenta({ ventaRepository }),
    crearVenta: new CrearVenta({ ventaRepository, catalogoClientes, catalogoProductos }),
    cambiarEstadoVenta: new CambiarEstadoVenta({ ventaRepository }),
    registrarAbono: new RegistrarAbono({ ventaRepository }),
    usuarioRepository,
  }

  const pedidoRepository = overrides.pedidoRepository ?? new InMemoryPedidoRepository()
  const pedidos = overrides.pedidos ?? {
    listarPedidos: new ListarPedidos({ pedidoRepository }),
    obtenerPedido: new ObtenerPedido({ pedidoRepository }),
    crearPedido: new CrearPedido({ pedidoRepository, catalogoProductos, catalogoClientes }),
    cambiarEstadoPedido: new CambiarEstadoPedido({ pedidoRepository }),
    registrarAbonoPedido: new RegistrarAbonoPedido({ pedidoRepository }),
  }

  return {
    db,
    persistencia,
    catalogoRepository,
    categorias,
    proveedores,
    insumos,
    compras,
    auth,
    tokenService,
    usuarioRepository,
    productos,
    ventas,
    pedidos,
    catalogoClientes,
    catalogoProductos,
    productoRepository,
    ordenRepository,
    produccion,
  }
}
