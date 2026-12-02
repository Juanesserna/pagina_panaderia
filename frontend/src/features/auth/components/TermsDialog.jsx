import { useId } from 'react'
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  IconButton,
  Button,
  Box,
} from '@mui/material'
import { alpha } from '@mui/material/styles'
import {
  IconX,
  IconCheck,
  IconFileDescription,
  IconShieldCheck,
} from '@tabler/icons-react'
import { getColors, fonts } from '@app/theme/colors'

// Contenido provisional sujeto a revisión y aprobación.
const DOCUMENTS = {
  terms: {
    title: 'Términos y condiciones',
    subtitle: 'Condiciones de uso de la plataforma',
    icon: IconFileDescription,
    sections: [
      {
        title: '1. Uso de la plataforma',
        text: 'Al Horno es una plataforma que facilita la consulta de productos y la gestión de pedidos y compras.',
      },
      {
        title: '2. Registro de usuarios',
        text: 'El usuario debe proporcionar información veraz, completa y actualizada durante el registro.',
      },
      {
        title: '3. Seguridad de la cuenta',
        text: 'El usuario es responsable de proteger sus credenciales y comunicar cualquier acceso no autorizado a su cuenta.',
      },
      {
        title: '4. Uso responsable',
        text: 'No está permitido utilizar la plataforma para actividades fraudulentas, accesos no autorizados o acciones que afecten su funcionamiento.',
      },
      {
        title: '5. Pedidos y compras',
        text: 'Las condiciones comerciales, precios y disponibilidad de los productos deberán informarse antes de confirmar cada compra.',
      },
    ],
  },

  privacy: {
    title: 'Tratamiento de datos personales',
    subtitle: 'Privacidad y protección de tu información',
    icon: IconShieldCheck,
    sections: [
      {
        title: '1. Información recopilada',
        text: 'La plataforma contempla la recopilación de datos de identificación y contacto necesarios para gestionar las cuentas y los servicios solicitados.',
      },
      {
        title: '2. Finalidad del tratamiento',
        text: 'Los datos podrán utilizarse para gestionar el registro, la autenticación, los pedidos, las compras y la atención al usuario.',
      },
      {
        title: '3. Protección de la información',
        text: 'El responsable del tratamiento deberá implementar medidas de seguridad apropiadas para proteger los datos personales.',
      },
      {
        title: '4. Derechos del titular',
        text: 'El titular tiene derecho a conocer, actualizar y rectificar sus datos personales, solicitar prueba de la autorización y ejercer los demás derechos establecidos por la legislación aplicable.',
      },
      {
        title: '5. Marco normativo',
        text: 'El tratamiento de datos personales deberá ajustarse a la Ley 1581 de 2012 y demás disposiciones aplicables en Colombia.',
      },
    ],
  },
}

export default function TermsDialog({
  open,
  onClose,
  onAccept,
  type = 'terms',
  isDark = false,
}) {
  const titleId = useId()
  const c = getColors(isDark)

  const documentType = Object.hasOwn(DOCUMENTS, type)
    ? type
    : 'terms'

  const document = DOCUMENTS[documentType]
  const Icon = document.icon

  // Colores coherentes con Gestión de Acceso.
  const paperBg = isDark ? c.surface : '#FFFCF8'
  const textColor = c.text
  const mutedColor = isDark ? c.textMuted : '#796655'
  const accentColor = isDark ? '#E4A675' : '#A65B2B'

  const primaryColor = isDark ? c.accent : '#A65B2B'
  const primaryHover = isDark ? '#DB925E' : '#8C4821'
  const buttonTextColor = isDark ? c.bg : '#FFFFFF'

  const borderColor = isDark ? '#59483B' : '#E4D9C8'

  const canAccept = typeof onAccept === 'function'

  // Cierra sin modificar la autorización.
  const handleClose = () => {
    onClose?.()
  }

  // Acepta únicamente el documento abierto.
  const handleAccept = () => {
    if (canAccept) {
      onAccept(documentType)
    }

    handleClose()
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullWidth
      maxWidth="sm"
      scroll="paper"
      aria-labelledby={titleId}
      slotProps={{
        paper: {
          sx: {
            bgcolor: paperBg,
            color: textColor,
            backgroundImage: 'none',
            borderRadius: 4,
            border: `1px solid ${borderColor}`,
            maxHeight: 'calc(100dvh - 48px)',
            m: { xs: 2, sm: 3 },

            boxShadow: `0 20px 60px ${alpha(
              '#000000',
              isDark ? 0.35 : 0.18
            )}`,
          },
        },
      }}
    >
      {/* Encabezado del documento */}
      <DialogTitle
        id={titleId}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          px: { xs: 2.5, sm: 3 },
          pt: 3,
          pb: 2.5,
          pr: 6,
          position: 'relative',
          flexShrink: 0,
          color: textColor,
        }}
      >
        {/* Icono representativo */}
        <Box
          sx={{
            display: 'grid',
            placeItems: 'center',
            width: 52,
            height: 52,
            flexShrink: 0,
            borderRadius: '50%',
            bgcolor: alpha(accentColor, 0.12),
            color: accentColor,
            border: `1px solid ${alpha(
              accentColor,
              0.16
            )}`,
          }}
        >
          <Icon
            size={26}
            stroke={1.7}
            aria-hidden="true"
          />
        </Box>

        {/* Título y descripción */}
        <Box sx={{ minWidth: 0 }}>
          <Typography
            component="span"
            sx={{
              display: 'block',
              fontFamily: fonts.sans,
              fontSize: { xs: 16, sm: 19 },
              fontWeight: 700,
              lineHeight: 1.4,
              color: textColor,
              mb: 0.5,
            }}
          >
            {document.title}
          </Typography>

          <Typography
            component="span"
            sx={{
              display: 'block',
              fontFamily: fonts.sans,
              fontSize: 12,
              fontWeight: 400,
              lineHeight: 1.5,
              color: mutedColor,
            }}
          >
            {document.subtitle}
          </Typography>
        </Box>

        {/* Cerrar documento sin aceptar */}
        <IconButton
          type="button"
          onClick={handleClose}
          aria-label="Cerrar documento"
          size="small"
          sx={{
            position: 'absolute',
            right: 12,
            top: 12,
            color: mutedColor,

            '&:hover': {
              bgcolor: alpha(accentColor, 0.1),
              color: accentColor,
            },

            '&.Mui-focusVisible': {
              outline: `2px solid ${accentColor}`,
              outlineOffset: 2,
            },
          }}
        >
          <IconX size={20} stroke={1.7} />
        </IconButton>
      </DialogTitle>

      {/* Contenido del documento */}
      <DialogContent
        dividers
        sx={{
          px: { xs: 2.5, sm: 3.5 },
          py: 2.5,
          borderColor,
          bgcolor: paperBg,
          overflowX: 'hidden',
          scrollbarWidth: 'thin',
          scrollbarColor: `${borderColor} transparent`,

          '&::-webkit-scrollbar': {
            width: 6,
          },

          '&::-webkit-scrollbar-thumb': {
            bgcolor: borderColor,
            borderRadius: 8,
          },

          '&::-webkit-scrollbar-track': {
            bgcolor: 'transparent',
          },
        }}
      >
        {document.sections.map(({ title, text }, index) => (
          <Box
            key={title}
            component="section"
            sx={{
              pb: 2,
              mb: 2,

              borderBottom:
                index < document.sections.length - 1
                  ? `1px solid ${alpha(borderColor, 0.65)}`
                  : 'none',
            }}
          >
            <Typography
              component="h3"
              sx={{
                fontFamily: fonts.sans,
                fontSize: 14,
                fontWeight: 600,
                color: textColor,
                lineHeight: 1.5,
                mb: 0.75,
              }}
            >
              {title}
            </Typography>

            <Typography
              sx={{
                fontFamily: fonts.sans,
                fontSize: 13,
                lineHeight: 1.85,
                color: mutedColor,
              }}
            >
              {text}
            </Typography>
          </Box>
        ))}

        {/* Nota provisional discreta */}
        <Box
          sx={{
            borderTop: `1px solid ${borderColor}`,
            pt: 1.75,
          }}
        >
          <Typography
            sx={{
              fontFamily: fonts.sans,
              fontSize: 11,
              fontStyle: 'italic',
              lineHeight: 1.6,
              color: mutedColor,
            }}
          >
            Documento provisional para fines académicos.
            Pendiente de revisión y aprobación.
          </Typography>
        </Box>
      </DialogContent>

      {/* Acciones del documento */}
      <DialogActions
        disableSpacing
        sx={{
          px: { xs: 2.5, sm: 3 },
          py: 2,
          gap: 1.5,
          justifyContent: 'flex-end',
          flexShrink: 0,
          flexWrap: 'wrap',
          bgcolor: paperBg,
        }}
      >
        {canAccept && (
          <Button
            type="button"
            onClick={handleClose}
            sx={{
              minHeight: 42,
              px: 2,
              color: mutedColor,
              fontFamily: fonts.sans,
              fontSize: 13,
              fontWeight: 500,
              textTransform: 'none',
              borderRadius: 2,

              '&:hover': {
                bgcolor: alpha(accentColor, 0.08),
                color: textColor,
              },

              '&.Mui-focusVisible': {
                outline: `2px solid ${accentColor}`,
                outlineOffset: 2,
              },
            }}
          >
            Cerrar
          </Button>
        )}

        <Button
          type="button"
          onClick={handleAccept}
          variant="contained"
          disableElevation
          startIcon={
            canAccept ? (
              <IconCheck size={18} stroke={1.8} />
            ) : undefined
          }
          sx={{
            minWidth: 130,
            minHeight: 42,
            px: 3,
            bgcolor: primaryColor,
            color: buttonTextColor,
            fontFamily: fonts.sans,
            fontSize: 13,
            fontWeight: 600,
            textTransform: 'none',
            borderRadius: 2,
            boxShadow: 'none',
            transition: 'background-color 180ms ease',

            '&:hover': {
              bgcolor: primaryHover,
              color: buttonTextColor,
              boxShadow: 'none',
            },

            '&.Mui-focusVisible': {
              outline: `2px solid ${accentColor}`,
              outlineOffset: 3,
            },

            '@media (prefers-reduced-motion: reduce)': {
              transition: 'none',
            },
          }}
        >
          {canAccept ? 'Aceptar' : 'Cerrar'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
