import bcrypt from 'bcryptjs'

const ROL_PANADERO = 'Panadero'
import { ConflictError, NotFoundError, ValidationError } from '../../domain/shared/errors.js'
import {
  calcularEstadoOrden,
  calcularFechaPrevista,
  esEstadoFinal,
  esTransicionValida,
  franjaEnCurso,
  insumosDeProducto,
  prepararItems,
} from '../../domain/produccion/Orden.js'

// Casos de uso de Producción. El repositorio de órdenes (memoria o Postgres) cumple:
//   listar() · buscarPorId(id) · crear(datos) · actualizar(id, datos) · cambiarEstadoProducto(id, datos)
//   · cancelar(id, datos) · eliminar(id)
// Al crear o editar, el repositorio revisa que los insumos alcancen y los descuenta de los lotes
// en la misma transacción; al cancelar o eliminar, los devuelve a esos mismos lotes.
// Cada orden trae { id, automatica, idEmpleado, idEncargado, idPedido, fechaSolicitud, fechaPrevista,
// fechaFabricacion, fechaEstado, historial: [{ estado, fecha }], items: [{ idProducto, nombre, unidad,
// cantidadSolicitada, cantidadProducida, estado, fechaEstado }] }. Aquí se le suma el estado calculado.
export function crearCasosProduccion({
  ordenRepository: repo, productoRepository, usuarioRepository, catalogoRepository, notificaciones = null, reloj = () => new Date(),
}) {
  const cuantos = (orden) => `${orden.items.length} ${orden.items.length === 1 ? 'producto' : 'productos'}`
  const conEstado = (orden) => orden && { ...orden, estado: calcularEstadoOrden(orden.items, orden.historial) }

  // Encargados posibles: empleados activos con cuenta activa (con contraseña) y rol Panadero activo
  const encargados = async () => (await usuarioRepository.listar())
    .filter((u) => u.rol === ROL_PANADERO && u.activo && u.passwordHash && u.rolActivo &&
      u.perfil?.tipo === 'Empleado' && u.perfil.activo !== false)
    .map((u) => ({ id: u.perfil.id, nombre: u.perfil.nombre ?? u.nombre }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))

  // idEncargado: null = sin asignar
  const validarEncargado = async (idEncargado) => {
    if (idEncargado == null) return null
    const encargado = (await encargados()).find((e) => e.id === Number(idEncargado))
    if (!encargado) throw new ValidationError('El encargado debe ser un panadero con cuenta activa.', { campo: 'idEncargado' })
    return encargado
  }

  // Empleado de la sesión (quien crea la orden), con su documento para el listado
  const empleadoDe = async (usuario) => {
    if (usuario?.tipoPerfil !== 'Empleado' || usuario.idPerfil == null) return null
    const cuenta = await usuarioRepository.buscarPorId(usuario.id)
    return { id: usuario.idPerfil, nombre: usuario.nombre, documento: cuenta?.perfil?.numeroDocumento ?? null }
  }

  const obtenerExistente = async (id) => {
    const orden = await repo.buscarPorId(id)
    if (!orden) throw new NotFoundError(`La orden ${id} no existe`)
    return conEstado(orden)
  }

  // Producto que se puede fabricar: activo (si se está agregando), que se produce y con receta
  const cargarProducto = async (idProducto, { agregando }) => {
    const producto = await productoRepository.buscarPorId(idProducto)
    if (!producto) throw new ValidationError(`El producto ${idProducto} no existe.`)
    if (agregando && producto.estado !== 'ACTIVO') throw new ValidationError(`"${producto.nombre}" está inactivo.`)
    if (!producto.requiereProduccion) throw new ValidationError(`"${producto.nombre}" no se produce en la panadería.`)
    if (producto.receta.length === 0) throw new ValidationError(`"${producto.nombre}" no tiene receta.`)
    return producto
  }

  // Intermedios usados en las recetas (sus insumos reemplazan al intermedio)
  const cargarIntermedios = async (productos) => {
    const intermedios = new Map()
    for (const p of productos) {
      for (const linea of p.receta.filter((l) => l.origen === 'PRODUCTO')) {
        if (intermedios.has(linea.idComponente)) continue
        const intermedio = await productoRepository.buscarPorId(linea.idComponente)
        if (!intermedio || intermedio.receta.length === 0) {
          throw new ValidationError(`"${linea.nombre}" (en la receta de ${p.nombre}) no tiene receta.`)
        }
        intermedios.set(linea.idComponente, intermedio)
      }
    }
    return intermedios
  }

  // Cada producto con lo que necesita de cada insumo para su cantidad
  const conNecesidades = async (items, productos) => {
    const intermedios = await cargarIntermedios(productos)
    return items.map((item, i) => ({ ...item, necesidades: insumosDeProducto(productos[i], item.cantidad, intermedios) }))
  }

  const verificarPassword = async (usuario, password) => {
    if (!password) throw new ValidationError('Ingresa tu contraseña de administrador.')
    const cuenta = (await usuarioRepository.buscarPorId(usuario?.id)) ??
      (await usuarioRepository.buscarPorId(Number(usuario?.id)))
    // 400 (no 401): una contraseña mal escrita no debe cerrar la sesión
    if (!cuenta || !(await bcrypt.compare(password, cuenta.passwordHash))) {
      throw new ValidationError('La contraseña no es correcta.')
    }
  }

  const exigirAbierta = (orden) => {
    if (esEstadoFinal(orden.estado)) throw new ConflictError(`La orden ${orden.id} ya está "${orden.estado}".`)
  }

  // Orden de un pedido que terminó produciendo menos de lo solicitado: se crea otra orden, ligada al
  // mismo pedido y con el mismo encargado (si sigue disponible), con lo que faltó de cada producto.
  // → { id } si se creó · { error } si no se pudo (p. ej. no alcanzan los insumos) · null si no faltó nada
  async function ordenPorFaltantes(orden, usuario) {
    const faltantes = orden.items
      .map((i) => ({ idProducto: i.idProducto, nombre: i.nombre, cantidad: i.cantidadSolicitada - (i.cantidadProducida ?? 0) }))
      .filter((i) => i.cantidad > 0)
    if (faltantes.length === 0) return null
    const lineas = faltantes.map(({ idProducto, cantidad }) => ({ idProducto, cantidad }))
    const encargadoSigue = orden.encargado && (await encargados()).some((e) => e.id === orden.encargado.id)
    try {
      const nueva = await casos.crear(
        { items: lineas, idEncargado: encargadoSigue ? orden.encargado.id : null }, { idPedido: orden.idPedido }, usuario
      )
      return { id: nueva.id, items: faltantes }
    } catch (err) {
      if (err instanceof ConflictError || err instanceof ValidationError) return { error: err.message, items: faltantes }
      throw err
    }
  }

  const casos = {
    listar: async () => (await repo.listar()).map(conEstado),

    obtener: async (id) => obtenerExistente(id),

    // Productos que se pueden incluir en una orden, con su ficha y tiempo
    async catalogo() {
      const { datos } = await productoRepository.buscarConFiltros({ pagina: 1, limite: 100_000 })
      return datos
        .filter((p) => p.estado === 'ACTIVO' && p.requiereProduccion && p.receta.length > 0)
        .map((p) => ({
          id: p.id, nombre: p.nombre, tipo: p.tipo, unidad: p.unidadMedida, tiempoProduccion: p.tiempoProduccion,
          cantMinimaProduccion: p.cantMinimaProduccion, cantMaximaProduccion: p.cantMaximaProduccion, receta: p.receta,
        }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    },

    // idPedido: la orden se genera desde ese pedido y queda ligada a él (una activa por pedido)
    encargados,

    async crear(datos, { idPedido = null } = {}, usuario = null) {
      const items = prepararItems(datos.items)
      const encargado = await validarEncargado(datos.idEncargado)
      const productos = []
      for (const item of items) productos.push(await cargarProducto(item.idProducto, { agregando: true }))
      const ahora = reloj()
      const fechaPrevista = calcularFechaPrevista(ahora, items.map((it, i) => ({ ...it, tiempoProduccion: productos[i].tiempoProduccion })))
      const id = await repo.crear({
        fechaSolicitud: ahora,
        fechaPrevista,
        items: await conNecesidades(items, productos),
        idPedido,
        empleado: await empleadoDe(usuario),
        encargado,
      })
      const orden = await obtenerExistente(id)
      // "Orden creada" solo avisa las de un pedido (las manuales las crea quien está en Producción)
      if (idPedido) {
        await notificaciones?.avisar({ tipo: 'ORDEN_CREADA', idOrden: orden.id, descripcion: `Orden ${orden.id} con ${cuantos(orden)} para el pedido ${idPedido}.` })
      }
      return orden
    },

    // Los productos completados no se quitan ni cambian; los demás se reemplazan y sus insumos se recalculan
    async actualizar(id, datos) {
      const actual = await obtenerExistente(id)
      exigirAbierta(actual)
      const encargado = datos.idEncargado === undefined ? undefined : await validarEncargado(datos.idEncargado)
      const items = prepararItems(datos.items)
      const pedido = new Map(items.map((i) => [i.idProducto, i]))

      for (const hecho of actual.items.filter((i) => i.estado === 'completado')) {
        if (pedido.get(hecho.idProducto)?.cantidad !== hecho.cantidadSolicitada) {
          throw new ValidationError(`"${hecho.nombre}" ya está completado: no se puede quitar ni cambiar su cantidad.`)
        }
      }

      const previos = new Map(actual.items.map((i) => [i.idProducto, i]))
      const abiertos = items.filter((i) => previos.get(i.idProducto)?.estado !== 'completado')
      const productosAbiertos = []
      for (const item of abiertos) {
        productosAbiertos.push(await cargarProducto(item.idProducto, { agregando: !previos.has(item.idProducto) }))
      }
      const tiempos = new Map(productosAbiertos.map((p) => [p.id, p.tiempoProduccion]))
      for (const hecho of actual.items.filter((i) => i.estado === 'completado')) {
        tiempos.set(hecho.idProducto, (await productoRepository.buscarPorId(hecho.idProducto))?.tiempoProduccion ?? 0)
      }

      const nuevos = (await conNecesidades(abiertos, productosAbiertos)).map((item) => ({
        ...item,
        estado: previos.get(item.idProducto)?.estado ?? 'pendiente',
        fechaEstado: previos.get(item.idProducto)?.fechaEstado ?? null,
      }))
      const resultado = [
        ...actual.items.filter((i) => i.estado === 'completado'),
        ...nuevos.map((i) => ({ estado: i.estado })),
      ]
      const nuevoEstado = calcularEstadoOrden(resultado, actual.historial)

      await repo.actualizar(actual.id, {
        items: nuevos,
        fechaPrevista: calcularFechaPrevista(actual.fechaSolicitud, items.map((i) => ({ ...i, tiempoProduccion: tiempos.get(i.idProducto) }))),
        nuevoEstado: nuevoEstado !== actual.estado ? nuevoEstado : null,
        ahora: reloj(),
      })
      if (encargado !== undefined && (encargado?.id ?? null) !== (actual.idEncargado ?? null)) {
        await repo.asignarEncargado(actual.id, encargado)
      }
      return obtenerExistente(actual.id)
    },

    // Avanza un producto; al completarlo se registra lo producido y el stock del producto sube en esa cantidad
    async cambiarEstadoProducto(id, idProducto, { estado, cantidadProducida }, usuario = null) {
      const actual = await obtenerExistente(id)
      exigirAbierta(actual)
      const item = actual.items.find((i) => i.idProducto === Number(idProducto))
      if (!item) throw new NotFoundError(`La orden ${actual.id} no tiene el producto ${idProducto}`)
      if (!esTransicionValida(item.estado, estado)) {
        throw new ConflictError(`"${item.nombre}" no puede pasar de "${item.estado}" a "${estado}".`)
      }
      const producida = estado === 'completado' ? cantidadProducida : null
      if (estado === 'completado' && !(Number.isInteger(producida) && producida >= 0)) {
        throw new ValidationError('La cantidad producida debe ser un entero igual o mayor a 0.')
      }
      const items = actual.items.map((i) => (i.idProducto === item.idProducto ? { ...i, estado } : i))
      const nuevoEstado = calcularEstadoOrden(items, actual.historial)
      await repo.cambiarEstadoProducto(actual.id, {
        idProducto: item.idProducto, estado, cantidadProducida: producida,
        nuevoEstado: nuevoEstado !== actual.estado ? nuevoEstado : null, ahora: reloj(),
      })
      const orden = await obtenerExistente(actual.id)
      if (orden.estado === 'completado' && actual.estado !== 'completado') {
        await notificaciones?.avisar({ tipo: 'ORDEN_TERMINADA', idOrden: orden.id, descripcion: `La orden ${orden.id} terminó; sus productos están listos.` })
      }
      if (orden.idPedido && orden.estado === 'completado' && actual.estado !== 'completado') {
        return { ...orden, ordenAdicional: await ordenPorFaltantes(orden, usuario) }
      }
      return orden
    },

    // Devuelve los insumos de los productos que no se completaron
    async cancelar(id, { password }, usuario) {
      const actual = await obtenerExistente(id)
      exigirAbierta(actual)
      await verificarPassword(usuario, password)
      await repo.cancelar(actual.id, { ahora: reloj() })
      return obtenerExistente(actual.id)
    },

    // Franja que está corriendo ahora (hora de Colombia): { franja, fecha } o null
    async franjaActual() {
      const enCurso = franjaEnCurso(await catalogoRepository.franjas(), reloj())
      return enCurso && { franja: enCurso.franja.nombre, fecha: enCurso.fecha }
    },

    // Orden automática de la franja en curso (una por franja y día). Lleva los productos activos con
    // producción automática en esa franja, cada uno con su cantidad mínima, sin mirar el stock del producto.
    // Un producto cuyos insumos no alcanzan (o sin ficha completa) se omite; si no queda ninguno, no se crea.
    // Devuelve { orden, omitidos, franja, fecha } o { orden: null, motivo, ... }.
    async generarAutomatica() {
      const enCurso = franjaEnCurso(await catalogoRepository.franjas(), reloj())
      if (!enCurso) return { orden: null, motivo: 'Todavía no empieza la primera franja del día.', omitidos: [] }
      const { franja, fecha, inicio } = enCurso
      const contexto = { franja: franja.nombre, fecha }
      if (await repo.existeAutomatica(franja.id, fecha)) {
        return { orden: null, motivo: 'La franja ya tiene su orden automática.', omitidos: [], ...contexto }
      }

      const { datos } = await productoRepository.buscarConFiltros({ pagina: 1, limite: 100_000 })
      const candidatos = datos.filter((p) =>
        p.estado === 'ACTIVO' && p.requiereProduccion && p.produccionAutomatica && p.receta.length > 0 &&
        p.horariosProduccion.includes(franja.nombre) && p.cantMinimaProduccion > 0)

      const items = []
      const omitidos = []
      for (const p of candidatos) {
        try {
          const [item] = await conNecesidades([{ idProducto: p.id, cantidad: p.cantMinimaProduccion }], [p])
          items.push({ ...item, nombre: p.nombre, tiempoProduccion: p.tiempoProduccion })
        } catch (err) {
          if (!(err instanceof ValidationError)) throw err
          omitidos.push({ idProducto: p.id, nombre: p.nombre, motivo: err.message })
        }
      }
      if (items.length === 0) {
        return { orden: null, motivo: 'No hay productos automáticos que se puedan producir en esta franja.', omitidos, ...contexto }
      }

      // Se fecha cuando se genera (no al inicio de la franja): si el servidor la crea a mitad de franja,
      // su fecha prevista no debe nacer vencida.
      const ahora = reloj()
      const fechaSolicitud = ahora > inicio ? ahora : inicio
      const res = await repo.crearAutomatica({ idHorario: franja.id, franja: franja.nombre, fechaFranja: fecha, fechaSolicitud, items })
      omitidos.push(...res.omitidos)
      if (!res.id) {
        return { orden: null, motivo: res.motivo, omitidos, ...contexto }
      }
      const orden = await obtenerExistente(res.id)
      await notificaciones?.avisar({ tipo: 'ORDEN_CREADA', idOrden: orden.id, descripcion: `Se generó la orden automática ${orden.id} con ${cuantos(orden)}.` })
      return { orden, omitidos, ...contexto }
    },

    // Solo órdenes manuales, pendientes y sin pedido; devuelve todos sus insumos
    async eliminar(id, { password }, usuario) {
      const actual = await obtenerExistente(id)
      if (actual.idPedido) throw new ConflictError(`La orden está asociada al pedido ${actual.idPedido}: cancélala en su lugar.`)
      if (actual.automatica) throw new ConflictError('Las órdenes automáticas no se eliminan: cancélala en su lugar.')
      if (actual.estado !== 'pendiente') throw new ConflictError('Solo se pueden eliminar órdenes en estado pendiente.')
      await verificarPassword(usuario, password)
      await repo.eliminar(actual.id)
    },
  }
  return casos
}
