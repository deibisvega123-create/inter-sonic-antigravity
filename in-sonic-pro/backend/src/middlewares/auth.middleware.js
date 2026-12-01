/**
 * =============================================================================
 * IN-SONIC: MIDDLEWARE DE AUTENTICACIÓN Y VERIFICACIÓN DE ROLES EN SERVIDOR
 * =============================================================================
 * Regla 9: El servidor verifica el rol de administrador en CADA acción.
 * Si alguien sin ese rol intenta entrar, se rechaza con 403 y se registra en auditoría.
 * =============================================================================
 */

const { db } = require('../database/db');

/**
 * Middleware: Exigir rol de Administrador en el Servidor
 */
const verificarAdmin = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      db.prepare(`
        INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, detalles)
        VALUES (?, 'ANONIMO', 'NO_AUTORIZADO', 'ACCESO_DENEGADO_SIN_TOKEN', 'Ruta administrativa protegida', 'Intento de acceso a ruta protegida sin token')
      `).run(ip);

      return res.status(401).json({
        success: false,
        error: 'Autenticación requerida. Token de autorización no suministrado.',
      });
    }

    const token = authHeader.split(' ')[1];

    // Verificar si es token de administrador
    if (!token.startsWith('tok-adm-')) {
      db.prepare(`
        INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, detalles)
        VALUES (?, 'TOKEN_NO_ADMIN', 'NO_AUTORIZADO', 'ACCESO_DENEGADO_ROL_INSUFICIENTE', 'Ruta administrativa protegida', 'Intento de acceso con token no administrativo')
      `).run(ip);

      return res.status(403).json({
        success: false,
        error: 'Acceso denegado. Se requieren privilegios de Administrador para realizar esta acción.',
      });
    }

    const adminId = Buffer.from(token.replace('tok-adm-', ''), 'base64').toString('ascii');
    const admin = db.prepare(`
      SELECT id, nombres, apellidos, correo, cargo, numero_documento, activo 
      FROM administradores WHERE id = ?
    `).get(adminId);

    if (!admin || !admin.activo) {
      db.prepare(`
        INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, detalles)
        VALUES (?, ?, 'administrador', 'ACCESO_DENEGADO_ADMIN_INACTIVO', 'administradores', 'Intento de acceso con administrador inactivo o borrado')
      `).run(ip, adminId);

      return res.status(403).json({
        success: false,
        error: 'Cuenta de administrador inactiva o revocada.',
      });
    }

    req.admin = admin;
    req.user = admin;
    next();
  } catch (err) {
    console.error('Error en verificarAdmin:', err);
    return res.status(500).json({ success: false, error: 'Error interno al verificar permisos de seguridad.' });
  }
};

/**
 * Middleware: Exigir cualquier usuario autenticado (Cliente, Visitante o Admin)
 */
const requireAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Autenticación requerida.' });
    }

    const token = authHeader.split(' ')[1];

    if (token.startsWith('tok-adm-')) {
      const adminId = Buffer.from(token.replace('tok-adm-', ''), 'base64').toString('ascii');
      const admin = db.prepare('SELECT * FROM administradores WHERE id = ? AND activo = 1').get(adminId);
      if (admin) {
        req.user = admin;
        req.user.rol = 'administrador';
        return next();
      }
    }

    if (token.startsWith('tok-usr-')) {
      const usrId = Buffer.from(token.replace('tok-usr-', ''), 'base64').toString('ascii');
      const usr = db.prepare('SELECT * FROM usuarios WHERE id = ? AND activo = 1').get(usrId);
      if (usr) {
        req.user = usr;
        req.user.rol = usr.rol || usr.rango || 'visitante';
        return next();
      }
    }

    return res.status(401).json({ success: false, error: 'Sesión inválida o expirada.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: 'Error de autenticación.' });
  }
};

module.exports = {
  verificarAdmin,
  requireAuth,
};
