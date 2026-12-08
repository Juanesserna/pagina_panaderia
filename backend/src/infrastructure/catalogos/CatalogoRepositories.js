// Catálogos fijos de solo lectura: unidades de medida y franjas de producción.
// Los módulos siguientes (insumos, productos, producción) los toman de aquí.
//   unidades → [{ id, nombre, abreviatura }]
//   franjas  → [{ id, nombre, hora }]   hora en formato 24 h "HH:MM"

const UNIDADES = [
  { id: 1, nombre: 'Kilogramo', abreviatura: 'kg' },
  { id: 2, nombre: 'Gramo', abreviatura: 'g' },
  { id: 3, nombre: 'Litro', abreviatura: 'L' },
  { id: 4, nombre: 'Mililitro', abreviatura: 'ml' },
  { id: 5, nombre: 'Unidad', abreviatura: 'und' },
]

const FRANJAS = [
  { id: 1, nombre: 'Mañana', hora: '06:00' },
  { id: 2, nombre: 'Media mañana', hora: '10:00' },
  { id: 3, nombre: 'Tarde', hora: '13:00' },
  { id: 4, nombre: 'Atardecer', hora: '16:00' },
  { id: 5, nombre: 'Noche', hora: '18:00' },
]

export class CatalogoRepositoryInMemory {
  async unidades() {
    return UNIDADES.map((u) => ({ ...u }))
  }

  async franjas() {
    return FRANJAS.map((f) => ({ ...f }))
  }
}

export class CatalogoRepositoryPostgres {
  constructor({ db }) {
    this.db = db
  }

  async unidades() {
    const { rows } = await this.db.consulta(
      `SELECT id_unidad_medida AS id, nombre, abreviatura FROM tb_unidad_medida ORDER BY id_unidad_medida`
    )
    return rows
  }

  async franjas() {
    const { rows } = await this.db.consulta(
      `SELECT id_horario AS id, descripcion AS nombre, to_char(hora_inicio, 'HH24:MI') AS hora
       FROM tb_horario ORDER BY hora_inicio`
    )
    return rows
  }
}
