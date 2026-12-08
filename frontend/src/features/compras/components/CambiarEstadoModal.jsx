import { Box, ButtonBase, Typography } from '@mui/material'
import { Button, Modal, StatusBadge } from '@shared/ui'
import { ESTADO, estadoDotColor, estadoVariant } from '../constants/compras.constants'
import { opcionesEstadoParaFila } from '../utils/comprasHelpers'

// Solo ofrece los estados a los que la orden puede pasar (ver esTransicionValida en utils/).
// Una orden anulada es final: no se puede cambiar su estado.
export function CambiarEstadoModal({ open, compra, onClose, onSeleccionar }) {
  const anulada = compra?.estado === ESTADO.ANULADO
  return (
    <Modal open={open} onClose={onClose} title="Cambiar estado" size="sm" showDivider>
      {compra && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, bgcolor: 'background.alt', borderRadius: 1.5, px: 1.5, py: 1.25 }}>
            <Typography variant="body2">Estado actual:</Typography>
            <StatusBadge variant={estadoVariant[compra.estado]} dot>
              {compra.estado}
            </StatusBadge>
          </Box>

          {anulada ? (
            <Box sx={{ bgcolor: 'dangerDim', color: 'error.main', borderRadius: 1.5, px: 1.5, py: 1.25, border: '1px solid', borderColor: 'error.dim' }}>
              <Typography variant="body2">
                Esta orden está anulada y su estado es definitivo: no se puede cambiar.
              </Typography>
            </Box>
          ) : (
            <>
              <Typography variant="body2">
                Selecciona el nuevo estado para la orden <b>{compra.id}</b>:
              </Typography>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                {opcionesEstadoParaFila(compra.estado)
                  .filter((o) => o.value !== compra.estado)
                  .map((o) => (
                    <ButtonBase
                      key={o.value}
                      onClick={() => onSeleccionar(o.value)}
                      sx={{
                        display: 'flex',
                        justifyContent: 'flex-start',
                        alignItems: 'center',
                        gap: 1.25,
                        width: '100%',
                        textAlign: 'left',
                        borderRadius: 1.5,
                        px: 1.25,
                        py: 1,
                        bgcolor: 'background.alt',
                        '&:hover': { bgcolor: 'action.hover' },
                        '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
                      }}
                    >
                      <Box sx={{ width: 7, height: 7, borderRadius: '50%', flexShrink: 0, bgcolor: estadoDotColor[o.value] }} />
                      <Typography variant="subtitle1">{o.label}</Typography>
                      <Typography variant="body2">Cambiar a {o.label}</Typography>
                    </ButtonBase>
                  ))}
              </Box>
            </>
          )}

          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancelar
          </Button>
        </Box>
      )}
    </Modal>
  )
}
