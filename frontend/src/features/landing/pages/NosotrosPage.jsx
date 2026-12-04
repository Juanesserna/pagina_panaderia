// src/features/landing/pages/NosotrosPage.jsx
import { Link as RouterLink, useOutletContext } from 'react-router-dom'
import { Box, Typography, Button } from '@mui/material'
import { IconBread, IconLeaf, IconHeartHandshake, IconMapPin, IconClock, IconPhone, IconMail } from '@tabler/icons-react'
import { fonts } from '@app/theme/colors'
import { ROUTES } from '@app/router/routes'
import { Nosotros } from '../components/Nosotros'
import { SeccionTitulo, TarjetaInfo } from '../components/SeccionTitulo'
import { CONTACTO } from '../constants/contacto.constants'

const valores = [
  {
    icon: <IconBread size={22} stroke={1.5} />,
    title: 'Hecho a mano',
    desc: 'Amasamos, formamos y horneamos cada pieza en nuestra panadería, sin atajos ni mezclas industriales.',
  },
  {
    icon: <IconLeaf size={22} stroke={1.5} />,
    title: 'Ingredientes locales',
    desc: 'Trabajamos con agricultores y proveedores cercanos para tener harinas, lácteos y frutas frescas.',
  },
  {
    icon: <IconHeartHandshake size={22} stroke={1.5} />,
    title: 'Hecho con cariño',
    desc: 'Cada hornada sale con el mismo cuidado de siempre, para que llegue a tu mesa como en casa.',
  },
]

const proceso = [
  { num: '01', title: 'Seleccionamos', desc: 'Elegimos harinas, mantequilla y frutas de temporada.' },
  { num: '02', title: 'Fermentamos', desc: 'Damos a las masas el tiempo que necesitan para tener sabor y textura.' },
  { num: '03', title: 'Horneamos', desc: 'Horneamos cada mañana para que el pan esté fresco cuando llegas.' },
]

const visitanos = [
  { icon: <IconMapPin size={18} stroke={1.5} />, label: 'Dirección', text: CONTACTO.direccion },
  { icon: <IconClock size={18} stroke={1.5} />, label: 'Horario', text: CONTACTO.horario },
  { icon: <IconPhone size={18} stroke={1.5} />, label: 'Teléfono', text: CONTACTO.telefono },
  { icon: <IconMail size={18} stroke={1.5} />, label: 'Correo', text: CONTACTO.email },
]

const estiloBoton = {
  borderRadius: '999px',
  px: 3.5,
  py: 1.25,
  fontFamily: fonts.sans,
  fontSize: 11.5,
  fontWeight: 500,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  transition: 'background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease',
  '&:focus-visible': { outline: '2px solid #C08552', outlineOffset: '2px' },
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
}

export default function NosotrosPage() {
  const { isDark } = useOutletContext()
  const texto = isDark ? '#F3E9DC' : '#2E1810'
  const suave = isDark ? 'rgba(243,233,220,0.65)' : 'rgba(46,24,16,0.6)'

  return (
    <>
      {/* Encabezado */}
      <Box component="section" sx={{ bgcolor: isDark ? '#150a03' : '#F7F0E6', pt: { xs: 14, md: 16 }, pb: { xs: 6, md: 8 } }}>
        <Box sx={{ maxWidth: 1200, mx: 'auto', px: 3 }}>
          <SeccionTitulo isDark={isDark} eyebrow="Conócenos" title="Nosotros" como="h1">
            Somos Al Horno, una panadería artesanal que hornea cada día pan y pastelería con ingredientes
            locales y recetas de siempre.
          </SeccionTitulo>
        </Box>
      </Box>

      {/* Historia (la misma sección que se ve en el inicio) */}
      <Nosotros isDark={isDark} />

      {/* Valores */}
      <Box component="section" sx={{ bgcolor: isDark ? '#150a03' : '#FFFFFF', py: { xs: 8, md: 12.5 } }}>
        <Box sx={{ maxWidth: 1200, mx: 'auto', px: 3 }}>
          <SeccionTitulo isDark={isDark} eyebrow="Lo que nos mueve" title="Nuestros valores" centrado />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 3 }}>
            {valores.map((v) => (
              <TarjetaInfo key={v.title} isDark={isDark} icon={v.icon} title={v.title}>
                {v.desc}
              </TarjetaInfo>
            ))}
          </Box>
        </Box>
      </Box>

      {/* Cómo horneamos */}
      <Box component="section" sx={{ bgcolor: isDark ? '#1A0D07' : '#FAF5EE', py: { xs: 8, md: 12.5 } }}>
        <Box sx={{ maxWidth: 1200, mx: 'auto', px: 3 }}>
          <SeccionTitulo isDark={isDark} eyebrow="Del horno a tu mesa" title="Cómo horneamos" centrado />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: { xs: 4, md: 6 } }}>
            {proceso.map((p) => (
              <Box key={p.num} sx={{ borderTop: '1px solid rgba(192,133,82,0.35)', pt: 3 }}>
                <Typography sx={{ fontFamily: fonts.serif, fontSize: 44, fontWeight: 300, color: '#C08552', lineHeight: 1, mb: 1.5 }}>
                  {p.num}
                </Typography>
                <Typography sx={{ fontFamily: fonts.serif, fontSize: 24, fontWeight: 400, color: texto, mb: 1 }}>{p.title}</Typography>
                <Typography sx={{ fontFamily: fonts.sans, fontSize: 14, fontWeight: 300, lineHeight: 1.75, color: suave }}>{p.desc}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>

      {/* Visítanos */}
      <Box component="section" sx={{ bgcolor: isDark ? '#150a03' : '#F7F0E6', py: { xs: 8, md: 12.5 } }}>
        <Box
          sx={{
            maxWidth: 1200,
            mx: 'auto',
            px: 3,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
            gap: { xs: 5, md: 10 },
            alignItems: 'center',
          }}
        >
          <Box>
            <SeccionTitulo isDark={isDark} eyebrow="Te esperamos" title="Visítanos">
              Pasa por la panadería a conocernos, probar lo que sale del horno o recoger tu pedido.
            </SeccionTitulo>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
              <Button
                component={RouterLink}
                to={ROUTES.CATALOGO}
                sx={{ ...estiloBoton, bgcolor: '#5B3023', color: '#FAF5EE', border: '1px solid transparent', '&:hover': { bgcolor: '#4a2519', borderColor: '#C08552' } }}
              >
                Ver catálogo
              </Button>
              <Button
                component={RouterLink}
                to={ROUTES.PEDIDOS_ESPECIALES}
                sx={{ ...estiloBoton, color: '#C08552', border: '1px solid #C08552', '&:hover': { bgcolor: '#C08552', color: '#FAF5EE' } }}
              >
                Pedidos especiales
              </Button>
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            {visitanos.map((v) => (
              <Box
                key={v.label}
                sx={{ p: 2.5, bgcolor: isDark ? '#2E1810' : '#FFFFFF', border: '1px solid rgba(192,133,82,0.18)', borderRadius: '2px' }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: '#C08552', mb: 1 }}>
                  {v.icon}
                  <Typography sx={{ fontFamily: fonts.sans, fontSize: 11, fontWeight: 500, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'inherit' }}>
                    {v.label}
                  </Typography>
                </Box>
                <Typography sx={{ fontFamily: fonts.sans, fontSize: 14.5, fontWeight: 300, color: texto }}>{v.text}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    </>
  )
}
