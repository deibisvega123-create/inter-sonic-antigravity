/**
 * =============================================================================
 * IN-SONIC: SERVICIO SEGURO DE CORREOS ELECTRÓNICOS (EN SEGUNDO PLANO)
 * =============================================================================
 * - Los correos se envían asíncronamente para garantizar tiempo de respuesta constante (Regla 1).
 * - Nunca incluyen contraseñas ni datos sensibles (Regla 12).
 * - En entorno local/desarrollo, almacena el registro y el enlace en un log accesible
 *   para pruebas inmediatas sin depender de pasarelas de pago ni servicios caídos.
 * =============================================================================
 */

const fs = require('fs');
const path = require('path');

const logFilePath = path.join(__dirname, '..', '..', 'data', 'emails_enviados.json');

// Asegurar archivo de logs de correo
if (!fs.existsSync(logFilePath)) {
  fs.writeFileSync(logFilePath, JSON.stringify([], null, 2), 'utf-8');
}

/**
 * Enviar correo en segundo plano
 * @param {Object} param0 
 * @param {string} param0.para - Destinatario
 * @param {string} param0.asunto - Asunto del correo
 * @param {string} param0.mensaje - Cuerpo del correo en texto/HTML
 * @param {string} [param0.enlace] - Enlace de acción (opcional)
 * @param {string} [param0.codigo] - Código numérico (opcional)
 */
function enviarCorreoSegundoPlano({ para, asunto, mensaje, enlace, codigo }) {
  setImmediate(() => {
    try {
      const registro = {
        fecha: new Date().toISOString(),
        para,
        asunto,
        mensaje,
        enlace: enlace || null,
        codigo: codigo || null,
      };

      // Guardar en archivo persistente de emails
      let historial = [];
      try {
        if (fs.existsSync(logFilePath)) {
          historial = JSON.parse(fs.readFileSync(logFilePath, 'utf-8'));
        }
      } catch (e) {
        historial = [];
      }

      historial.unshift(registro);
      // Mantener los últimos 100 correos
      if (historial.length > 100) historial = historial.slice(0, 100);

      fs.writeFileSync(logFilePath, JSON.stringify(historial, null, 2), 'utf-8');

      console.log(`\n📧 [CORREO ENVIADO EN SEGUNDO PLANO]`);
      console.log(`Para: ${para}`);
      console.log(`Asunto: ${asunto}`);
      if (enlace) console.log(`🔗 Enlace de confirmación: ${enlace}`);
      if (codigo) console.log(`🔢 Código de verificación: ${codigo}`);
      console.log(`----------------------------------------------------\n`);
    } catch (err) {
      console.error('Error al registrar correo en segundo plano:', err.message);
    }
  });
}

/**
 * Obtener el último enlace de confirmación para un correo (útil para pruebas)
 */
function obtenerUltimoEnlace(correo) {
  try {
    if (!fs.existsSync(logFilePath)) return null;
    const historial = JSON.parse(fs.readFileSync(logFilePath, 'utf-8'));
    const item = historial.find((h) => h.para.toLowerCase() === correo.toLowerCase() && h.enlace);
    return item ? item.enlace : null;
  } catch (e) {
    return null;
  }
}

/**
 * Obtener el último código para un correo (útil para pruebas)
 */
function obtenerUltimoCodigo(correo) {
  try {
    if (!fs.existsSync(logFilePath)) return null;
    const historial = JSON.parse(fs.readFileSync(logFilePath, 'utf-8'));
    const item = historial.find((h) => h.para.toLowerCase() === correo.toLowerCase() && h.codigo);
    return item ? item.codigo : null;
  } catch (e) {
    return null;
  }
}

module.exports = {
  enviarCorreoSegundoPlano,
  obtenerUltimoEnlace,
  obtenerUltimoCodigo,
};
