import { useState } from 'react'
import {
  TextField,
  InputAdornment,
  IconButton,
} from '@mui/material'
import { alpha } from '@mui/material/styles'
import {
  IconEye,
  IconEyeOff,
  IconLock,
} from '@tabler/icons-react'
import { getColors, fonts } from '@app/theme/colors'

export default function AuthField({
  name,
  label,
  auth,
  isDark = false,
  icon: Icon,
  type = 'text',
  inputProps = {},
  autoComplete,
  disabled = false,
  required = true,
  onFocus,
  onBlur,
  sx,
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false)

  const c = getColors(isDark)

  const isPassword = type === 'password'
  const FieldIcon = Icon || (isPassword ? IconLock : null)

  // Colores adaptados al modo visual de Gestión de Acceso.
  const textColor = c.text
  const mutedColor = isDark ? c.textMuted : '#796655'
  const paperBg = isDark ? c.surface : '#FFFFFF'

  const focusColor = isDark ? '#E4A675' : '#A65B2B'
  const borderColor = isDark ? '#79604C' : '#C9B5A2'
  const errorColor = isDark ? '#FF9B94' : c.danger

  const disabledBg = isDark ? '#241811' : '#F4EFE9'
  const disabledText = isDark ? '#A99A8C' : '#8A7A68'
  const disabledBorder = isDark ? '#59483B' : '#DDD2C6'

  const error = auth.touched[name] && auth.errors[name]
  const isDisabled = disabled || auth.submitting

  const handleFocus = (event) => {
    onFocus?.(event)
  }

  const handleBlur = (event) => {
    auth.touch(name)
    onBlur?.(event)
  }

  return (
    <TextField
      {...props}
      name={name}
      label={label}
      type={isPassword && showPassword ? 'text' : type}
      value={auth.form[name] ?? ''}
      onChange={(event) =>
        auth.updateField(name, event.target.value)
      }
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDownCapture={(event) => {
        if (isDisabled || event.key !== 'Tab') return

        const target = event.target

        if (
          target.tagName !== 'INPUT' &&
          target.getAttribute('role') !== 'combobox'
        ) return

        if (
          target.getAttribute('aria-expanded') === 'true'
        ) return

        auth.handleFieldKeyDown(event, name)
      }}
      error={Boolean(error)}
      helperText={error || ''}
      disabled={isDisabled}
      autoComplete={autoComplete}
      required={required}
      fullWidth
      size="small"
      variant="outlined"
      slotProps={{
        htmlInput: inputProps,

        // Mantiene el selector en el mismo modo visual
        // que el formulario, incluso cuando usa un portal.
        select: {
          MenuProps: {
            slotProps: {
              paper: {
                sx: {
                  bgcolor: paperBg,
                  color: textColor,
                  backgroundImage: 'none',
                  border: `1px solid ${borderColor}`,
                  borderRadius: 2,
                  mt: 0.5,
                  boxShadow: `0 8px 24px ${alpha(
                    '#000000',
                    isDark ? 0.35 : 0.12
                  )}`,

                  '& .MuiMenuItem-root': {
                    fontFamily: fonts.sans,
                    fontSize: 13,
                    color: textColor,
                    minHeight: 40,
                    mx: 0.5,
                    borderRadius: 1.25,

                    '&:hover': {
                      bgcolor: alpha(focusColor, 0.1),
                    },

                    '&.Mui-selected': {
                      bgcolor: alpha(focusColor, 0.16),
                      color: textColor,
                      fontWeight: 600,
                    },

                    '&.Mui-selected:hover': {
                      bgcolor: alpha(focusColor, 0.22),
                    },

                    '&.Mui-focusVisible': {
                      bgcolor: alpha(focusColor, 0.2),
                    },
                  },
                },
              },
            },
          },
        },

        input: {
          startAdornment: FieldIcon ? (
            <InputAdornment position="start">
              <FieldIcon
                size={19}
                stroke={1.7}
                color={
                  isDisabled
                    ? disabledText
                    : error
                      ? errorColor
                      : mutedColor
                }
                aria-hidden="true"
              />
            </InputAdornment>
          ) : undefined,

          endAdornment: isPassword ? (
            <InputAdornment position="end">
              <IconButton
                type="button"
                edge="end"
                size="small"
                disabled={isDisabled}
                aria-label={
                  showPassword
                    ? 'Ocultar contraseña'
                    : 'Mostrar contraseña'
                }
                aria-pressed={showPassword}
                onMouseDown={(event) =>
                  event.preventDefault()
                }
                onClick={() =>
                  setShowPassword((prev) => !prev)
                }
                sx={{
                  color: mutedColor,
                  transition:
                    'color 180ms ease, background-color 180ms ease',

                  '&:hover': {
                    color: focusColor,
                    bgcolor: alpha(focusColor, 0.1),
                  },

                  '&.Mui-focusVisible': {
                    outline: `2px solid ${focusColor}`,
                    outlineOffset: 2,
                  },

                  '&.Mui-disabled': {
                    color: disabledText,
                  },

                  '@media (prefers-reduced-motion: reduce)': {
                    transition: 'none',
                  },
                }}
              >
                {showPassword
                  ? <IconEyeOff size={19} stroke={1.7} />
                  : <IconEye size={19} stroke={1.7} />}
              </IconButton>
            </InputAdornment>
          ) : undefined,
        },
      }}
      sx={[
        {
          // Contenedor principal del campo.
          '& .MuiOutlinedInput-root': {
            fontFamily: fonts.sans,
            fontSize: 14,
            color: textColor,
            bgcolor: paperBg,
            borderRadius: 2,
            minHeight: 46,

            transition:
              'background-color 180ms ease, box-shadow 180ms ease',

            '& fieldset': {
              borderColor,
              transition: 'border-color 180ms ease',
            },

            '&:hover:not(.Mui-disabled):not(.Mui-error) fieldset': {
              borderColor: focusColor,
            },

            '&.Mui-focused:not(.Mui-error)': {
              boxShadow: `0 0 0 3px ${alpha(
                focusColor,
                isDark ? 0.12 : 0.09
              )}`,

              '& fieldset': {
                borderColor: focusColor,
                borderWidth: 1.5,
              },
            },

            '&.Mui-error fieldset': {
              borderColor: errorColor,
            },

            '&.Mui-error.Mui-focused': {
              boxShadow: `0 0 0 3px ${alpha(
                errorColor,
                0.1
              )}`,

              '& fieldset': {
                borderColor: errorColor,
              },
            },

            '&.Mui-disabled': {
              bgcolor: disabledBg,

              '& fieldset': {
                borderColor: disabledBorder,
              },
            },

            '@media (prefers-reduced-motion: reduce)': {
              transition: 'none',

              '& fieldset': {
                transition: 'none',
              },
            },
          },

          // Etiquetas y estados de validación.
          '& .MuiInputLabel-root': {
            fontFamily: fonts.sans,
            fontSize: 14,
            color: mutedColor,

            '&.Mui-focused:not(.Mui-error)': {
              color: focusColor,
            },

            '&.Mui-error': {
              color: errorColor,
            },

            '&.Mui-disabled': {
              color: disabledText,
            },

            '& .MuiFormLabel-asterisk.Mui-error': {
              color: errorColor,
            },
          },

          // Texto ingresado y autocompletado del navegador.
          '& .MuiInputBase-input': {
            color: textColor,
            caretColor: focusColor,

            '&::placeholder': {
              color: mutedColor,
              opacity: 0.85,
            },

            '&.Mui-disabled': {
              color: disabledText,
              WebkitTextFillColor: disabledText,
            },

            '&:-webkit-autofill, &:-webkit-autofill:hover, &:-webkit-autofill:focus, &:-webkit-autofill:active': {
              WebkitBoxShadow:
                `0 0 0 1000px ${paperBg} inset`,
              WebkitTextFillColor: textColor,
              caretColor: textColor,
              borderRadius: 0,
              outline: 'none',
            },
          },

          // Iconos de los campos.
          '& .MuiInputAdornment-root': {
            color: mutedColor,
          },

          // Flecha del selector de documentos.
          '& .MuiSelect-icon': {
            color: mutedColor,
            transition: 'color 180ms ease',
          },

          '& .Mui-focused .MuiSelect-icon': {
            color: focusColor,
          },

          '& .MuiSelect-icon.Mui-disabled': {
            color: disabledText,
          },

          '& .MuiSelect-select': {
            color: textColor,
          },

          // Mensajes de validación.
          '& .MuiFormHelperText-root': {
            fontFamily: fonts.sans,
            fontSize: 12,
            lineHeight: 1.4,
            mx: 0.5,
            mt: 0.5,
            color: mutedColor,

            '&.Mui-error': {
              color: errorColor,
            },

            '&.Mui-disabled': {
              color: disabledText,
            },
          },

          '@media (prefers-reduced-motion: reduce)': {
            '& .MuiSelect-icon': {
              transition: 'none',
            },
          },
        },

        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    />
  )
}
