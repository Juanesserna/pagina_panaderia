import nodemailer from 'nodemailer'

// Envío de correos (invitaciones y códigos de recuperación).
//  · Con GMAIL_USER y GMAIL_APP_PASSWORD: se envía por Gmail (contraseña de aplicación, no la de la cuenta).
//  · Sin ellos (desarrollo): el mensaje se escribe en la consola del backend, para poder probar.
// enviar({ para, asunto, texto }) → true si salió por correo.
export function crearCorreo(config, log = console) {
  if (!config.GMAIL_USER || !config.GMAIL_APP_PASSWORD) {
    return {
      porCorreo: false,
      async enviar({ para, asunto, texto }) {
        if (config.NODE_ENV !== 'test') log.info(`\n✉️  (sin Gmail configurado) Para: ${para}\n   ${asunto}\n\n${texto}\n`)
        return false
      },
    }
  }
  const transporte = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: config.GMAIL_USER, pass: config.GMAIL_APP_PASSWORD },
  })
  return {
    porCorreo: true,
    async enviar({ para, asunto, texto }) {
      try {
        await transporte.sendMail({ from: `"Al Horno" <${config.GMAIL_USER}>`, to: para, subject: asunto, text: texto })
        return true
      } catch (err) {
        // No se corta la operación: el Gerente igual puede copiar el enlace
        log.error('❌ No se pudo enviar el correo:', err.message)
        return false
      }
    },
  }
}
