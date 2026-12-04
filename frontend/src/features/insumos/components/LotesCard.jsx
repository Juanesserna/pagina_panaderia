import { useState } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import { IconPackage, IconBan, IconAlertTriangle, IconCalculator } from '@tabler/icons-react'
import { Button } from '@shared/ui'
import { formatoFecha, diasParaVencer } from '../utils/insumosHelpers'
import { DIAS_LOTE_POR_VENCER } from '../constants/insumos.constants'

// Estado de vencimiento de un lote con existencias: normal, por vencer (amarillo) o vencido (rojo)
const estadoVencimiento = (dias) => {
  if (dias === null) return 'normal'
  if (dias < 0) return 'vencido'
  if (dias < DIAS_LOTE_POR_VENCER) return 'porVencer'
  return 'normal'
}

// Color del tema por estado (el mismo de los estados: warning y error)
const colorEstado = { porVencer: 'warning', vencido: 'error' }

const textoVencimiento = (estado, dias, fecha) => {
  if (estado === 'vencido') return dias === -1 ? 'Venció ayer' : `Venció hace ${-dias} días`
  if (estado === 'porVencer') return dias === 0 ? 'Vence hoy' : dias === 1 ? 'Vence mañana' : `Vence en ${dias} días`
  return `Vence ${formatoFecha(fecha)}`
}

function LoteRow({ lote, unidad }) {
  const dias = diasParaVencer(lote.fechaVencimiento)
  const agotado = lote.cantidadDisponible <= 0
  const estado = agotado ? 'normal' : estadoVencimiento(dias)
  const color = colorEstado[estado] // undefined si es normal

  return (
    <Stack
      direction="row"
      sx={{
        justifyContent: 'space-between',
        alignItems: 'center',
        px: 1.5,
        py: 1,
        borderRadius: 2,
        border: '1px solid',
        borderColor: color ? `${color}.main` : 'divider',
        bgcolor: color ? (t) => alpha(t.palette[color].main, 0.12) : 'transparent',
        opacity: agotado ? 0.5 : 1,
      }}
    >
      <Box>
        <Typography variant="subtitle2" sx={{ color: color ? `${color}.main` : 'text.primary' }}>
          {lote.codigoLote}
        </Typography>
        <Typography variant="caption">
          Compra {lote.idCompra} · ingresó {formatoFecha(lote.fechaRecepcion)}
        </Typography>
      </Box>
      <Box sx={{ textAlign: 'right' }}>
        <Typography variant="subtitle2" component="div">
          {lote.cantidadDisponible} {unidad}{' '}
          <Typography component="span" variant="caption">
            / {lote.cantidadRecibida} {unidad}
          </Typography>
        </Typography>
        {agotado ? (
          <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end', alignItems: 'center', color: 'error.main' }}>
            <IconBan size={12} />
            <Typography variant="caption" sx={{ color: 'inherit' }}>
              {lote.anulado ? 'Compra anulada' : 'Agotado'}
            </Typography>
          </Stack>
        ) : color ? (
          <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end', alignItems: 'center', color: `${color}.main` }}>
            <IconAlertTriangle size={12} />
            <Typography variant="caption" sx={{ color: 'inherit' }}>
              {textoVencimiento(estado, dias, lote.fechaVencimiento)}
            </Typography>
          </Stack>
        ) : (
          <Typography variant="caption">{textoVencimiento(estado, dias, lote.fechaVencimiento)}</Typography>
        )}
      </Box>
    </Stack>
  )
}

export function LotesCard({ lotes, unidad = '' }) {
  const [expandido, setExpandido] = useState(false)

  const ordenados = [...lotes].sort((a, b) => {
    const da = diasParaVencer(a.fechaVencimiento) ?? Infinity
    const db = diasParaVencer(b.fechaVencimiento) ?? Infinity
    return da - db
  })
  const activos = ordenados.filter((l) => l.cantidadDisponible > 0).length
  const visibles = expandido ? ordenados : ordenados.slice(0, 2)

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        p: 2,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 3,
      }}
    >
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: 'primary.main' }}>
          <IconPackage size={18} />
          <Typography variant="subtitle1" sx={{ color: 'text.primary' }}>
            Lotes
          </Typography>
        </Stack>
        <Typography variant="caption">{activos} lotes activos</Typography>
      </Stack>

      {ordenados.length === 0 ? (
        <Typography variant="caption" sx={{ py: 1 }}>
          Este insumo no tiene lotes registrados todavía. Se crean automáticamente al recibir una compra.
        </Typography>
      ) : (
        <Stack spacing={1}>
          {visibles.map((lote) => (
            <LoteRow key={lote.id} lote={lote} unidad={unidad} />
          ))}
        </Stack>
      )}

      {ordenados.length > 2 && (
        <Box>
          <Button variant="ghost" size="sm" onClick={() => setExpandido((v) => !v)}>
            {expandido ? 'Ver menos' : 'Ver todos los lotes'}
          </Button>
        </Box>
      )}

      <Stack
        direction="row"
        spacing={0.5} sx={{ alignItems: 'center', pt: 1, borderTop: '1px solid', borderColor: 'divider', color: 'text.dim' }}
      >
        <IconCalculator size={13} />
        <Typography variant="caption">
          El stock actual y el costo máximo se actualizan al registrar una compra.
        </Typography>
      </Stack>
    </Box>
  )
}
