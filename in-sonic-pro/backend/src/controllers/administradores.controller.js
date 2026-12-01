/**
 * =============================================================================
 * CONTROLADOR: ADMINISTRADORES (GESTIÓN CORPORATIVA Y PANEL DE SEGURIDAD)
 * =============================================================================
 * Implementa:
 * - RF-01, RF-05, RF-06: Gestión de personal administrativo con contraseñas Bcrypt
 * - Regla 9: Verificación de roles en el servidor y prevención de auto-aprobación
 * - Flujo A (Panel): Aprobación y Rechazo de solicitudes con motivo obligatorio
 * - Desbloqueo de cuentas e IPs bloqueadas
 * =============================================================================
 */

const bcrypt = require('bcryptjs');
const { db } = require('../database/db');
const { enviarCorreoSegundoPlano } = require('../services/email.service');

/**
 * Listar y buscar administradores
 */
const listarAdministradores = (req, res) => {
  try {
    const { busqueda, estado } = req.query;
    let sql = `
      SELECT a.id, a.tipo_documento_id, td.codigo AS tipo_doc_codigo, a.numero_documento,
             a.nombres, a.apellidos, a.correo, a.cargo, a.activo, a.creado_en
      FROM administradores a
      JOIN tipo_documento td ON td.id = a.tipo_documento_id
      WHERE 1=1
    `;
    const params = [];

    if (busqueda && busqueda.trim()) {
      sql += ` AND (a.nombres LIKE ? OR a.apellidos LIKE ? OR a.numero_documento LIKE ? OR a.correo LIKE ?)`;
      const term = `%${busqueda.trim()}%`;
      params.push(term, term, term, term);
    }

    if (estado !== undefined && estado !== '') {
      sql += ` AND a.activo = ?`;
      params.push(estado === '1' || estado === 'true' || estado === 1 ? 1 : 0);
    }

    sql += ` ORDER BY a.creado_en ASC`;

    const administradores = db.prepare(sql).all(...params);

    return res.status(200).json({
      success: true,
      total: administradores.length,
      data: administradores,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * RF-01: Crear cuenta de administrador (Solo a mano, nunca desde formulario público)
 */
const crearAdministrador = (req, res) => {
  try {
    const {
      nombres,
      apellidos,
      correo,
      tipo_documento_id = 1,
      numero_documento,
      password = 'password123',
      cargo = 'Administrador de Sistema',
    } = req.body;

    if (!nombres || !apellidos || !correo || !numero_documento || !password) {
      return res.status(400).json({
        success: false,
        error: 'Nombres, apellidos, correo, documento y contraseña son obligatorios.',
      });
    }

    const emailTrim = correo.trim().toLowerCase();
    const docTrim = numero_documento.trim();

    // Validación de duplicados
    const correoExistente = db.prepare('SELECT id FROM administradores WHERE correo = ? UNION SELECT id FROM usuarios WHERE correo = ?').get(emailTrim, emailTrim);
    if (correoExistente) {
      return res.status(409).json({
        success: false,
        error: 'El correo electrónico ya está registrado en el sistema.',
      });
    }

    const docExistente = db.prepare('SELECT id FROM administradores WHERE numero_documento = ?').get(docTrim);
    if (docExistente) {
      return res.status(409).json({
        success: false,
        error: 'El número de documento ya está registrado para otro administrador.',
      });
    }

    // Contraseña cifrada con Bcrypt (Regla 3)
    const passHash = bcrypt.hashSync(password, 10);
    const nuevoId = 'adm-' + Date.now();
    const adminEjecutor = req.admin?.id || 'adm-001';

    const transaccion = db.transaction(() => {
      db.prepare(`
        INSERT INTO administradores (
          id, tipo_documento_id, numero_documento, nombres, apellidos, correo,
          password_hash, cargo, activo, segundo_factor_activo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
      `).run(
        nuevoId,
        tipo_documento_id,
        docTrim,
        nombres.trim(),
        apellidos.trim(),
        emailTrim,
        passHash,
        cargo.trim()
      );

      db.prepare(`
        INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
        VALUES (?, 'administrador', 'CREAR_ADMINISTRADOR', 'administradores', ?, ?)
      `).run(
        adminEjecutor,
        nuevoId,
        `Se creó el administrador ${nombres} ${apellidos} (${emailTrim})`
      );
    });

    transaccion();

    return res.status(201).json({
      success: true,
      message: 'Cuenta de administrador creada exitosamente con 2FA habilitado.',
      data: { id: nuevoId, correo: emailTrim },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * RF-06: Modificar administrador
 */
const actualizarAdministrador = (req, res) => {
  try {
    const { id } = req.params;
    const { nombres, apellidos, correo, cargo } = req.body;

    db.prepare(`
      UPDATE administradores 
      SET nombres = ?, apellidos = ?, correo = ?, cargo = ?, actualizado_en = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(nombres, apellidos, correo, cargo, id);

    return res.status(200).json({
      success: true,
      message: 'Datos del administrador actualizados correctamente.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * RF-06: Activar o desactivar cuenta de administrador
 */
const cambiarEstadoAdmin = (req, res) => {
  try {
    const { id } = req.params;
    const { activo } = req.body;

    const nuevoEstado = activo ? 1 : 0;
    db.prepare('UPDATE administradores SET activo = ?, actualizado_en = CURRENT_TIMESTAMP WHERE id = ?').run(nuevoEstado, id);

    return res.status(200).json({
      success: true,
      message: `Cuenta de administrador ${nuevoEstado === 1 ? 'activada' : 'desactivada'} correctamente.`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// =============================================================================
// SECCIÓN DE SOLICITUDES DE VISITANTES Y ADMISIONES (FLUJO A - PANEL ADMIN)
// =============================================================================

/**
 * Listar solicitudes de registro de visitantes
 * Regla: Solicitudes sin revisar por más de 7 días se marcan automáticamente como vencidas.
 */
const listarSolicitudesRegistro = (req, res) => {
  try {
    // 1. Marcar como vencidas las que lleven más de 7 días en PENDIENTE_APROBACION
    db.prepare(`
      UPDATE solicitudes_registro 
      SET estado = 'VENCIDO', actualizado_en = CURRENT_TIMESTAMP 
      WHERE estado = 'PENDIENTE_APROBACION' AND creado_en < datetime('now', '-7 days')
    `).run();

    // 2. Obtener solicitudes
    const solicitudes = db.prepare(`
      SELECT s.*, td.codigo as tipo_doc_codigo, td.nombre as tipo_doc_nombre
      FROM solicitudes_registro s
      JOIN tipo_documento td ON td.id = s.tipo_documento_id
      ORDER BY s.creado_en DESC
    `).all();

    // Parsear alertas de seguridad si existen
    const formateadas = solicitudes.map((s) => ({
      ...s,
      alertas_seguridad: s.alertas_seguridad ? JSON.parse(s.alertas_seguridad) : [],
    }));

    return res.status(200).json({
      success: true,
      data: formateadas,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Aprobar Solicitud de Visitante (Pasa a estado ACTIVO en tabla usuarios)
 * Regla 9: Un administrador no puede aprobarse a sí mismo.
 */
const aprobarSolicitud = (req, res) => {
  try {
    const { id } = req.params;
    const admin = req.admin;

    const solicitud = db.prepare('SELECT * FROM solicitudes_registro WHERE id = ?').get(id);
    if (!solicitud) {
      return res.status(404).json({ success: false, error: 'Solicitud no encontrada.' });
    }

    if (solicitud.estado === 'ACTIVO') {
      return res.status(400).json({ success: false, error: 'Esta solicitud ya se encuentra aprobada.' });
    }

    // Regla: No auto-aprobación
    if (admin && admin.correo && solicitud.correo.toLowerCase() === admin.correo.toLowerCase()) {
      return res.status(403).json({
        success: false,
        error: 'Regla de seguridad: Un administrador no puede aprobar su propia solicitud de usuario.',
      });
    }

    // Generar ID U-1, U-2, U-3...
    const todosLosIds = db.prepare('SELECT id FROM usuarios').all();
    let maxNum = 0;
    for (const fila of todosLosIds) {
      const match = String(fila.id).match(/^U-(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }
    const nuevoId = `U-${maxNum + 1}`;

    const transaccion = db.transaction(() => {
      // 1. Insertar en tabla usuarios con estado ACTIVO y rol visitante
      db.prepare(`
        INSERT INTO usuarios (
          id, tipo_documento_id, numero_documento, nombres, apellidos, correo,
          password_hash, telefono, direccion, estrato, rango, rol, estado, activo,
          ip_registro, terminos_aceptados, politica_aceptada
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'visitante', 'visitante', 'ACTIVO', 1, ?, 1, 1)
      `).run(
        nuevoId,
        solicitud.tipo_documento_id,
        solicitud.numero_documento,
        solicitud.nombres,
        solicitud.apellidos,
        solicitud.correo,
        solicitud.password_hash,
        solicitud.telefono,
        solicitud.direccion,
        solicitud.estrato,
        solicitud.ip_origen
      );

      // 2. Consentimiento Habeas Data
      db.prepare(`
        INSERT INTO autorizacion_datos (usuario_id, version_politica) VALUES (?, '1.0')
      `).run(nuevoId);

      // 3. Actualizar estado de la solicitud
      db.prepare(`
        UPDATE solicitudes_registro 
        SET estado = 'ACTIVO', revisado_por = ?, revisado_en = CURRENT_TIMESTAMP, 
            usuario_id = ?, actualizado_en = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(admin.id, nuevoId, id);

      // 4. Auditoría
      db.prepare(`
        INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
        VALUES (?, ?, 'administrador', 'APROBAR_SOLICITUD_VISITANTE', 'solicitudes_registro', ?, ?)
      `).run(
        admin.ip || '127.0.0.1',
        admin.id,
        String(id),
        `Solicitud de ${solicitud.nombres} ${solicitud.apellidos} aprobada. Creado usuario ${nuevoId}`
      );
    });

    transaccion();

    // Enviar correo de confirmación al usuario en segundo plano
    enviarCorreoSegundoPlano({
      para: solicitud.correo,
      asunto: '¡Tu solicitud ha sido APROBADA en INTER-SONIC!',
      mensaje: `Hola ${solicitud.nombres}. Tu solicitud de registro ha sido aprobada exitosamente por nuestro equipo administrativo. Ya puedes iniciar sesión con tu correo electrónico y tu contraseña en la sección "Mi Cuenta" para consultar planes y servicios básicos.`,
    });

    return res.status(200).json({
      success: true,
      message: `Solicitud aprobada con éxito. Se ha creado la cuenta con ID ${nuevoId}.`,
      data: { usuario_id: nuevoId },
    });
  } catch (err) {
    console.error('Error al aprobar solicitud:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Rechazar Solicitud de Visitante (El motivo es obligatorio)
 * Regla: Se bloquea el registro por 30 días con ese documento.
 */
const rechazarSolicitud = (req, res) => {
  try {
    const { id } = req.params;
    const { motivo } = req.body;
    const admin = req.admin;

    if (!motivo || String(motivo).trim().length < 5) {
      return res.status(400).json({
        success: false,
        error: 'El motivo de rechazo es obligatorio y debe contener al menos 5 caracteres descriptivos.',
      });
    }

    const solicitud = db.prepare('SELECT * FROM solicitudes_registro WHERE id = ?').get(id);
    if (!solicitud) {
      return res.status(404).json({ success: false, error: 'Solicitud no encontrada.' });
    }

    const motivoLimpio = String(motivo).trim();

    db.prepare(`
      UPDATE solicitudes_registro 
      SET estado = 'RECHAZADO', motivo_rechazo = ?, revisado_por = ?, 
          revisado_en = CURRENT_TIMESTAMP, actualizado_en = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(motivoLimpio, admin.id, id);

    // Auditoría
    db.prepare(`
      INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
      VALUES (?, ?, 'administrador', 'RECHAZAR_SOLICITUD_VISITANTE', 'solicitudes_registro', ?, ?)
    `).run(
      admin.ip || '127.0.0.1',
      admin.id,
      String(id),
      `Solicitud rechazada. Motivo: ${motivoLimpio}`
    );

    // Enviar correo de notificación al usuario
    enviarCorreoSegundoPlano({
      para: solicitud.correo,
      asunto: 'Respuesta a tu solicitud de registro en INTER-SONIC',
      mensaje: `Hola ${solicitud.nombres}. Te informamos que tu solicitud de registro no ha podido ser aceptada en este momento.\n\nMotivo del rechazo: ${motivoLimpio}\n\nPodrás intentar radicar una nueva solicitud transcurridos 30 días.`,
    });

    return res.status(200).json({
      success: true,
      message: 'Solicitud rechazada correctamente y motivo registrado.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Listar Bloqueos Activos de Seguridad (IPs y Documentos)
 */
const listarBloqueos = (req, res) => {
  try {
    const bloqueos = db.prepare(`
      SELECT * FROM control_bloqueos 
      ORDER BY creado_en DESC
    `).all();

    return res.status(200).json({
      success: true,
      data: bloqueos,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Desbloquear manualmente IP o Documento
 */
const desbloquear = (req, res) => {
  try {
    const { id } = req.params;
    const admin = req.admin;

    const bloqueo = db.prepare('SELECT * FROM control_bloqueos WHERE id = ?').get(id);
    if (!bloqueo) {
      return res.status(404).json({ success: false, error: 'Registro de bloqueo no encontrado.' });
    }

    db.prepare('DELETE FROM control_bloqueos WHERE id = ?').run(id);

    db.prepare(`
      INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, detalles)
      VALUES (?, ?, 'administrador', 'DESBLOQUEO_MANUAL', 'control_bloqueos', ?)
    `).run(admin.ip || '127.0.0.1', admin.id, `Se desbloqueó manualmente ${bloqueo.tipo_bloqueo}: ${bloqueo.valor}`);

    return res.status(200).json({
      success: true,
      message: `${bloqueo.tipo_bloqueo} ${bloqueo.valor} desbloqueado exitosamente.`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Consultar bitácora completa de auditoría
 */
const listarAuditoria = (req, res) => {
  try {
    const { busqueda, accion, limite = 100 } = req.query;
    let sql = `
      SELECT r.id, r.usuario_o_admin_id, r.rol, r.accion, r.entidad, r.entidad_id, r.detalles, r.creado_en, r.ip,
             COALESCE(a.nombres || ' ' || a.apellidos, u.nombres || ' ' || u.apellidos, r.usuario_o_admin_id) AS autor_nombre
      FROM registros_auditoria r
      LEFT JOIN administradores a ON a.id = r.usuario_o_admin_id
      LEFT JOIN usuarios u ON u.id = r.usuario_o_admin_id
      WHERE 1=1
    `;
    const params = [];
    if (busqueda && busqueda.trim()) {
      sql += ` AND (r.detalles LIKE ? OR r.usuario_o_admin_id LIKE ? OR r.entidad_id LIKE ?)`;
      const term = `%${busqueda.trim()}%`;
      params.push(term, term, term);
    }
    if (accion && accion.trim()) {
      sql += ` AND r.accion = ?`;
      params.push(accion.trim());
    }
    sql += ` ORDER BY r.id DESC LIMIT ?`;
    params.push(Number(limite) || 100);

    const auditoria = db.prepare(sql).all(...params);
    return res.status(200).json({ success: true, data: auditoria });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = {
  listarAdministradores,
  crearAdministrador,
  actualizarAdministrador,
  cambiarEstadoAdmin,
  listarSolicitudesRegistro,
  aprobarSolicitud,
  rechazarSolicitud,
  listarBloqueos,
  desbloquear,
  listarAuditoria,
};
