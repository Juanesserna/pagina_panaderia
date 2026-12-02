import { Box, Typography, Button } from '@mui/material'
import { alpha } from '@mui/material/styles'
import { IconArrowLeft } from '@tabler/icons-react'
import { getColors, fonts } from '@app/theme/colors'

import logoClaro from '@assets/img/logo_claro.webp'
import logoOscuro from '@assets/img/logo_oscuro.webp'
import bakeryImage from '@assets/img/auth-bakery.webp'

export default function AuthLayout({
  open,
  onClose,
  title,
  description,
  children,
  isDark = false,
  submitting = false,
  wide = false,
  image = bakeryImage,
  backLabel = 'Volver al inicio',
}) {
  const c = getColors(isDark)

  const paperBg = isDark ? '#2A1D16' : '#FFFCF8'
  const textColor = isDark ? '#F2E9DD' : '#4A2E17'
  const mutedColor = isDark ? '#C4B5A6' : '#796655'
  const accentColor = isDark ? '#E4A675' : '#A65B2B'

  if (!open) return null

  return (
    <Box
      component="main"
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          md: 'minmax(0, 55fr) minmax(0, 45fr)',
          lg: 'minmax(0, 48fr) minmax(0, 52fr)',
        },
        width: '100%',
        minHeight: '100dvh',
        boxSizing: 'border-box',
        bgcolor: paperBg,

        // Iluminación ambiental cálida.
        backgroundImage: `
          radial-gradient(
            ellipse at 0% 0%,
            ${alpha(c.accent, isDark ? 0.10 : 0.08)},
            transparent 45%
          ),
          radial-gradient(
            ellipse at 50% 100%,
            ${alpha(c.accent, isDark ? 0.07 : 0.05)},
            transparent 50%
          )
        `,
      }}
    >
      {/* Panel izquierdo: autenticación */}
      <Box
        component="section"
        sx={{
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          minHeight: '100dvh',
          boxSizing: 'border-box',

          px: {
            xs: 3,
            sm: 4,
            lg: 6,
          },

          pt: {
            xs: 1.5,
            md: 1,
          },

          pb: {
            xs: 2,
            md: 1.5,
          },
        }}
      >
        {/* Navegación */}
        <Button
          type="button"
          onClick={onClose}
          disabled={submitting}
          startIcon={<IconArrowLeft size={18} />}
          sx={{
            alignSelf: 'flex-start',
            flexShrink: 0,
            color: mutedColor,
            fontFamily: fonts.sans,
            fontSize: 13,
            fontWeight: 500,
            textTransform: 'none',
            px: 0,
            mb: wide ? 0 : 1,

            '& .MuiButton-startIcon': {
              transition: 'transform 200ms ease',
            },

            '&:hover': {
              color: accentColor,
              bgcolor: 'transparent',

              '& .MuiButton-startIcon': {
                transform: 'translateX(-3px)',
              },
            },

            '&.Mui-focusVisible': {
              outline: `2px solid ${accentColor}`,
              outlineOffset: 4,
            },

            '@media (prefers-reduced-motion: reduce)': {
              '& .MuiButton-startIcon': {
                transition: 'none',
                transform: 'none',
              },

              '&:hover .MuiButton-startIcon': {
                transform: 'none',
              },
            },
          }}
        >
          {backLabel}
        </Button>

        {/* Contenido del formulario */}
        <Box
          sx={{
            width: '100%',
            maxWidth: wide ? 620 : 460,
            minWidth: 0,
            boxSizing: 'border-box',
            mx: 'auto',
            my: wide ? 0 : 'auto',
            pt: wide ? 0.5 : 2,
            pb: wide ? 0 : 2,
          }}
        >
          {/* Identidad y encabezado */}
          <Box
            key={title}
            sx={{
              textAlign: 'center',
              mb: wide ? 2 : 3,
              animation: 'authHeadingIn 400ms ease-out both',

              '@keyframes authHeadingIn': {
                from: {
                  opacity: 0,
                  transform: 'translateY(8px)',
                },

                to: {
                  opacity: 1,
                  transform: 'translateY(0)',
                },
              },

              '@media (prefers-reduced-motion: reduce)': {
                animation: 'none',
              },
            }}
          >
            <Box
              component="img"
              src={isDark ? logoOscuro : logoClaro}
              alt="Al Horno"
              sx={{
                display: 'block',
                width: wide ? 48 : 72,
                height: wide ? 48 : 72,
                objectFit: 'contain',
                mx: 'auto',
                mb: wide ? 0.5 : 1,
              }}
            />

            <Typography
              component="h1"
              sx={{
                fontFamily: fonts.serif,
                fontSize: {
                  xs: 26,
                  sm: wide ? 28 : 34,
                },
                fontWeight: 500,
                lineHeight: 1.2,
                color: textColor,
                mb: wide ? 0.5 : 0.75,
              }}
            >
              {title}
            </Typography>

            <Typography
              sx={{
                fontFamily: fonts.sans,
                fontSize: 13,
                lineHeight: 1.5,
                color: mutedColor,
                maxWidth: 480,
                mx: 'auto',
              }}
            >
              {description}
            </Typography>
          </Box>

          {children}
        </Box>
      </Box>

      {/* Panel derecho: experiencia visual de marca */}
      <Box
        component="aside"
        sx={{
          display: {
            xs: 'none',
            md: 'flex',
          },
          position: 'sticky',
          top: 0,
          height: '100dvh',
          minWidth: 0,
          boxSizing: 'border-box',

          p: {
            md: 1.5,
            lg: 2,
          },

          pl: {
            md: 0.5,
            lg: 1,
          },
        }}
      >
        {/* Contenedor enmarcado de la fotografía */}
        <Box
          sx={{
            position: 'relative',
            isolation: 'isolate',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            width: '100%',
            height: '100%',
            minWidth: 0,
            boxSizing: 'border-box',
            overflow: 'hidden',
            borderRadius: {
              md: '22px',
              lg: '28px',
            },
            bgcolor: '#382318',
            color: '#FFFFFF',

            border: `1px solid ${alpha(c.accent, 0.22)}`,

            boxShadow: `
              0 12px 40px
              ${alpha('#000000', isDark ? 0.28 : 0.12)}
            `,

            p: {
              md: 4,
              lg: 5,
              xl: 6,
            },

            animation: 'authPanelIn 650ms ease-out both',

            '@keyframes authPanelIn': {
              from: {
                opacity: 0,
                transform: 'translateX(12px)',
              },

              to: {
                opacity: 1,
                transform: 'translateX(0)',
              },
            },

            '@media (prefers-reduced-motion: reduce)': {
              animation: 'none',
            },
          }}
        >
          {/* Fotografía con entrada cinematográfica */}
          {image && (
            <Box
              component="img"
              src={image}
              alt=""
              sx={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'center 25%',

                opacity: isDark ? 0.82 : 0.94,

                animation:
                  'authImageReveal 1800ms cubic-bezier(0.22, 1, 0.36, 1) both',

                '@keyframes authImageReveal': {
                  from: {
                    transform: 'scale(1.09)',
                    opacity: 0,
                  },

                  to: {
                    transform: 'scale(1)',
                    opacity: isDark ? 0.82 : 0.94,
                  },
                },

                '@media (prefers-reduced-motion: reduce)': {
                  animation: 'none',
                  transform: 'none',
                },
              }}
            />
          )}

          {/* Degradados de profundidad y transparencia */}
          <Box
            aria-hidden="true"
            sx={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',

              background: `
                linear-gradient(
                  180deg,
                  rgba(35, 19, 10, 0.10) 0%,
                  transparent 30%,
                  rgba(35, 19, 10, 0.15) 48%,
                  rgba(30, 16, 8, 0.76) 80%,
                  rgba(25, 13, 7, 0.94) 100%
                ),
                linear-gradient(
                  90deg,
                  rgba(42, 29, 22, 0.25),
                  transparent 65%
                )
              `,
            }}
          />

          {/* Marco interior decorativo */}
          <Box
            aria-hidden="true"
            sx={{
              position: 'absolute',
              inset: {
                md: 12,
                lg: 16,
              },

              border: '1px solid rgba(255, 244, 230, 0.22)',
              borderRadius: {
                md: '15px',
                lg: '20px',
              },

              pointerEvents: 'none',
            }}
          />

          {/* Mensaje editorial de marca */}
          <Box
            sx={{
              position: 'relative',
              zIndex: 1,
              maxWidth: 480,

              animation:
                'authBrandIn 800ms 250ms ease-out both',

              '@keyframes authBrandIn': {
                from: {
                  opacity: 0,
                  transform: 'translateY(16px)',
                },

                to: {
                  opacity: 1,
                  transform: 'translateY(0)',
                },
              },

              '@media (prefers-reduced-motion: reduce)': {
                animation: 'none',
              },
            }}
          >
            {/* Detalle editorial */}
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                mb: 2,
              }}
            >
              <Box
                aria-hidden="true"
                sx={{
                  width: 30,
                  height: '1px',
                  bgcolor: '#E4B88F',
                }}
              />

              <Typography
                sx={{
                  fontFamily: fonts.sans,
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                  color: '#E4B88F',
                }}
              >
                Tradición artesanal
              </Typography>
            </Box>

            <Typography
              component="p"
              sx={{
                fontFamily: fonts.serif,
                fontSize: {
                  md: 34,
                  lg: 44,
                  xl: 48,
                },
                lineHeight: 1.1,
                fontWeight: 500,
                color: '#FFF4E6',
                mb: 2,
                textShadow: '0 2px 18px rgba(0,0,0,0.2)',
              }}
            >
              El sabor de lo hecho con amor.
            </Typography>

            <Typography
              sx={{
                fontFamily: fonts.sans,
                fontSize: 13,
                lineHeight: 1.7,
                color: '#E8D7C3',
                maxWidth: 340,
              }}
            >
              Disfruta cada momento con Al Horno.
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
