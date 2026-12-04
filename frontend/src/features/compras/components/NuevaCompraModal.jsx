import { useState } from 'react'
import { Box, IconButton, Link, Stack, Typography } from '@mui/material'
import { IconLock, IconPlus } from '@tabler/icons-react'
import { Button, Input, Modal, Select } from '@shared/ui'
import { validarProveedor } from '@features/proveedores/utils/proveedoresValidaciones'
import { validarInsumo } from '@features/insumos/utils/insumosValidaciones'
import { useNuevaCompraForm } from '../hooks/useNuevaCompraForm'
import { formatearMoneda, opcionesProveedor } from '../utils/comprasHelpers'
import { Campo } from './Campo'
import { ItemCompraForm } from './ItemCompraForm'

const PROVEEDOR_VACIO = { nombre: '', nit: '', nombreContacto: '', telefono: '', email: '', direccion: '' }
const INSUMO_VACIO = { nombre: '', idCategoria: '', idUnidadMedida: '', stockMinimo: '' }

const aEntero = (texto) => Math.max(0, parseInt(String(texto).replace(/\D/g, ''), 10) || 0)

// El formulario se monta cada vez que el modal abre, así siempre arranca limpio.
function NuevaCompraForm({ compras, proveedores, insumos, categorias, unidades, onConfirmar, onInvalido, onClose, onCrearProveedor, onCrearInsumo }) {
  // Para una compra nueva solo se ofrecen proveedores e insumos activos
  const proveedoresActivos = proveedores.filter((p) => p.activo)
  const insumosActivos = insumos.filter((i) => i.activo)

  const f = useNuevaCompraForm({ compras, proveedores: proveedoresActivos, insumos })
  const eg = f.errores.general

  const [modalProveedor, setModalProveedor] = useState(false)
  const [formProveedor, setFormProveedor] = useState(PROVEEDOR_VACIO)
  const [erroresProveedor, setErroresProveedor] = useState({})
  const [modalInsumo, setModalInsumo] = useState({ abierto: false, idx: null })
  const [formInsumo, setFormInsumo] = useState(INSUMO_VACIO)
  const [erroresInsumo, setErroresInsumo] = useState({})

  const confirmar = () => {
    const compra = f.construir()
    if (!compra) {
      onInvalido()
      return
    }
    onConfirmar(compra)
  }

  // ---------- Proveedor rápido (se guarda en el módulo de Proveedores) ----------
  const setProv = (campo, valor) => setFormProveedor((p) => ({ ...p, [campo]: valor }))

  const abrirNuevoProveedor = () => {
    setFormProveedor(PROVEEDOR_VACIO)
    setErroresProveedor({})
    setModalProveedor(true)
  }

  const guardarProveedor = async () => {
    const errores = validarProveedor(formProveedor)
    setErroresProveedor(errores)
    if (Object.keys(errores).length > 0) return
    const nuevo = await onCrearProveedor?.(formProveedor)
    if (nuevo?.id) f.cambiarCampo('proveedorId', nuevo.id)
    setModalProveedor(false)
  }

  // ---------- Insumo rápido (se guarda en el módulo de Insumos) ----------
  const setInsumo = (campo, valor) => setFormInsumo((p) => ({ ...p, [campo]: valor }))

  const abrirNuevoInsumo = (idx) => {
    setFormInsumo(INSUMO_VACIO)
    setErroresInsumo({})
    setModalInsumo({ abierto: true, idx })
  }

  const guardarInsumo = async () => {
    const errores = validarInsumo(formInsumo)
    setErroresInsumo(errores)
    if (Object.keys(errores).length > 0) return
    const nuevo = await onCrearInsumo?.(formInsumo)
    if (nuevo?.id && modalInsumo.idx !== null) f.cambiarItem(modalInsumo.idx, 'idInsumo', nuevo.id)
    setModalInsumo({ abierto: false, idx: null })
  }

  return (
    <>
      {/* Cuerpo con scroll propio y footer con el total siempre visible (sin scroll horizontal) */}
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', maxHeight: 'calc(90vh - 112px)', minWidth: 0, overflow: 'hidden' }}>
        <Box sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', pr: 1, minHeight: 0, minWidth: 0 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
            {/* Datos generales */}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))', xl: 'repeat(6, minmax(0, 1fr))' },
                gap: 2.25,
                alignItems: 'start',
                minWidth: 0,
                '& > *': { minWidth: 0 },
              }}
            >
              <Campo label="ID de orden" ayuda="Generado automáticamente">
                <Input value={f.meta.id} disabled rightIcon={<IconLock size={12} />} />
              </Campo>
              <Campo label="Fecha" ayuda="Fecha del sistema">
                <Input value={f.meta.fecha} disabled />
              </Campo>
              <Campo label="Proveedor" required error={eg.proveedorId}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Select
                      options={[{ value: '', label: 'Selecciona un proveedor' }, ...opcionesProveedor(proveedoresActivos)]}
                      value={f.form.proveedorId}
                      onChange={(e) => f.cambiarCampo('proveedorId', e.target.value === '' ? '' : Number(e.target.value))}
                    />
                  </Box>
                  <IconButton
                    size="small"
                    onClick={abrirNuevoProveedor}
                    title="Nuevo proveedor"
                    aria-label="Nuevo proveedor"
                    sx={{
                      color: 'primary.main',
                      bgcolor: 'background.alt',
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 1.5,
                      flexShrink: 0,
                      '&:hover': { bgcolor: 'action.hover', borderColor: 'primary.main' },
                    }}
                  >
                    <IconPlus size={16} />
                  </IconButton>
                </Box>
              </Campo>
              <Campo label="Número de factura" required error={eg.numeroFactura}>
                <Input value={f.form.numeroFactura} onChange={(e) => f.cambiarCampo('numeroFactura', e.target.value)} />
              </Campo>
              <Campo label="Fecha de la factura" required error={eg.fechaFactura}>
                <Input type="date" value={f.form.fechaFactura} onChange={(e) => f.cambiarCampo('fechaFactura', e.target.value)} />
              </Campo>
              <Campo label="Hora de facturación" ayuda="Opcional">
                <Input type="time" value={f.form.horaFacturacion} onChange={(e) => f.cambiarCampo('horaFacturacion', e.target.value)} />
              </Campo>
            </Box>

            {/* Productos solicitados */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75, minWidth: 0 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
                <Typography variant="overline" sx={{ color: 'text.secondary' }}>
                  Productos solicitados
                </Typography>
                <Button variant="secondary" size="sm" leftIcon={<IconPlus size={13} />} onClick={f.agregarItem}>
                  Agregar insumo
                </Button>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                {f.form.items.map((item, idx) => (
                  <ItemCompraForm
                    key={item.clave}
                    item={item}
                    insumos={insumosActivos}
                    errores={f.errores.items[item.clave]}
                    loteAbierto={Boolean(f.lotesAbiertos[item.clave])}
                    puedeQuitar={f.form.items.length > 1}
                    onChange={(campo, valor) => f.cambiarItem(idx, campo, valor)}
                    onQuitar={() => f.quitarItem(idx)}
                    onAlternarLote={() => f.alternarLote(item.clave)}
                    onNuevoInsumo={() => abrirNuevoInsumo(idx)}
                  />
                ))}
              </Box>
            </Box>

            <Campo label="Notas / observaciones" ayuda="Opcional">
              <Input
                multiline
                rows={2}
                placeholder="Ej: llegó un bulto con el empaque roto"
                value={f.form.notas}
                onChange={(e) => f.cambiarCampo('notas', e.target.value)}
              />
            </Campo>
          </Box>
        </Box>

        {/* Footer fijo: no se desplaza junto con el cuerpo */}
        <Box
          sx={{
            display: 'flex',
            alignItems: { xs: 'stretch', md: 'flex-end' },
            justifyContent: 'space-between',
            gap: 2.5,
            flexWrap: 'wrap',
            borderTop: '1px solid',
            borderColor: 'divider',
            pt: 2.5,
            mt: 2.5,
            flexShrink: 0,
            minWidth: 0,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 3, flexWrap: 'wrap', minWidth: 0 }}>
            <Box sx={{ width: { xs: '100%', sm: 180 }, minWidth: 0 }}>
              <Campo label="Descuento general (%)">
                <Input
                  placeholder="Ej: 10"
                  value={f.form.descuento || ''}
                  onChange={(e) => f.cambiarCampo('descuento', Math.min(100, aEntero(e.target.value)))}
                />
              </Campo>
            </Box>
            <Box sx={{ width: { xs: '100%', sm: 220 }, minWidth: 0 }}>
              <Campo
                label="IVA total ($)"
                ayuda={
                  f.form.ivaManual && f.ivaTotal !== f.ivaCalculado ? (
                    <>
                      Ajustado a mano · suma de insumos {formatearMoneda(f.ivaCalculado)}.{' '}
                      <Link component="button" type="button" variant="caption" onClick={f.usarIvaCalculado}>
                        Usar la suma
                      </Link>
                    </>
                  ) : (
                    'Suma del IVA de cada insumo; se puede ajustar'
                  )
                }
              >
                <Input placeholder="0" value={f.ivaTotal || ''} onChange={(e) => f.cambiarIvaTotal(aEntero(e.target.value))} />
              </Campo>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, pt: 2.5, minWidth: 180 }}>
              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, flexWrap: 'wrap' }}>
                <Typography variant="caption" sx={{ color: 'text.dim' }}>
                  Total a pagar (con IVA)
                </Typography>
                {f.totalDescontado > 0 && (
                  <Box sx={{ display: 'inline-flex', alignItems: 'center', px: 1, py: 0.5, borderRadius: 1, bgcolor: 'accentDim' }}>
                    <Typography variant="caption" sx={{ color: 'primary.main', my: 0 }}>
                      −{formatearMoneda(f.totalDescontado)} descontado
                    </Typography>
                  </Box>
                )}
              </Box>
              <Typography variant="h5">{formatearMoneda(f.total)}</Typography>
            </Box>
          </Box>
          <Stack direction="row" spacing={1.25} sx={{ ml: 'auto', flexShrink: 0, alignSelf: 'flex-end' }}>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            <Button size="sm" onClick={confirmar}>
              Generar orden
            </Button>
          </Stack>
        </Box>
      </Box>

      <Modal open={modalProveedor} onClose={() => setModalProveedor(false)} title="Nuevo proveedor" size="lg" showDivider>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 1 }}>
          <Typography variant="body2" sx={{ color: 'text.dim', mt: -1 }}>
            Se registra en el módulo de Proveedores como activo y queda elegido en esta compra.
          </Typography>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="subtitle1">Información general</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <Campo label="Nombre empresa" required error={erroresProveedor.nombre}>
                <Input placeholder="Ej: Molinos El Trigal S.A." value={formProveedor.nombre} onChange={(e) => setProv('nombre', e.target.value)} />
              </Campo>
              <Campo label="NIT" required error={erroresProveedor.nit}>
                <Input placeholder="900.123.456-7" value={formProveedor.nit} onChange={(e) => setProv('nit', e.target.value)} />
              </Campo>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="subtitle1">Contacto</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <Campo label="Nombre contacto" required error={erroresProveedor.nombreContacto}>
                <Input value={formProveedor.nombreContacto} onChange={(e) => setProv('nombreContacto', e.target.value)} />
              </Campo>
              <Campo label="Teléfono" required error={erroresProveedor.telefono}>
                <Input placeholder="+57 300 000 0000" value={formProveedor.telefono} onChange={(e) => setProv('telefono', e.target.value)} />
              </Campo>
              <Campo label="Correo electrónico" required error={erroresProveedor.email}>
                <Input type="email" placeholder="correo@empresa.com" value={formProveedor.email} onChange={(e) => setProv('email', e.target.value)} />
              </Campo>
              <Campo label="Dirección" required error={erroresProveedor.direccion}>
                <Input value={formProveedor.direccion} onChange={(e) => setProv('direccion', e.target.value)} />
              </Campo>
            </Box>
          </Box>

          <Stack direction="row" sx={{ justifyContent: 'flex-end', gap: 1 }}>
            <Button variant="ghost" size="sm" onClick={() => setModalProveedor(false)}>
              Cancelar
            </Button>
            <Button variant="primary" size="sm" onClick={guardarProveedor}>
              Guardar proveedor
            </Button>
          </Stack>
        </Box>
      </Modal>

      <Modal open={modalInsumo.abierto} onClose={() => setModalInsumo({ abierto: false, idx: null })} title="Nuevo insumo" size="lg" showDivider>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 1 }}>
          <Typography variant="body2" sx={{ color: 'text.dim', mt: -1 }}>
            Se registra en el módulo de Insumos como activo y sin stock; el stock llega con esta compra.
          </Typography>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <Box sx={{ gridColumn: { sm: '1 / -1' } }}>
              <Campo label="Nombre del insumo" required error={erroresInsumo.nombre}>
                <Input placeholder="Ej: Harina de trigo fortificada" value={formInsumo.nombre} onChange={(e) => setInsumo('nombre', e.target.value)} />
              </Campo>
            </Box>
            <Campo label="Categoría" required error={erroresInsumo.idCategoria}>
              <Select
                options={[{ value: '', label: 'Seleccionar categoría…' }, ...categorias.map((c) => ({ value: c.id, label: c.nombre }))]}
                value={formInsumo.idCategoria}
                onChange={(e) => setInsumo('idCategoria', e.target.value ? Number(e.target.value) : '')}
              />
            </Campo>
            <Campo label="Unidad de medida" required error={erroresInsumo.idUnidadMedida}>
              <Select
                options={[{ value: '', label: 'Seleccionar unidad…' }, ...unidades.map((u) => ({ value: u.id, label: `${u.nombre} (${u.abreviatura})` }))]}
                value={formInsumo.idUnidadMedida}
                onChange={(e) => setInsumo('idUnidadMedida', e.target.value ? Number(e.target.value) : '')}
              />
            </Campo>
            <Campo label="Stock mínimo" required error={erroresInsumo.stockMinimo}>
              <Input type="number" min={0} value={formInsumo.stockMinimo} onChange={(e) => setInsumo('stockMinimo', e.target.value)} />
            </Campo>
          </Box>

          <Stack direction="row" sx={{ justifyContent: 'flex-end', gap: 1 }}>
            <Button variant="ghost" size="sm" onClick={() => setModalInsumo({ abierto: false, idx: null })}>
              Cancelar
            </Button>
            <Button variant="primary" size="sm" onClick={guardarInsumo}>
              Guardar insumo
            </Button>
          </Stack>
        </Box>
      </Modal>
    </>
  )
}

export function NuevaCompraModal({ open, onClose, ...props }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nueva orden de compra"
      size="lg"
      showDivider
      sx={{
        maxWidth: 'min(1440px, calc(100vw - 24px))',
        width: '100%',
        m: { xs: 1, sm: 2 },
      }}
      contentSx={{ px: { xs: 2, sm: 3 }, py: 2.5, overflow: 'hidden' }}
    >
      <NuevaCompraForm onClose={onClose} {...props} />
    </Modal>
  )
}
