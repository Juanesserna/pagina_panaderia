import { Dialog, DialogTitle, DialogContent, IconButton, Box, Divider } from '@mui/material'
import { IconX } from '@tabler/icons-react'

const maxWidthBySize = { sm: 'xs', md: 'sm', lg: 'md', xl: 'lg', full: 'xl' }

/**
 * Modal genérico del panel administrativo.
 * size: 'sm' | 'md' | 'lg' | 'xl' | 'full'
 * showDivider: muestra una línea entre el título y el contenido (por defecto no).
 * sx: estilos opcionales para el Paper del diálogo (ancho/alto propios de una instancia puntual).
 */
export function Modal({ open, onClose, title, size = 'md', children, sx, contentSx, showDivider = false }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={maxWidthBySize[size] || 'sm'}
      fullWidth
      slotProps={{ paper: {
        sx: {
          borderRadius: 2.5,
          bgcolor: 'background.paper',
          overflow: 'hidden',
          ...sx,
        },
      } }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pr: 1.5, flexShrink: 0 }}>
        <Box component="span" sx={{ typography: 'h6', color: 'text.primary' }}>
          {title}
        </Box>
        <IconButton onClick={onClose} size="small" sx={{ color: 'text.secondary' }}>
          <IconX size={18} />
        </IconButton>
      </DialogTitle>
      {showDivider && <Divider />}
      <DialogContent sx={{ pb: 3, overflowX: 'hidden', overflowY: 'auto', ...contentSx }}>{children}</DialogContent>
    </Dialog>
  )
}
