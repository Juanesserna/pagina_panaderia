import { ValidationError } from '../shared/errors.js'

export const TIPOS = ['TERMINADO', 'INTERMEDIO']
const ESTADOS_GUARDADOS = ['ACTIVO', 'INACTIVO']
const ORIGENES = ['INSUMO', 'PRODUCTO']
// Mismos valores que tb_unidad_medida (abreviatura) y tb_horario (descripcion)
// La panadería solo usa: L para líquidos, kg para sólidos y und para cantidades de producto
export const UNIDADES = ['kg', 'L', 'und']
// La ficha técnica es por unidad de producto: sus cantidades van en g, ml o und
export const UNIDADES_FICHA = ['g', 'ml', 'und']
// Franjas de producción automática (tb_horario): 6:00, 10:00, 13:00, 16:00 y 18:00
export const HORARIOS = ['Mañana', 'Media mañana', 'Tarde', 'Atardecer', 'Noche']

// El producto se identifica solo por su id numérico (sin código PT/PI)
export class Producto {
  constructor({
    id, nombre, categoria, precio = 0, stock, estado = 'ACTIVO',
    tipo = 'TERMINADO', esVendible = true,
    stockMinimo = 0, cantMinimaProduccion = 1, cantMaximaProduccion = 100,
    receta = [], imagen = null,
    unidadMedida = 'und', requiereProduccion = true, tiempoProduccion = null,
    produccionAutomatica = false, horariosProduccion = [],
  }) {
    this.id = id
    this.nombre = nombre
    this.categoria = categoria
    this.tipo = tipo
    this.esVendible = esVendible
    this.precio = Number(precio)
    this.stock = Number(stock)
    this.stockMinimo = Number(stockMinimo)
    this.cantMinimaProduccion = Number(cantMinimaProduccion)
    this.cantMaximaProduccion = Number(cantMaximaProduccion)
    this.estado = estado // guardado: ACTIVO | INACTIVO. "Agotado" y "Stock bajo" se calculan
    this.receta = receta // líneas: { origen, idComponente, nombre, cantidad, unidad }
    // Solo los vendibles llevan imagen (se muestran en la tienda); los demás quedan en null, como en la BD
    this.imagen = esVendible ? imagen : null
    this.unidadMedida = unidadMedida
    this.requiereProduccion = requiereProduccion
    // Minutos por unidad; solo aplica si el producto se fabrica
    this.tiempoProduccion = requiereProduccion && tiempoProduccion != null ? Number(tiempoProduccion) : null
    this.produccionAutomatica = produccionAutomatica
    // Franjas en las que se genera la orden automática
    this.horariosProduccion = produccionAutomatica ? [...new Set(horariosProduccion)] : []

    this.validar()
  }

  // Estado que se muestra. Un inactivo sigue viéndose inactivo; si está activo:
  // Agotado = stock en cero · Stock bajo = stock en o por debajo del mínimo
  get estadoEfectivo() {
    if (this.estado === 'INACTIVO') return 'INACTIVO'
    if (this.stock <= 0) return 'AGOTADO'
    if (this.stock <= this.stockMinimo) return 'STOCK_BAJO'
    return 'ACTIVO'
  }

  toJSON() {
    return { ...this, estado: this.estadoEfectivo, activo: this.estado === 'ACTIVO' }
  }

  usaComponente(idProducto) {
    return this.receta.some((l) => l.origen === 'PRODUCTO' && Number(l.idComponente) === Number(idProducto))
  }

  validar() {
    if (!this.nombre || this.nombre.trim() === '') {
      throw new ValidationError('El nombre del producto es obligatorio.')
    }
    if (!TIPOS.includes(this.tipo)) {
      throw new ValidationError(`Tipo no válido. Permitidos: ${TIPOS.join(', ')}`)
    }
    if (typeof this.esVendible !== 'boolean') {
      throw new ValidationError('El campo vendible debe ser verdadero o falso.')
    }
    if (this.tipo === 'TERMINADO' && !this.esVendible) {
      throw new ValidationError('Un producto Terminado siempre es vendible.')
    }
    if (!ESTADOS_GUARDADOS.includes(this.estado)) {
      throw new ValidationError(`Estado no válido. Permitidos: ${ESTADOS_GUARDADOS.join(', ')}`)
    }
    if (isNaN(this.precio) || this.precio < 0) {
      throw new ValidationError('El precio del producto debe ser un número válido mayor o igual a 0.')
    }
    if (this.esVendible && !(this.precio > 0)) {
      throw new ValidationError('El precio de venta debe ser mayor a 0 cuando el producto es vendible.')
    }
    if (this.esVendible && !this.imagen) {
      throw new ValidationError('La imagen es obligatoria cuando el producto es vendible.')
    }
    if (!Number.isInteger(this.stock) || this.stock < 0) {
      throw new ValidationError('El stock debe ser un número entero mayor o igual a 0.')
    }
    if (!Number.isInteger(this.stockMinimo) || this.stockMinimo < 0) {
      throw new ValidationError('El stock mínimo debe ser un número entero mayor o igual a 0.')
    }
    if (!Number.isInteger(this.cantMinimaProduccion) || this.cantMinimaProduccion <= 0) {
      throw new ValidationError('La cantidad mínima de producción debe ser un entero mayor a 0.')
    }
    if (!Number.isInteger(this.cantMaximaProduccion) || this.cantMaximaProduccion <= 0) {
      throw new ValidationError('La cantidad máxima de producción debe ser un entero mayor a 0.')
    }
    if (this.cantMinimaProduccion > this.cantMaximaProduccion) {
      throw new ValidationError('La cantidad mínima de producción no puede superar la máxima.')
    }
    this.validarProduccion()
    this.validarReceta()
  }

  validarProduccion() {
    if (!UNIDADES.includes(this.unidadMedida)) {
      throw new ValidationError(`Unidad de medida no válida. Permitidas: ${UNIDADES.join(', ')}`)
    }
    if (typeof this.requiereProduccion !== 'boolean' || typeof this.produccionAutomatica !== 'boolean') {
      throw new ValidationError('Los campos de producción deben ser verdadero o falso.')
    }
    if (this.requiereProduccion && !(Number.isInteger(this.tiempoProduccion) && this.tiempoProduccion > 0)) {
      throw new ValidationError('El tiempo de producción debe ser un entero de minutos mayor a 0.')
    }
    if (this.produccionAutomatica && !this.requiereProduccion) {
      throw new ValidationError('Solo un producto que se fabrica puede tener producción automática.')
    }
    if (this.produccionAutomatica && this.horariosProduccion.length === 0) {
      throw new ValidationError('La producción automática necesita al menos una franja horaria.')
    }
    if (this.horariosProduccion.some((h) => !HORARIOS.includes(h))) {
      throw new ValidationError(`Franja no válida. Permitidas: ${HORARIOS.join(', ')}`)
    }
  }

  validarReceta() {
    if (!Array.isArray(this.receta)) {
      throw new ValidationError('La receta debe ser una lista.')
    }
    const vistos = new Set()
    for (const linea of this.receta) {
      if (!ORIGENES.includes(linea?.origen)) {
        throw new ValidationError('Cada componente de la receta debe ser un insumo o un producto.')
      }
      if (linea.idComponente === undefined || linea.idComponente === null || linea.idComponente === '') {
        throw new ValidationError('Cada componente de la receta debe tener un identificador.')
      }
      if (!(Number(linea.cantidad) > 0)) {
        throw new ValidationError('La cantidad de cada componente debe ser mayor a 0.')
      }
      if (!linea.unidad) {
        throw new ValidationError('Cada componente de la receta debe tener unidad de medida.')
      }
      if (!UNIDADES_FICHA.includes(linea.unidad)) {
        throw new ValidationError(`La ficha técnica es por unidad: usa ${UNIDADES_FICHA.join(', ')} (no ${linea.unidad}).`)
      }
      const clave = `${linea.origen}:${linea.idComponente}`
      if (vistos.has(clave)) {
        throw new ValidationError('No se puede repetir un componente en la receta.')
      }
      vistos.add(clave)
      if (linea.origen === 'PRODUCTO' && Number(linea.idComponente) === Number(this.id)) {
        throw new ValidationError('Una receta no puede contener al propio producto.')
      }
    }
    if (this.tipo === 'INTERMEDIO' && this.receta.some((l) => l.origen === 'PRODUCTO')) {
      throw new ValidationError('Un producto Intermedio solo puede contener insumos en su receta.')
    }
  }

  cambiarEstado(nuevoEstado) {
    if (!ESTADOS_GUARDADOS.includes(nuevoEstado)) {
      throw new ValidationError(`Estado no válido. Permitidos: ${ESTADOS_GUARDADOS.join(', ')}`)
    }
    this.estado = nuevoEstado
  }

  actualizarStock(cantidad) {
    const nuevoStock = this.stock + cantidad
    if (nuevoStock < 0) {
      throw new ValidationError('Stock insuficiente para realizar la operación.')
    }
    this.stock = nuevoStock
  }
}