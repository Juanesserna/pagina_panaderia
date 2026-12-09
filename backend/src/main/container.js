// Composition root: único lugar donde se conectan implementaciones concretas con casos de uso.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { UsuarioRepositoryInMemory, UsuarioRepositoryPostgres } from '../infrastructure/auth/UsuarioRepositories.js'
import { JwtTokenService } from '../infrastructure/auth/JwtTokenService.js'

import { ClienteRepositoryInMemory, ClienteRepositoryPostgres } from '../infrastructure/clientes/ClienteRepositories.js'
import { crearCasosClientes } from '../application/clientes/casosClientes.js'
import { crearCasosMisPedidos } from '../application/ventas/casosMisPedidos.js'
import { crearCasosDashboard } from '../application/dashboard/casosDashboard.js'
import { crearCasosNotificaciones } from '../application/notificaciones/casosNotificaciones.js'
import { NotificacionRepositoryInMemory, NotificacionRepositoryPostgres } from '../infrastructure/notificaciones/NotificacionRepositories.js'
import { EmpleadoRepositoryInMemory, EmpleadoRepositoryPostgres } from '../infrastructure/empleados/EmpleadoRepositories.js'
import { crearCasosEmpleados } from '../application/empleados/casosEmpleados.js'
import { crearCasosCuentas } from '../application/auth/casosCuentas.js'
import { crearCasosRoles } from '../application/auth/casosRoles.js'
import { crearCorreo } from '../infrastructure/correo/correo.js'
import { VentaRepositoryInMemory, VentaRepositoryPostgres } from '../infrastructure/ventas/VentaRepositories.js'
import { crearCasosVentas } from '../application/ventas/casosVentas.js'
import { AlmacenArchivosDisco, AlmacenArchivosMemoria, AlmacenArchivosSupabase } from '../infrastructure/archivos/AlmacenArchivos.js'

import { CrearProducto } from '../application/productos/CrearProducto.js'
import { ListarProductos } from '../application/productos/ListarProductos.js'
import { ListarCatalogoTienda } from '../application/productos/ListarCatalogoTienda.js'
import { ObtenerProducto } from '../application/productos/ObtenerProducto.js'
import { ActualizarProducto } from '../application/productos/ActualizarProducto.js'
import { CambiarEstadoProducto } from '../application/productos/CambiarEstadoProducto.js'
import { EliminarProducto } from '../application/productos/EliminarProducto.js'

import { crearCasosPedidos } from '../application/pedidos/casosPedidos.js'

import { crearCasosAuth } from '../application/auth/casosAuth.js'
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

// Comprobantes: Supabase Storage si está configurado; si no, en pruebas en memoria y en desarrollo en disco
function almacenPorDefecto() {
  if (config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY) {
    return new AlmacenArchivosSupabase({
      url: config.SUPABASE_URL, llave: config.SUPABASE_SERVICE_ROLE_KEY, bucket: config.SUPABASE_BUCKET_COMPROBANTES,
    })
  }
  if (config.NODE_ENV === 'test') return new AlmacenArchivosMemoria()
  return new AlmacenArchivosDisco({ carpeta: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.archivos') })
}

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

  // Cuentas (fase 4.9a). Sin base: un Gerente en memoria con SEED_ADMIN_* (pruebas y desarrollo).
  const usuarioRepository = overrides.usuarioRepository ?? (db
    ? new UsuarioRepositoryPostgres({ db })
    : await UsuarioRepositoryInMemory.conAdminSemilla({ email: config.SEED_ADMIN_EMAIL, password: config.SEED_ADMIN_PASSWORD }))
  const auth = overrides.auth ?? crearCasosAuth({ usuarioRepository, tokenService, ahora: overrides.relojSesion })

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
  const tienda = overrides.tienda ?? {
    listarCatalogoTienda: new ListarCatalogoTienda({ productoRepository }),
  }

  // Órdenes de producción (fase 4.6). En memoria, los lotes y el stock viven en los repositorios de insumos y productos.
  const ordenRepository = overrides.ordenRepository ??
    (db ? new OrdenRepositoryPostgres({ db }) : new OrdenRepositoryInMemory({ insumoRepository, productoRepository }))
  // Notificaciones (fase 5): las crean los módulos en el momento del evento y la revisión de inventario
  const notificacionRepository = overrides.notificacionRepository ??
    (db ? new NotificacionRepositoryPostgres({ db }) : new NotificacionRepositoryInMemory())
  const notificaciones = overrides.notificaciones ?? crearCasosNotificaciones({
    notificacionRepository, insumos, productoRepository, reloj: overrides.reloj, log: overrides.log,
  })

  const produccion = overrides.produccion ?? crearCasosProduccion({
    ordenRepository, productoRepository, usuarioRepository, catalogoRepository, notificaciones, reloj: overrides.reloj,
  })

  // Clientes, ventas y pedidos (fase 4.7). En memoria, el stock vive en el repositorio de productos.
  // Un pedido es una venta con canal "encargo": comparten repositorio.
  const clienteRepository = overrides.clienteRepository ??
    (db ? new ClienteRepositoryPostgres({ db }) : new ClienteRepositoryInMemory())
  // En memoria, la cuenta de un cliente se vincula con este repositorio (en PostgreSQL, por tb_clientes.id_usuario)
  if (usuarioRepository instanceof UsuarioRepositoryInMemory && !usuarioRepository.clientes) usuarioRepository.clientes = clienteRepository
  const clientes = overrides.clientes ?? crearCasosClientes({ clienteRepository })

  // Empleados (fase 4.8)
  const empleadoRepository = overrides.empleadoRepository ??
    (db ? new EmpleadoRepositoryPostgres({ db }) : new EmpleadoRepositoryInMemory())
  const empleados = overrides.empleados ?? crearCasosEmpleados({ empleadoRepository, usuarioRepository })

  // Usuarios, roles, invitaciones y recuperación (fase 4.9b)
  const correo = overrides.correo ?? crearCorreo(config)
  const cuentas = overrides.cuentas ?? crearCasosCuentas({
    usuarioRepository, empleadoRepository, sesiones: auth, correo, urlApp: config.APP_URL, ahora: overrides.relojSesion,
  })
  const roles = overrides.roles ?? crearCasosRoles({ usuarioRepository, sesiones: auth })
  const almacenArchivos = overrides.almacenArchivos ?? almacenPorDefecto()
  const ventaRepository = overrides.ventaRepository ??
    (db ? new VentaRepositoryPostgres({ db }) : new VentaRepositoryInMemory({ productoRepository, clienteRepository, ordenRepository }))
  const ventas = overrides.ventas ?? crearCasosVentas({
    ventaRepository, productoRepository, clienteRepository, usuarioRepository, almacenArchivos, reloj: overrides.reloj,
  })

  const pedidos = overrides.pedidos ?? crearCasosPedidos({
    ventaRepository, productoRepository, clienteRepository, usuarioRepository, almacenArchivos, produccion, reloj: overrides.reloj,
  })

  // Tienda con sesión de cliente: checkout y Mis pedidos (fase 4.9c)
  const misPedidos = overrides.misPedidos ?? crearCasosMisPedidos({
    ventaRepository, productoRepository, usuarioRepository, almacenArchivos, notificaciones, reloj: overrides.reloj,
  })

  const dashboard = overrides.dashboard ?? crearCasosDashboard({ ventaRepository, compras, reloj: overrides.reloj })

  return {
    db,
    dashboard,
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
    tienda,
    misPedidos,
    notificaciones,
    notificacionRepository,
    clientes,
    clienteRepository,
    empleados,
    cuentas,
    roles,
    correo,
    limiteIntentos: overrides.limiteIntentos, // solo pruebas
    empleadoRepository,
    ventaRepository,
    almacenArchivos,
    ventas,
    pedidos,
    productoRepository,
    ordenRepository,
    produccion,
  }
}
