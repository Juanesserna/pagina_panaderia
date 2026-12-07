import { useId } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Alert, Box, CircularProgress, useTheme } from '@mui/material'
import { alpha } from '@mui/material/styles'
import { IconAlertTriangle, IconCheck, IconDeviceFloppy, IconLogout, IconTrash, IconRefresh, IconEraser, IconUserCheck, IconUserOff, IconInfoCircle } from '@tabler/icons-react'
import { getColors, fonts } from '@app/theme/colors'

const VARIANTS = {
  default: [IconInfoCircle, 'accent'],
  warning: [IconAlertTriangle, 'warning'],
  discard: [IconLogout, 'warning'],
  save: [IconDeviceFloppy, 'accent'],
  delete: [IconTrash, 'danger'],
  restore: [IconRefresh, 'accent'],
  clear: [IconEraser, 'warning'],
  activate: [IconUserCheck, 'success'],
  deactivate: [IconUserOff, 'warning'],
  success: [IconCheck, 'success'],
}

// Presentación compartida; las reglas de negocio pertenecen al módulo consumidor.
export default function ConfirmDialog({
  open, onClose, title, description, confirmText = 'Confirmar',
  cancelText = 'Cancelar', onConfirm, loading = false, errorText = '',
  confirmColor = 'primary', actions, maxWidth = 'xs', variant = 'default',
  icon, primaryAction = 'confirm', loadingText = 'Procesando...', isDark, showConfirm = true,
}) {
  const titleId = useId()
  const descriptionId = useId()
  const theme = useTheme()
  const dark = isDark ?? (theme.palette.mode === 'dark')
  const c = getColors(dark)
  const [DefaultIcon, tone] = VARIANTS[variant] ?? VARIANTS.default
  const Icon = icon ?? DefaultIcon
  const toneColor = tone === 'warning' && !dark ? '#986000' : c[tone]
  const muted = dark ? c.textMuted : '#796655'
  const primary = dark ? c.accent : c.brand
  const hover = dark ? '#DB925E' : c.brandHover
  const semantic = { error: c.danger, warning: c.warning, success: c.success, info: c.info }
  const confirmBg = confirmColor === 'primary' ? primary : semantic[confirmColor] ?? theme.palette[confirmColor]?.main ?? primary
  const contrast = (bg) => {
    const black = theme.palette.getContrastText(bg)
    // MUI's default contrast threshold can prefer white on mid-tone colors.
    return bg === c.accent || bg === '#DB925E' || bg === c.warning || bg === c.success ? '#17110D' : black
  }
  const cancelIsPrimary = primaryAction === 'cancel'
  const base = {
    minHeight: 42, borderRadius: 2, fontFamily: fonts.sans,
    fontSize: 13, fontWeight: 600, textTransform: 'none', boxShadow: 'none',
    transition: 'background-color 180ms ease',
    '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
    '&.Mui-disabled': { color: muted, opacity: 0.65 },
  }
  const filled = (bg, hoverBg) => ({
    ...base, bgcolor: bg, color: contrast(bg),
    '&:hover': { bgcolor: hoverBg, color: contrast(hoverBg), boxShadow: 'none' },
    '&.Mui-disabled': { bgcolor: alpha(bg, 0.2), color: muted },
  })
  const secondary = { ...base, color: muted, '&:hover': { bgcolor: alpha(c.accent, 0.08) } }
  const cancelButton = (
    <Button type="button" fullWidth disableElevation autoFocus disabled={loading}
      onClick={() => { if (!loading) onClose?.() }}
      variant={cancelIsPrimary ? 'contained' : 'text'}
      sx={cancelIsPrimary ? filled(primary, hover) : secondary}>
      {cancelText}
    </Button>
  )
  const confirmButton = (
    <Button type="button" fullWidth disableElevation disabled={loading}
      onClick={() => { if (!loading) onConfirm?.() }}
      variant={cancelIsPrimary ? 'text' : 'contained'}
      startIcon={loading ? <CircularProgress size={16} color="inherit" /> : undefined}
      sx={cancelIsPrimary ? secondary : filled(confirmBg, confirmColor === 'primary' ? hover : confirmBg)}>
      {loading ? loadingText : errorText ? 'Reintentar' : confirmText}
    </Button>
  )
  return (
    <Dialog open={open} fullWidth maxWidth={maxWidth} disableEscapeKeyDown
      aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}
      slotProps={{ paper: { sx: {
        borderRadius: 4, bgcolor: c.surface, color: c.text, backgroundImage: 'none',
        border: `1px solid ${c.border}`, boxShadow: `0 20px 60px ${alpha('#000000', 0.18)}`,
        m: { xs: 2, sm: 3 },
      } } }}>
      <Box sx={{ display: 'flex', justifyContent: 'center', pt: 3.5, pb: 1.5 }}>
        <Box sx={{ display: 'grid', placeItems: 'center', width: 64, height: 64,
          borderRadius: '50%', bgcolor: alpha(toneColor, 0.12), color: toneColor,
          border: `1px solid ${alpha(toneColor, 0.16)}` }}>
          <Icon size={30} stroke={1.7} aria-hidden="true" />
        </Box>
      </Box>
      <DialogTitle id={titleId} sx={{ px: 3, pt: 0, pb: 1.25, textAlign: 'center',
        fontFamily: fonts.sans, fontSize: 19, fontWeight: 700, lineHeight: 1.4, color: c.text }}>
        {title}
      </DialogTitle>
      <DialogContent sx={{ px: 3.5, pt: 0, pb: 2.5 }}>
        <Box id={descriptionId} sx={{ fontFamily: fonts.sans, fontSize: 13.5,
          lineHeight: 1.75, color: muted, textAlign: 'center' }}>{description}</Box>
        {errorText && <Alert severity="error" sx={{ mt: 2, borderRadius: 2,
          fontFamily: fonts.sans, fontSize: 12, textAlign: 'left',
          bgcolor: alpha(c.danger, 0.12), color: c.text,
          '& .MuiAlert-icon': { color: c.danger } }}>{errorText}</Alert>}
      </DialogContent>
      <DialogActions disableSpacing sx={{ px: 3.5, pt: 0, pb: 3, gap: 0.75,
        flexDirection: actions ? 'row' : 'column', flexWrap: 'wrap' }}>
        {actions ? actions : !showConfirm ? cancelButton : cancelIsPrimary ? <>{cancelButton}{confirmButton}</> : <>{confirmButton}{cancelButton}</>}
      </DialogActions>
    </Dialog>
  )
}
