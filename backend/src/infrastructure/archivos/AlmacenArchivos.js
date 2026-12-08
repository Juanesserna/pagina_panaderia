import fs from 'node:fs/promises'
import path from 'node:path'

// Archivos privados (comprobantes de pago). Tres implementaciones con la misma forma:
//   guardar(ruta, contenido: Buffer, tipo) · urlFirmada(ruta, segundos) → enlace que vence · eliminar(ruta)
// En la base solo se guarda la RUTA dentro del bucket; el enlace se pide cada vez que se muestra.

const TIPOS = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }
const tipoDe = (ruta) => TIPOS[path.extname(ruta).slice(1)] ?? 'application/octet-stream'

// Pruebas: en memoria. El "enlace" es un data URL.
export class AlmacenArchivosMemoria {
  constructor() {
    this.archivos = new Map()
  }

  async guardar(ruta, contenido, tipo) {
    this.archivos.set(ruta, { contenido: Buffer.from(contenido), tipo })
  }

  async urlFirmada(ruta) {
    const archivo = this.archivos.get(ruta)
    return archivo ? `data:${archivo.tipo};base64,${archivo.contenido.toString('base64')}` : null
  }

  async eliminar(ruta) {
    this.archivos.delete(ruta)
  }
}

// Desarrollo sin Supabase: en una carpeta local (backend/.archivos, fuera de git).
export class AlmacenArchivosDisco {
  constructor({ carpeta }) {
    this.carpeta = path.resolve(carpeta)
  }

  ubicar(ruta) {
    const destino = path.resolve(this.carpeta, ruta)
    if (!destino.startsWith(this.carpeta + path.sep)) throw new Error('Ruta de archivo no válida')
    return destino
  }

  async guardar(ruta, contenido) {
    const destino = this.ubicar(ruta)
    await fs.mkdir(path.dirname(destino), { recursive: true })
    await fs.writeFile(destino, contenido)
  }

  async urlFirmada(ruta) {
    try {
      const contenido = await fs.readFile(this.ubicar(ruta))
      return `data:${tipoDe(ruta)};base64,${contenido.toString('base64')}`
    } catch {
      return null
    }
  }

  async eliminar(ruta) {
    await fs.rm(this.ubicar(ruta), { force: true })
  }
}

// Producción: Supabase Storage, bucket PRIVADO, con la llave de servicio (solo en el backend).
export class AlmacenArchivosSupabase {
  constructor({ url, llave, bucket, fetch: f = globalThis.fetch }) {
    this.base = `${url.replace(/\/$/, '')}/storage/v1`
    this.bucket = bucket
    this.fetch = f
    this.cabeceras = { Authorization: `Bearer ${llave}`, apikey: llave }
  }

  rutaUrl(ruta) {
    return ruta.split('/').map(encodeURIComponent).join('/')
  }

  async pedir(metodo, camino, { cuerpo, cabeceras = {} } = {}) {
    const res = await this.fetch(`${this.base}${camino}`, {
      method: metodo, headers: { ...this.cabeceras, ...cabeceras }, body: cuerpo,
    })
    if (!res.ok) {
      const detalle = await res.text().catch(() => '')
      throw new Error(`Supabase Storage respondió ${res.status}: ${detalle.slice(0, 200)}`)
    }
    return res.json().catch(() => null)
  }

  async guardar(ruta, contenido, tipo) {
    await this.pedir('POST', `/object/${this.bucket}/${this.rutaUrl(ruta)}`, {
      cuerpo: contenido, cabeceras: { 'Content-Type': tipo, 'x-upsert': 'true' },
    })
  }

  async urlFirmada(ruta, segundos = 600) {
    const datos = await this.pedir('POST', `/object/sign/${this.bucket}/${this.rutaUrl(ruta)}`, {
      cuerpo: JSON.stringify({ expiresIn: segundos }), cabeceras: { 'Content-Type': 'application/json' },
    })
    return datos?.signedURL ? `${this.base}${datos.signedURL}` : null
  }

  async eliminar(ruta) {
    await this.pedir('DELETE', `/object/${this.bucket}`, {
      cuerpo: JSON.stringify({ prefixes: [ruta] }), cabeceras: { 'Content-Type': 'application/json' },
    })
  }
}
