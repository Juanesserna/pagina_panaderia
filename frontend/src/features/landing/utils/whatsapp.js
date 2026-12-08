import { WHATSAPP_GENERICO, WHATSAPP_NUMERO } from '../constants/contacto.constants'

// Enlace que abre un chat de WhatsApp con la panadería y el mensaje ya escrito.
// Sin número definido abre WhatsApp Web (no se puede dejar el mensaje escrito).
export const enlaceWhatsapp = (mensaje = '') =>
  !WHATSAPP_NUMERO
    ? WHATSAPP_GENERICO
    : `https://wa.me/${WHATSAPP_NUMERO}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ''}`
