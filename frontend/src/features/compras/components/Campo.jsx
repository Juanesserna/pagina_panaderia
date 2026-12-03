import { Box, Typography } from '@mui/material'

/**
 * Campo de formulario: etiqueta arriba (overline), el control debajo y una ayuda opcional.
 * required agrega el asterisco; error reemplaza la ayuda por el mensaje en rojo.
 * Uso:  <Campo label="Proveedor" required error={errores.proveedorId}><Select .../></Campo>
 */
export function Campo({ label, ayuda, required = false, error, children }) {
  const mensaje = error || ayuda
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 0, width: '100%' }}>
      <Typography variant="overline" component="div" sx={{ lineHeight: 1.35, minWidth: 0, overflowWrap: 'break-word' }}>
        {label}
        {required && (
          <Box component="span" sx={{ color: 'error.main' }}>
            {' *'}
          </Box>
        )}
      </Typography>
      <Box sx={{ minWidth: 0, width: '100%', '& > *': { minWidth: 0, maxWidth: '100%' } }}>{children}</Box>
      {mensaje && (
        <Typography
          variant="caption"
          role={error ? 'alert' : undefined}
          sx={{ color: error ? 'error.main' : 'text.dim', lineHeight: 1.35, minWidth: 0, overflowWrap: 'break-word' }}
        >
          {mensaje}
        </Typography>
      )}
    </Box>
  )
}
