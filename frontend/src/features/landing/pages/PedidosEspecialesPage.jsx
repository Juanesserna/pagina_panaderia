// src/features/landing/pages/PedidosEspecialesPage.jsx
import { Link as RouterLink, useOutletContext } from 'react-router-dom'
import { Box, Typography, Button } from '@mui/material'
import {
  IconCake, IconToolsKitchen2, IconBuildingStore, IconBrandWhatsapp, IconMessageCircle,
  IconReceipt, IconCalendarCheck,
} from '@tabler/icons-react'
import { fonts } from '@app/theme/colors'
import { ROUTES } from '@app/router/routes'
import { SeccionTitulo, TarjetaInfo } from '../components/SeccionTitulo'
import { CONTACTO, MENSAJE_WHATSAPP_PEDIDO } from '../constants/contacto.constants'
import { enlaceWhatsapp } from '../utils/whatsapp'

const tipos = [
  {
    icon: <IconCake size={22} stroke={1.5} />,
    title: 'Tortas de celebración',
    desc: 'Cumpleaños, bautizos, grados y aniversarios. Cuéntanos el sabor, el tamaño y la ocasión.',
  },
  {
    icon: <IconToolsKitchen2 size={22} stroke={1.5} />,
    title: 'Catering artesanal',
    desc: 'Pasabocas, panes y postres para reuniones, desayunos de trabajo y eventos.',
  },
  {
    icon: <IconBuildingStore size={22} stroke={1.5} />,
    title: 'Pedidos por mayor',
    desc: 'Pan y pastelería en cantidad para empresas, cafeterías y negocios.',
  },
]

const pasos = [
  {
    icon: <IconMessageCircle size={22} stroke={1.5} />,
    title: 'Escríbenos',
    desc: 'Envíanos por WhatsApp qué necesitas, para cuántas personas y la fecha de tu evento.',
  },
  {
    icon: <IconReceipt size={22} stroke={1.5} />,
    title: 'Te cotizamos',
    desc: 'Te enviamos la propuesta con el valor y el tiempo de preparación.',
  },
  {
    icon: <IconCalendarCheck size={22} stroke={1.5} />,
    title: 'Confirma y recoge',
    desc: 'Confirmas el pedido y lo recoges en nuestra panadería el día acordado.',
  },
]

const estiloBoton = {
  borderRadius: '999px',
  px: 3.5,
  py: 1.4,
  fontFamily: fonts.sans,
  fontSize: 12,
  fontWeight: 500,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  transition: 'background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease',
  '&:focus-visible': { outline: '2px solid #C08552', outlineOffset: '2px' },
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
}

function BotonWhatsapp() {
  return (
    <Button
      component="a"
      href={enlaceWhatsapp(MENSAJE_WHATSAPP_PEDIDO)}
      target="_blank"
      rel="noopener noreferrer"
      startIcon={<IconBrandWhatsapp size={18} stroke={1.5} />}
      sx={{ ...estiloBoton, bgcolor: '#5B3023', color: '#FAF5EE', border: '1px solid rgba(192,133,82,0.45)', '&:hover': { bgcolor: '#4a2519', borderColor: '#C08552' } }}
    >
      Escríbenos por WhatsApp
    </Button>
  )
}

export default function PedidosEspecialesPage() {
  const { isDark } = useOutletContext()
  const suave = isDark ? 'rgba(243,233,220,0.65)' : 'rgba(46,24,16,0.6)'

  return (
    <>
      {/* Encabezado */}
      <Box component="section" sx={{ bgcolor: isDark ? '#150a03' : '#F7F0E6', pt: { xs: 14, md: 16 }, pb: { xs: 8, md: 10 } }}>
        <Box sx={{ maxWidth: 1200, mx: 'auto', px: 3 }}>
          <SeccionTitulo isDark={isDark} eyebrow="Pedidos especiales" title="¿Tienes un evento especial?" como="h1">
            Tortas de celebración, catering artesanal y pedidos por mayor para empresas y eventos. Escríbenos y
            preparamos tu pedido.
          </SeccionTitulo>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
            <BotonWhatsapp />
            <Typography sx={{ fontFamily: fonts.sans, fontSize: 13, fontWeight: 300, color: suave }}>
              o llámanos al {CONTACTO.telefono}
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Qué preparamos */}
      <Box component="section" sx={{ bgcolor: isDark ? '#1A0D07' : '#FFFFFF', py: { xs: 8, md: 12.5 } }}>
        <Box sx={{ maxWidth: 1200, mx: 'auto', px: 3 }}>
          <SeccionTitulo isDark={isDark} eyebrow="Lo que preparamos" title="Tipos de pedido" centrado />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 3 }}>
            {tipos.map((t) => (
              <TarjetaInfo key={t.title} isDark={isDark} icon={t.icon} title={t.title}>
                {t.desc}
              </TarjetaInfo>
            ))}
          </Box>
        </Box>
      </Box>

      {/* Cómo pedir */}
      <Box component="section" sx={{ bgcolor: isDark ? '#150a03' : '#FAF5EE', py: { xs: 8, md: 12.5 } }}>
        <Box sx={{ maxWidth: 1200, mx: 'auto', px: 3 }}>
          <SeccionTitulo isDark={isDark} eyebrow="Simple y directo" title="Cómo hacer tu pedido" centrado />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 3, mb: 6 }}>
            {pasos.map((p) => (
              <TarjetaInfo key={p.title} isDark={isDark} icon={p.icon} title={p.title}>
                {p.desc}
              </TarjetaInfo>
            ))}
          </Box>
          <Typography sx={{ fontFamily: fonts.sans, fontSize: 13.5, fontWeight: 300, color: suave, textAlign: 'center', maxWidth: 560, mx: 'auto' }}>
            Te recomendamos escribirnos con anticipación, sobre todo para tortas y pedidos grandes.
          </Typography>
        </Box>
      </Box>

      {/* Cierre */}
      <Box component="section" sx={{ bgcolor: '#2E1810', py: { xs: 8, md: 10 } }}>
        <Box sx={{ maxWidth: 780, mx: 'auto', px: 3, textAlign: 'center' }}>
          <SeccionTitulo isDark={isDark} eyebrow="Hablemos" title="Cotiza tu pedido" centrado claro>
            ¿Solo quieres pan del día? Mira nuestro catálogo y compra en línea.
          </SeccionTitulo>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, justifyContent: 'center' }}>
            <BotonWhatsapp />
            <Button
              component={RouterLink}
              to={ROUTES.CATALOGO}
              sx={{ ...estiloBoton, color: '#C08552', border: '1px solid #C08552', '&:hover': { bgcolor: '#C08552', color: '#FAF5EE' } }}
            >
              Ver catálogo
            </Button>
          </Box>
        </Box>
      </Box>
    </>
  )
}
