import Alert from '@mui/material/Alert'
import { alpha } from '@mui/material/styles'

export default function UsuariosAlert({ severity = 'info', sx, ...props }) {
  return (
    <Alert
      {...props}
      severity={severity}
      variant="outlined"
      sx={[
        theme => {
          const color = theme.palette[severity].main
          return {
            alignItems: 'center',
            py: 0.25,
            px: 1.25,
            borderRadius: 2,
            borderColor: alpha(color, 0.35),
            bgcolor: alpha(color, 0.07),
            color: 'text.primary',
            fontSize: 12.5,
            '& .MuiAlert-icon': { color, mr: 1 },
            '& .MuiAlert-message': { py: 0.75, minWidth: 0, overflowWrap: 'anywhere' },
            '& .MuiAlert-action': { alignItems: 'center', p: 0, mr: 0, ml: 1 },
          }
        },
        sx,
      ]}
    />
  )
}
