import { Box, Typography } from '@mui/material'
import { fonts } from '@app/theme/colors'

/* Encabezado de las páginas públicas (Nosotros, Pedidos): línea + subtítulo + título.
   - centrado: centra el bloque (por defecto alineado a la izquierda)
   - como: etiqueta del título (h1 en el encabezado de la página, h2 en las secciones) */
export function SeccionTitulo({ isDark, eyebrow, title, centrado = false, como = 'h2', claro = false, children }) {
  const colorTitulo = claro ? '#FAF5EE' : isDark ? '#F3E9DC' : '#2E1810'
  return (
    <Box sx={{ mb: { xs: 5, md: 7 }, textAlign: centrado ? 'center' : 'left' }}>
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
        <Box sx={{ width: 28, height: '1px', bgcolor: '#C08552' }} />
        <Typography sx={{ fontFamily: fonts.sans, fontSize: 11, fontWeight: 500, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#C08552' }}>
          {eyebrow}
        </Typography>
        {centrado && <Box sx={{ width: 28, height: '1px', bgcolor: '#C08552' }} />}
      </Box>
      <Typography
        component={como}
        sx={{ fontFamily: fonts.serif, fontSize: { xs: 34, md: 48 }, fontWeight: 300, lineHeight: 1.15, color: colorTitulo }}
      >
        {title}
      </Typography>
      {children && (
        <Typography
          sx={{
            fontFamily: fonts.sans,
            fontSize: 15,
            fontWeight: 300,
            lineHeight: 1.8,
            color: claro ? 'rgba(250,245,238,0.8)' : isDark ? 'rgba(243,233,220,0.7)' : 'rgba(46,24,16,0.62)',
            maxWidth: 620,
            mx: centrado ? 'auto' : 0,
            mt: 2,
          }}
        >
          {children}
        </Typography>
      )}
    </Box>
  )
}

/* Tarjeta simple con icono, título y texto (valores, tipos de pedido…) */
export function TarjetaInfo({ isDark, icon, title, children }) {
  return (
    <Box
      sx={{
        p: { xs: 3, md: 3.5 },
        bgcolor: isDark ? '#2E1810' : '#FFFFFF',
        border: '1px solid rgba(192,133,82,0.18)',
        borderRadius: '2px',
        boxShadow: '0 2px 12px rgba(46,24,16,0.06)',
        height: '100%',
      }}
    >
      <Box
        sx={{
          width: 52,
          height: 52,
          borderRadius: '50%',
          border: '1px solid rgba(192,133,82,0.42)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#C08552',
          mb: 2.5,
        }}
      >
        {icon}
      </Box>
      <Typography sx={{ fontFamily: fonts.serif, fontSize: 23, fontWeight: 400, color: isDark ? '#F3E9DC' : '#2E1810', mb: 1 }}>
        {title}
      </Typography>
      <Typography sx={{ fontFamily: fonts.sans, fontSize: 14, fontWeight: 300, lineHeight: 1.75, color: isDark ? 'rgba(243,233,220,0.65)' : 'rgba(46,24,16,0.6)' }}>
        {children}
      </Typography>
    </Box>
  )
}
