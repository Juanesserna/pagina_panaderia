import { WHATSAPP_NUMERO } from '../constants/contacto.constants'

// Enlace que abre un chat de WhatsApp con la panadería y el mensaje ya escrito
export const enlaceWhatsapp = (mensaje = '') =>
  `https://wa.me/${WHATSAPP_NUMERO}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ''}`
