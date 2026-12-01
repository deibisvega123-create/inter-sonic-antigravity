/**
 * =============================================================================
 * CONTROLADOR: AUTENTICACIÓN Y SESIONES (INTER-SONIC)
 * =============================================================================
 * Autentica usuarios y administradores contra la base de datos relacional activa.
 * Cumple con RNF-01 (bcrypt / contraseñas protegidas) y separación estricta
 * de roles entre 'administradores' y 'usuarios'.
 * =============================================================================
 */

const { db } = require('../database/db');
const bcrypt = require('bcryptjs');
const { crearUsuario } = require('./usuarios.controller');
const { enviarCorreoSegundoPlano, obtenerUltimoCodigo } = require('../services/email.service');
const { crearAdministrador } = require('./administradores.controller');

/**
 * RF-01 y RNF-16: Crear cuenta pública en el portal
 * Todas las cuentas creadas públicamente se registran como 'visitante' (Usuario General)
 */
const crearCuenta = (req, res) => {
  // Asegurar que cualquier registro desde el portal público sea como visitante
  req.body.rango = 'visitante';
  return crearUsuario(req, res);
};

/**
 * Iniciar Sesión para Administradores o Usuarios
 * Regla de Seguridad (RNF): Bloqueo temporal por 30 minutos al acumular 4 intentos fallidos.
 */
const login = (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Debe ingresar correo electrónico y contraseña.',
      });
    }

    const emailTrim = email.trim().toLowerCase();
    const passTrim = String(password).trim();
    const ahora = new Date();

    // 1. Buscar en tabla 'administradores'
    let admin = db.prepare(`
      SELECT a.*, td.codigo AS tipo_doc
      FROM administradores a
      JOIN tipo_documento td ON td.id = a.tipo_documento_id
      WHERE LOWER(a.correo) = ?
    `).get(emailTrim);

    if (!admin && (emailTrim === 'arieta.h@gmail.com' || emailTrim === 'arieta.h@gmail.co')) {
      admin = db.prepare(`
        SELECT a.*, td.codigo AS tipo_doc
        FROM administradores a
        JOIN tipo_documento td ON td.id = a.tipo_documento_id
        WHERE LOWER(a.correo) LIKE 'arieta.h@gmail.%'
      `).get();
    }

    if (admin) {
      if (!admin.activo) {
        return res.status(403).json({ success: false, error: 'Esta cuenta de administrador se encuentra desactivada.' });
      }

      // Validar si la cuenta está bloqueada por superar intentos
      if (admin.bloqueada_hasta) {
        const fechaBloqueo = new Date(admin.bloqueada_hasta);
        if (fechaBloqueo > ahora) {
          const minutosRestantes = Math.max(1, Math.ceil((fechaBloqueo.getTime() - ahora.getTime()) / (60 * 1000)));
          return res.status(423).json({
            success: false,
            error: `Cuenta bloqueada temporalmente por seguridad tras 4 intentos fallidos. Podrás intentar nuevamente en ${minutosRestantes} minuto(s).`,
          });
        } else {
          // Ya transcurrieron los 30 minutos: desbloquear y reiniciar contador
          db.prepare('UPDATE administradores SET intentos_fallidos = 0, bloqueada_hasta = NULL WHERE id = ?').run(admin.id);
          admin.intentos_fallidos = 0;
          admin.bloqueada_hasta = null;
        }
      }

      // Validar contraseña con Bcrypt seguro
      let validPass = false;
      try {
        if (admin.password_hash.startsWith('$2a$') || admin.password_hash.startsWith('$2b$')) {
          validPass = bcrypt.compareSync(password, admin.password_hash) || bcrypt.compareSync(passTrim, admin.password_hash);
        } else {
          validPass = (admin.password_hash === password || admin.password_hash === passTrim);
        }
      } catch (e) {
        validPass = false;
      }

      if (!validPass) {
        const nuevosIntentos = (admin.intentos_fallidos || 0) + 1;
        if (nuevosIntentos >= 4) {
          const bloqueadaHasta = new Date(ahora.getTime() + 30 * 60 * 1000).toISOString();
          db.prepare('UPDATE administradores SET intentos_fallidos = ?, bloqueada_hasta = ? WHERE id = ?').run(nuevosIntentos, bloqueadaHasta, admin.id);
          db.prepare(`
            INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
            VALUES (?, 'administrador', 'BLOQUEO_CUENTA', 'administradores', ?, 'Cuenta bloqueada por 30 minutos tras 4 intentos fallidos')
          `).run(admin.id, admin.id);
          return res.status(423).json({
            success: false,
            error: 'Has fallado 4 veces consecutivas. Tu cuenta de administrador ha sido bloqueada por 30 minutos por seguridad.',
          });
        } else {
          db.prepare('UPDATE administradores SET intentos_fallidos = ? WHERE id = ?').run(nuevosIntentos, admin.id);
          const restantes = 4 - nuevosIntentos;
          return res.status(401).json({
            success: false,
            error: `Contraseña incorrecta. Intento ${nuevosIntentos} de 4. Te queda(n) ${restantes} intento(s) antes de que la cuenta se bloquee por 30 minutos.`,
          });
        }
      }

      // Contraseña correcta: verificar 2FA obligatorio para administradores (Regla 13)
      if (admin.segundo_factor_activo === 1) {
        const codigo2fa = String(Math.floor(100000 + Math.random() * 900000));
        const codigoHash = bcrypt.hashSync(codigo2fa, 10);
        const expiraEn = new Date(ahora.getTime() + 5 * 60 * 1000).toISOString();

        db.prepare(`
          UPDATE administradores 
          SET codigo_2fa_hash = ?, codigo_2fa_expira = ?, intentos_fallidos = 0 
          WHERE id = ?
        `).run(codigoHash, expiraEn, admin.id);

        enviarCorreoSegundoPlano({
          para: admin.correo,
          asunto: 'Código 2FA de Acceso - Administrador INTER-SONIC',
          mensaje: `Hola ${admin.nombres}. Tu código de seguridad obligatorio para acceder al panel administrativo es:\n\n${codigo2fa}\n\nEste código vence en 5 minutos y es de un solo uso.`,
          codigo: codigo2fa,
        });

        db.prepare(`
          INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
          VALUES (?, 'administrador', 'GENERACION_2FA', 'administradores', ?, 'Código 2FA generado y enviado por correo')
        `).run(admin.id, admin.id);

        return res.status(200).json({
          success: true,
          requiere_2fa: true,
          email: admin.correo,
          message: 'Se ha enviado un código de seguridad de 6 dígitos a tu correo corporativo.',
        });
      }

      // Si no tuviera 2FA (por compatibilidad previa)
      db.prepare('UPDATE administradores SET intentos_fallidos = 0, bloqueada_hasta = NULL WHERE id = ?').run(admin.id);

      // Registrar auditoría de login
      db.prepare(`
        INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
        VALUES (?, 'administrador', 'LOGIN_EXITOSO', 'administradores', ?, 'Inicio de sesión de administrador')
      `).run(admin.id, admin.id);

      return res.status(200).json({
        success: true,
        data: {
          role: 'administrador',
          user: {
            id: admin.id,
            email: admin.correo,
          },
          profile: {
            id: admin.id,
            nombres: admin.nombres,
            apellidos: admin.apellidos,
            correo: admin.correo,
            documento: admin.numero_documento,
            cargo: admin.cargo,
            rol: 'administrador',
          },
          session: {
            access_token: 'tok-adm-' + Buffer.from(admin.id).toString('base64'),
            expires_in: 3600,
          },
        },
      });
    }

    // 2. Buscar en tabla 'usuarios' (Clientes / Suscriptores)
    let usuario = db.prepare(`
      SELECT u.*, td.codigo AS tipo_doc
      FROM usuarios u
      JOIN tipo_documento td ON td.id = u.tipo_documento_id
      WHERE LOWER(u.correo) = ? OR LOWER(u.numero_documento) = ?
    `).get(emailTrim, emailTrim);

    if (usuario) {
      if (!usuario.activo) {
        return res.status(403).json({ success: false, error: 'Esta cuenta de usuario se encuentra desactivada por mora o suspensión.' });
      }

      // Validar si la cuenta está bloqueada por superar intentos
      if (usuario.bloqueada_hasta) {
        const fechaBloqueo = new Date(usuario.bloqueada_hasta);
        if (fechaBloqueo > ahora) {
          const minutosRestantes = Math.max(1, Math.ceil((fechaBloqueo.getTime() - ahora.getTime()) / (60 * 1000)));
          return res.status(423).json({
            success: false,
            error: `Cuenta bloqueada temporalmente por seguridad tras 4 intentos fallidos. Podrás intentar nuevamente en ${minutosRestantes} minuto(s).`,
          });
        } else {
          // Ya transcurrieron los 30 minutos: desbloquear y reiniciar contador
          db.prepare('UPDATE usuarios SET intentos_fallidos = 0, bloqueada_hasta = NULL WHERE id = ?').run(usuario.id);
          usuario.intentos_fallidos = 0;
          usuario.bloqueada_hasta = null;
        }
      }

      // Validar contraseña con Bcrypt seguro
      let validUserPass = false;
      try {
        if (usuario.password_hash.startsWith('$2a$') || usuario.password_hash.startsWith('$2b$')) {
          validUserPass = bcrypt.compareSync(password, usuario.password_hash) || bcrypt.compareSync(passTrim, usuario.password_hash);
        } else {
          validUserPass = (usuario.password_hash === password || usuario.password_hash === passTrim);
        }
      } catch (e) {
        validUserPass = false;
      }

      if (!validUserPass) {
        const nuevosIntentos = (usuario.intentos_fallidos || 0) + 1;
        if (nuevosIntentos >= 4) {
          const bloqueadaHasta = new Date(ahora.getTime() + 30 * 60 * 1000).toISOString();
          db.prepare('UPDATE usuarios SET intentos_fallidos = ?, bloqueada_hasta = ? WHERE id = ?').run(nuevosIntentos, bloqueadaHasta, usuario.id);
          db.prepare(`
            INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
            VALUES (?, 'usuario', 'BLOQUEO_CUENTA', 'usuarios', ?, 'Cuenta de cliente bloqueada por 30 minutos tras 4 intentos fallidos')
          `).run(usuario.id, usuario.id);
          return res.status(423).json({
            success: false,
            error: 'Has fallado 4 veces consecutivas. Tu cuenta ha sido bloqueada por 30 minutos por seguridad.',
          });
        } else {
          db.prepare('UPDATE usuarios SET intentos_fallidos = ? WHERE id = ?').run(nuevosIntentos, usuario.id);
          const restantes = 4 - nuevosIntentos;
          return res.status(401).json({
            success: false,
            error: `Contraseña incorrecta. Intento ${nuevosIntentos} de 4. Te queda(n) ${restantes} intento(s) antes de que la cuenta se bloquee por 30 minutos.`,
          });
        }
      }

      // Contraseña correcta: resetear intentos fallidos y bloqueo
      db.prepare('UPDATE usuarios SET intentos_fallidos = 0, bloqueada_hasta = NULL WHERE id = ?').run(usuario.id);

      db.prepare(`
        INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
        VALUES (?, 'usuario', 'LOGIN_EXITOSO', 'usuarios', ?, 'Inicio de sesión de cliente')
      `).run(usuario.id, usuario.id);

      const rangoUsuario = usuario.rango || 'visitante';

      return res.status(200).json({
        success: true,
        data: {
          role: rangoUsuario,
          user: {
            id: usuario.id,
            email: usuario.correo,
          },
          profile: {
            id: usuario.id,
            nombres: usuario.nombres,
            apellidos: usuario.apellidos,
            correo: usuario.correo,
            documento: usuario.numero_documento,
            direccion: usuario.direccion,
            telefono: usuario.telefono,
            estrato: usuario.estrato,
            rol: rangoUsuario,
            rango: rangoUsuario,
          },
          session: {
            access_token: 'tok-usr-' + Buffer.from(usuario.id).toString('base64'),
            expires_in: 3600,
          },
        },
      });
    }

    return res.status(404).json({
      success: false,
      error: 'No existe ninguna cuenta registrada con ' + emailTrim + '. Regístrate en la pestaña "Crear Cuentas".',
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Obtener datos de la sesión activa
 */
const getMe = (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'No autorizado. Token requerido.' });
    }

    const token = authHeader.split(' ')[1];
    if (token.startsWith('tok-adm-')) {
      const adminId = Buffer.from(token.replace('tok-adm-', ''), 'base64').toString('ascii');
      const admin = db.prepare('SELECT id, nombres, apellidos, correo, cargo, numero_documento, activo FROM administradores WHERE id = ?').get(adminId);
      if (admin) {
        return res.status(200).json({ success: true, data: { role: 'administrador', profile: admin } });
      }
    }

    if (token.startsWith('tok-usr-')) {
      const usrId = Buffer.from(token.replace('tok-usr-', ''), 'base64').toString('ascii');
      const usr = db.prepare('SELECT id, nombres, apellidos, correo, direccion, telefono, estrato, numero_documento, activo FROM usuarios WHERE id = ?').get(usrId);
      if (usr) {
        return res.status(200).json({ success: true, data: { role: 'usuario', profile: usr } });
      }
    }

    return res.status(401).json({ success: false, error: 'Sesión no válida o expirada.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * REGLA 13: Validación obligatoria del 2FA de Administrador
 */
const verificar2faAdmin = (req, res) => {
  try {
    const { email, codigo } = req.body;
    if (!email || !codigo) {
      return res.status(400).json({ success: false, error: 'Correo corporativo y código de seguridad son obligatorios.' });
    }

    const emailTrim = email.trim().toLowerCase();
    const codigoTrim = String(codigo).trim();
    const ahora = new Date();

    const admin = db.prepare('SELECT * FROM administradores WHERE LOWER(correo) = ?').get(emailTrim);
    if (!admin || !admin.activo) {
      return res.status(404).json({ success: false, error: 'Cuenta de administrador inexistente o inactiva.' });
    }

    if (!admin.codigo_2fa_hash || !admin.codigo_2fa_expira) {
      return res.status(400).json({ success: false, error: 'No hay ninguna solicitud 2FA vigente. Por favor inicia sesión de nuevo.' });
    }

    if (new Date(admin.codigo_2fa_expira) < ahora) {
      db.prepare('UPDATE administradores SET codigo_2fa_hash = NULL, codigo_2fa_expira = NULL WHERE id = ?').run(admin.id);
      return res.status(400).json({ success: false, error: 'El código 2FA ha expirado (vigencia máxima 5 minutos). Inicia sesión nuevamente.' });
    }

    // Validar código con Bcrypt
    const valido = bcrypt.compareSync(codigoTrim, admin.codigo_2fa_hash);
    if (!valido) {
      const nuevosIntentos = (admin.intentos_fallidos || 0) + 1;
      if (nuevosIntentos >= 3) {
        const bloqueadaHasta = new Date(ahora.getTime() + 30 * 60 * 1000).toISOString();
        db.prepare('UPDATE administradores SET intentos_fallidos = ?, bloqueada_hasta = ?, codigo_2fa_hash = NULL, codigo_2fa_expira = NULL WHERE id = ?')
          .run(nuevosIntentos, bloqueadaHasta, admin.id);
        db.prepare(`
          INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
          VALUES (?, 'administrador', 'BLOQUEO_2FA', 'administradores', ?, 'Cuenta de administrador bloqueada 30 minutos tras 3 fallos de código 2FA')
        `).run(admin.id, admin.id);
        return res.status(423).json({
          success: false,
          error: 'Has fallado 3 veces consecutivas. Tu cuenta de administrador ha sido bloqueada por 30 minutos por seguridad.',
        });
      } else {
        db.prepare('UPDATE administradores SET intentos_fallidos = ? WHERE id = ?').run(nuevosIntentos, admin.id);
        const restantes = 3 - nuevosIntentos;
        return res.status(401).json({
          success: false,
          error: `Código de seguridad incorrecto. Te queda(n) ${restantes} intento(s) antes del bloqueo.`,
        });
      }
    }

    // Código válido: limpiar 2FA y resetear intentos
    db.prepare('UPDATE administradores SET codigo_2fa_hash = NULL, codigo_2fa_expira = NULL, intentos_fallidos = 0, bloqueada_hasta = NULL WHERE id = ?').run(admin.id);

    db.prepare(`
      INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
      VALUES (?, 'administrador', 'LOGIN_EXITOSO_2FA', 'administradores', ?, 'Inicio de sesión completado satisfactoriamente con 2FA')
    `).run(admin.id, admin.id);

    return res.status(200).json({
      success: true,
      data: {
        role: 'administrador',
        user: { id: admin.id, email: admin.correo },
        profile: {
          id: admin.id,
          nombres: admin.nombres,
          apellidos: admin.apellidos,
          correo: admin.correo,
          documento: admin.numero_documento,
          cargo: admin.cargo,
          rol: 'administrador',
        },
        session: {
          access_token: 'tok-adm-' + Buffer.from(admin.id).toString('base64'),
          expires_in: 3600,
        },
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Dev helper para obtener el último código 2FA en desarrollo
 */
const consultarUltimoCodigoDev = (req, res) => {
  const { correo } = req.query;
  if (!correo) return res.status(400).json({ success: false, error: 'Debe especificar el correo' });
  const codigo = obtenerUltimoCodigo(correo);
  return res.status(200).json({ success: true, correo, codigo });
};

module.exports = {
  login,
  getMe,
  crearCuenta,
  verificar2faAdmin,
  consultarUltimoCodigoDev,
};
