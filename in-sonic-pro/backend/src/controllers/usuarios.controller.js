/**
 * =============================================================================
 * CONTROLADOR: USUARIOS (CLIENTES DEL ISP)
 * =============================================================================
 * Implementa los requerimientos:
 * - RF-01: Crear cuentas de usuario (cliente)
 * - RF-05: Consultar cuentas por nombre, documento o estado
 * - RF-06: Modificar cuentas (nombres, dirección, teléfono, activar/desactivar)
 * - RNF-16: Autorización expresa de Habeas Data
 * =============================================================================
 */

const { db } = require('../database/db');
const bcrypt = require('bcryptjs');
const { enviarCorreoSegundoPlano } = require('../services/email.service');

/**
 * RF-05: Listar y buscar usuarios/clientes
 */
const listarUsuarios = (req, res) => {
  try {
    const { busqueda, estado } = req.query;
    let sql = `
      SELECT u.id, u.tipo_documento_id, td.codigo AS tipo_doc_codigo, td.nombre AS tipo_doc_nombre,
             u.numero_documento, u.nombres, u.apellidos, u.correo, u.telefono, u.direccion,
             u.estrato, COALESCE(u.rango, 'visitante') AS rango, u.activo, u.creado_en
      FROM usuarios u
      JOIN tipo_documento td ON td.id = u.tipo_documento_id
      WHERE 1=1
    `;
    const params = [];

    if (busqueda && busqueda.trim()) {
      // Búsqueda inteligente multi-término: nombres, apellidos, documento, correo e ID
      // Insensible a mayúsculas y minúsculas (LOWER)
      // Permite buscar "Janer", "Janer osorio", "Janer chiquillo", "2janer miguel", etc.
      const rawTokens = busqueda.trim().toLowerCase().split(/\s+/).filter(Boolean);
      for (const token of rawTokens) {
        // Si viene con prefijo numérico por error de digitación (ej: "2janer" -> "janer"), se limpia
        const clean = token.replace(/^\d+/, '');
        const t = clean.length > 0 ? clean : token;
        const term = `%${t}%`;

        sql += ` AND (
          LOWER(u.nombres || ' ' || u.apellidos) LIKE ?
          OR LOWER(u.apellidos || ' ' || u.nombres) LIKE ?
          OR LOWER(u.id) LIKE ?
          OR LOWER(u.numero_documento) LIKE ?
          OR LOWER(u.correo) LIKE ?
        )`;
        params.push(term, term, term, term, term);
      }
    }

    if (estado !== undefined && estado !== '') {
      sql += ` AND u.activo = ?`;
      params.push(estado === '1' || estado === 'true' || estado === 1 ? 1 : 0);
    }

    sql += ` ORDER BY u.creado_en DESC`;

    const usuarios = db.prepare(sql).all(...params);

    return res.status(200).json({
      success: true,
      total: usuarios.length,
      data: usuarios,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Obtener un usuario por ID
 */
const obtenerUsuarioPorId = (req, res) => {
  try {
    const { id } = req.params;
    const usuario = db.prepare(`
      SELECT u.id, u.tipo_documento_id, td.codigo AS tipo_doc_codigo, u.numero_documento,
             u.nombres, u.apellidos, u.correo, u.telefono, u.direccion, u.estrato, u.activo, u.creado_en
      FROM usuarios u
      JOIN tipo_documento td ON td.id = u.tipo_documento_id
      WHERE u.id = ?
    `).get(id);

    if (!usuario) {
      return res.status(404).json({ success: false, error: 'Usuario no encontrado.' });
    }

    return res.status(200).json({ success: true, data: usuario });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * RF-01 y RNF-16: Crear cuenta de usuario (Cliente ISP)
 */
const crearUsuario = (req, res) => {
  try {
    const {
      nombres,
      apellidos,
      correo,
      tipo_documento_id = 1,
      numero_documento,
      password = 'password123',
      telefono = '',
      direccion = '',
      estrato = 3,
      rango = 'visitante',
      autoriza_datos = true,
      admin_ejecutor_id = 'adm-001',
    } = req.body;

    // Validaciones de presencia
    if (!nombres || !apellidos || !correo || !numero_documento) {
      return res.status(400).json({
        success: false,
        error: 'Nombres, apellidos, correo y número de documento son obligatorios para el registro.',
      });
    }

    // RNF-16: Habeas data
    if (!autoriza_datos) {
      return res.status(400).json({
        success: false,
        error: 'RNF-16: Es obligatoria la autorización expresa para el tratamiento de datos personales.',
      });
    }

    const emailTrim = correo.trim().toLowerCase();
    const docTrim = numero_documento.trim();

    // RF-01: Validación de duplicados
    const correoExistente = db.prepare('SELECT id FROM usuarios WHERE correo = ? UNION SELECT id FROM administradores WHERE correo = ?').get(emailTrim, emailTrim);
    if (correoExistente) {
      return res.status(409).json({
        success: false,
        error: 'RF-01: El correo electrónico ya se encuentra registrado en el sistema.',
      });
    }

    const docExistente = db.prepare('SELECT id FROM usuarios WHERE tipo_documento_id = ? AND numero_documento = ?').get(tipo_documento_id, docTrim);
    if (docExistente) {
      return res.status(409).json({
        success: false,
        error: 'RF-01: El documento de identificación ya se encuentra registrado.',
      });
    }

    // Generación de ID consecutivo con formato U-1, U-2, U-3...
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

    const claveAsignada = (password || 'Cliente2026*').trim();
    const passwordHash = claveAsignada.startsWith('$2a$') || claveAsignada.startsWith('$2b$')
      ? claveAsignada
      : bcrypt.hashSync(claveAsignada, 10);

    const transaccion = db.transaction(() => {
      // 1. Insertar en tabla usuarios con rango (por defecto 'visitante' o 'cliente')
      db.prepare(`
        INSERT INTO usuarios (id, tipo_documento_id, numero_documento, nombres, apellidos, correo, password_hash, telefono, direccion, estrato, rango, activo)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `).run(
        nuevoId,
        tipo_documento_id,
        docTrim,
        nombres.trim(),
        apellidos.trim(),
        emailTrim,
        passwordHash,
        (telefono || '').trim(),
        (direccion || '').trim(),
        Number(estrato) || 3,
        rango
      );

      // 2. Insertar consentimiento de Habeas Data (RNF-16)
      db.prepare(`
        INSERT INTO autorizacion_datos (usuario_id, version_politica)
        VALUES (?, '1.0')
      `).run(nuevoId);

      // 3. Crear solicitud de admisión automática para la pestaña de Admisiones del Administrador
      db.prepare(`
        INSERT INTO solicitudes_admision (usuario_id, tipo_solicitud, asunto, mensaje, estado)
        VALUES (?, 'admision_cliente', 'Solicitud de Admisión como Cliente', 'Usuario general registrado en el portal. Pendiente de evaluación de rango.', 'pendiente')
      `).run(nuevoId);

      // 4. Auditoría
      db.prepare(`
        INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
        VALUES (?, 'administrador', 'CREACION_USUARIO', 'usuarios', ?, ?)
      `).run(admin_ejecutor_id, nuevoId, `Cuenta creada con rango ${rango}: ${nombres} ${apellidos} - Documento: ${docTrim} - Correo: ${emailTrim}`);
    });

    transaccion();

    // 5. Enviar credenciales iniciales al usuario por correo electrónico
    enviarCorreoSegundoPlano(
      emailTrim,
      'Bienvenido a INTER-SONIC - Credenciales de Acceso',
      `Estimado(a) ${nombres.trim()} ${apellidos.trim()}:\n\n` +
      `Tu cuenta ha sido creada exitosamente en la plataforma de INTER-SONIC con rango de ${rango === 'cliente' ? 'Cliente Titular' : 'Visitante'}.\n\n` +
      `Tus credenciales para acceder a "Mi Cuenta" son:\n` +
      `• Usuario / Correo: ${emailTrim}\n` +
      `• Cédula: ${docTrim}\n` +
      `• Contraseña asignada: ${claveAsignada}\n\n` +
      `Ya puedes iniciar sesión en nuestro portal para consultar tus planes, facturas y pagos.`
    );

    return res.status(201).json({
      success: true,
      message: `Cuenta de ${rango === 'visitante' ? 'Visitante' : 'Cliente'} creada exitosamente.`,
      data: {
        id: nuevoId,
        nombres: nombres.trim(),
        apellidos: apellidos.trim(),
        correo: emailTrim,
        numero_documento: docTrim,
        telefono,
        direccion,
        rango,
        activo: 1,
        password_asignada: claveAsignada,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Elevar o degradar rango de un usuario (Visitante <-> Cliente <-> Administrador)
 */
const cambiarRango = (req, res) => {
  try {
    const { id } = req.params;
    const { nuevo_rango, admin_ejecutor_id = 'adm-001' } = req.body;

    if (!['visitante', 'cliente', 'administrador'].includes(nuevo_rango)) {
      return res.status(400).json({
        success: false,
        error: 'Rango no válido. Opciones permitidas: visitante, cliente, administrador.',
      });
    }

    const usuario = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
    if (!usuario) {
      return res.status(404).json({ success: false, error: 'Usuario no encontrado.' });
    }

    const rangoAnterior = usuario.rango || 'visitante';

    const transaccion = db.transaction(() => {
      // 1. Actualizar rango en tabla usuarios
      db.prepare('UPDATE usuarios SET rango = ?, actualizado_en = CURRENT_TIMESTAMP WHERE id = ?').run(nuevo_rango, id);

      // 2. Si se eleva a administrador, registrarlo o activarlo en tabla administradores
      if (nuevo_rango === 'administrador') {
        const existeAdmin = db.prepare('SELECT id FROM administradores WHERE correo = ?').get(usuario.correo);
        if (!existeAdmin) {
          db.prepare(`
            INSERT INTO administradores (id, tipo_documento_id, numero_documento, nombres, apellidos, correo, password_hash, cargo, activo)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'Administrador Promovido', 1)
          `).run(
            'adm-' + usuario.id.replace(/^usr-|^U-/i, ''),
            usuario.tipo_documento_id,
            usuario.numero_documento,
            usuario.nombres,
            usuario.apellidos,
            usuario.correo,
            usuario.password_hash
          );
        } else {
          db.prepare('UPDATE administradores SET activo = 1 WHERE correo = ?').run(usuario.correo);
        }
      } else if (rangoAnterior === 'administrador' && nuevo_rango !== 'administrador') {
        // Si se degrada de admin a cliente o visitante, desactivar su cuenta de administrador
        db.prepare('UPDATE administradores SET activo = 0 WHERE correo = ?').run(usuario.correo);
      }

      // 3. Actualizar solicitudes de admisión del usuario
      if (nuevo_rango === 'cliente' || nuevo_rango === 'administrador') {
        db.prepare(`
          UPDATE solicitudes_admision 
          SET estado = 'aprobada', respuesta_admin = 'Aprobado y elevado a rango ' || ?, actualizado_en = CURRENT_TIMESTAMP
          WHERE usuario_id = ? AND estado = 'pendiente'
        `).run(nuevo_rango, id);
      } else if (nuevo_rango === 'visitante') {
        db.prepare(`
          UPDATE solicitudes_admision 
          SET estado = 'atendida', respuesta_admin = 'Rango ajustado a visitante', actualizado_en = CURRENT_TIMESTAMP
          WHERE usuario_id = ?
        `).run(id);
      }

      // 4. Auditoría
      db.prepare(`
        INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
        VALUES (?, 'administrador', 'CAMBIO_RANGO', 'usuarios', ?, ?)
      `).run(admin_ejecutor_id, id, `Rango modificado de ${rangoAnterior} a ${nuevo_rango} para ${usuario.nombres} ${usuario.apellidos}`);
    });

    transaccion();

    return res.status(200).json({
      success: true,
      message: `El usuario ${usuario.nombres} ha sido actualizado al rango de ${nuevo_rango.toUpperCase()}.`,
      data: { id, nuevo_rango },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Listar solicitudes de admisión, contacto y servicios básicos
 */
const listarSolicitudes = (req, res) => {
  try {
    const solicitudes = db.prepare(`
      SELECT s.*, u.nombres, u.apellidos, u.correo, u.numero_documento, u.telefono, u.direccion, u.rango
      FROM solicitudes_admision s
      JOIN usuarios u ON u.id = s.usuario_id
      ORDER BY s.creado_en DESC
    `).all();

    return res.status(200).json({
      success: true,
      total: solicitudes.length,
      data: solicitudes,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Crear una solicitud de contacto o servicio básico desde el portal de usuario general
 */
const crearSolicitud = (req, res) => {
  try {
    const { usuario_id, tipo_solicitud = 'servicio_basico', asunto, mensaje } = req.body;

    if (!usuario_id || !asunto) {
      return res.status(400).json({
        success: false,
        error: 'El ID de usuario y el asunto son obligatorios para radicar la solicitud.',
      });
    }

    const info = db.prepare(`
      INSERT INTO solicitudes_admision (usuario_id, tipo_solicitud, asunto, mensaje, estado)
      VALUES (?, ?, ?, ?, 'pendiente')
    `).run(usuario_id, tipo_solicitud, asunto.trim(), (mensaje || '').trim());

    return res.status(201).json({
      success: true,
      message: 'Solicitud radicada con éxito. Será evaluada en la pestaña de Admisiones del Administrador.',
      data: { id: info.lastInsertRowid },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Actualizar estado de una solicitud (aprobada, rechazada, atendida)
 */
const actualizarSolicitud = (req, res) => {
  try {
    const { id } = req.params;
    const { estado, respuesta_admin } = req.body;

    db.prepare(`
      UPDATE solicitudes_admision
      SET estado = COALESCE(?, estado),
          respuesta_admin = COALESCE(?, respuesta_admin),
          actualizado_en = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(estado, respuesta_admin, id);

    return res.status(200).json({ success: true, message: 'Solicitud actualizada correctamente.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * RF-06: Modificar datos de cuenta de usuario con REGULAMIENTO DE SEGURIDAD Y AUDITORÍA
 */
const actualizarUsuario = (req, res) => {
  try {
    const { id } = req.params;
    const {
      nombres,
      apellidos,
      correo,
      telefono,
      direccion,
      estrato,
      motivo_modificacion,
      admin_id = 'adm-001',
    } = req.body;

    const usuarioAnterior = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
    if (!usuarioAnterior) {
      return res.status(404).json({ success: false, error: 'Usuario no encontrado en la base de datos.' });
    }

    // REGULAMIENTO DE SEGURIDAD 1: Justificación obligatoria para evitar cambios arbitrarios
    if (!motivo_modificacion || motivo_modificacion.trim().length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Por regulamiento de seguridad y auditoría institucional, es obligatorio indicar el motivo o justificación del cambio de datos (mínimo 8 caracteres).',
      });
    }

    // REGULAMIENTO DE SEGURIDAD 2: Unicidad de correo
    if (correo && correo.trim().toLowerCase() !== usuarioAnterior.correo.toLowerCase()) {
      const emailTrim = correo.trim().toLowerCase();
      const correoExiste = db.prepare('SELECT id FROM usuarios WHERE LOWER(correo) = ? AND id != ?').get(emailTrim, id);
      if (correoExiste) {
        return res.status(409).json({ success: false, error: 'El correo electrónico ingresado ya pertenece a otro usuario registrado.' });
      }
    }

    // Detectar qué campos específicos cambiaron
    const cambios = [];
    if (nombres && nombres.trim() !== usuarioAnterior.nombres) cambios.push(`Nombres: "${usuarioAnterior.nombres}" -> "${nombres.trim()}"`);
    if (apellidos && apellidos.trim() !== usuarioAnterior.apellidos) cambios.push(`Apellidos: "${usuarioAnterior.apellidos}" -> "${apellidos.trim()}"`);
    if (correo && correo.trim().toLowerCase() !== usuarioAnterior.correo.toLowerCase()) cambios.push(`Correo: "${usuarioAnterior.correo}" -> "${correo.trim().toLowerCase()}"`);
    if (telefono && telefono.trim() !== (usuarioAnterior.telefono || '')) cambios.push(`Teléfono: "${usuarioAnterior.telefono || ''}" -> "${telefono.trim()}"`);
    if (direccion && direccion.trim() !== (usuarioAnterior.direccion || '')) cambios.push(`Dirección: "${usuarioAnterior.direccion || ''}" -> "${direccion.trim()}"`);
    if (estrato && Number(estrato) !== usuarioAnterior.estrato) cambios.push(`Estrato: ${usuarioAnterior.estrato} -> ${Number(estrato)}`);

    if (cambios.length === 0) {
      return res.status(200).json({ success: true, message: 'No se detectaron modificaciones en los datos del usuario.' });
    }

    const transaccion = db.transaction(() => {
      db.prepare(`
        UPDATE usuarios
        SET nombres = COALESCE(?, nombres),
            apellidos = COALESCE(?, apellidos),
            correo = COALESCE(?, correo),
            telefono = COALESCE(?, telefono),
            direccion = COALESCE(?, direccion),
            estrato = COALESCE(?, estrato),
            actualizado_en = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        nombres ? nombres.trim() : null,
        apellidos ? apellidos.trim() : null,
        correo ? correo.trim().toLowerCase() : null,
        telefono ? telefono.trim() : null,
        direccion ? direccion.trim() : null,
        estrato ? Number(estrato) : null,
        id
      );

      // REGULAMIENTO DE SEGURIDAD 3: Registrar en bitácora inmutable de auditoría
      db.prepare(`
        INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
        VALUES (?, 'administrador', 'MODIFICACION_USUARIO_AUDITADA', 'usuarios', ?, ?)
      `).run(
        admin_id,
        id,
        `Modificación autorizada. Motivo: "${motivo_modificacion.trim()}". Cambios: [${cambios.join(', ')}]`
      );
    });

    transaccion();

    return res.status(200).json({
      success: true,
      message: 'Datos del cliente actualizados y registrados exitosamente en la bitácora de auditoría.',
      cambios,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Restablecer contraseña de un usuario por parte del Administrador (Recuperación)
 */
const restablecerPasswordUsuario = (req, res) => {
  try {
    const { id } = req.params;
    const { nueva_password, motivo, admin_id = 'adm-001' } = req.body;

    const usuario = db.prepare('SELECT id, nombres, apellidos, correo, numero_documento FROM usuarios WHERE id = ?').get(id);
    if (!usuario) {
      return res.status(404).json({ success: false, error: 'Usuario no encontrado.' });
    }

    if (!nueva_password || nueva_password.trim().length < 6) {
      return res.status(400).json({
        success: false,
        error: 'La nueva contraseña debe tener al menos 6 caracteres por seguridad.',
      });
    }

    const claveTrim = nueva_password.trim();
    const motivoTrim = (motivo || 'Solicitud de recuperación de contraseña por olvido del usuario').trim();
    const hash = bcrypt.hashSync(claveTrim, 10);

    const transaccion = db.transaction(() => {
      // 1. Actualizar contraseña y resetear bloqueos e intentos fallidos
      db.prepare(`
        UPDATE usuarios 
        SET password_hash = ?, 
            intentos_fallidos = 0, 
            bloqueada_hasta = NULL, 
            actualizado_en = CURRENT_TIMESTAMP 
        WHERE id = ?
      `).run(hash, id);

      // 2. Registrar en auditoría
      db.prepare(`
        INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
        VALUES (?, 'administrador', 'RESTABLECIMIENTO_PASSWORD_USUARIO', 'usuarios', ?, ?)
      `).run(
        admin_id,
        id,
        `Contraseña restablecida por administrador. Motivo: "${motivoTrim}". Desbloqueo aplicado.`
      );
    });

    transaccion();

    // 3. Enviar correo de notificación al usuario informando su restablecimiento
    enviarCorreoSegundoPlano(
      usuario.correo,
      'Contraseña Restablecida - INTER-SONIC',
      `Estimado(a) ${usuario.nombres} ${usuario.apellidos}:\n\n` +
      `Te informamos que tu contraseña de acceso al portal de INTER-SONIC ha sido restablecida exitosamente por el equipo administrativo.\n\n` +
      `Tus datos para acceder en "Mi Cuenta" son:\n` +
      `• Usuario / Correo: ${usuario.correo}\n` +
      `• Cédula: ${usuario.numero_documento}\n` +
      `• Nueva Contraseña Temporal: ${claveTrim}\n\n` +
      `Ya puedes iniciar sesión con estas credenciales.\n\n` +
      `Si no solicitaste este cambio, por favor contáctanos de inmediato.`
    );

    return res.status(200).json({
      success: true,
      message: `Contraseña restablecida exitosamente para ${usuario.nombres} ${usuario.apellidos}.`,
      usuario: {
        id: usuario.id,
        correo: usuario.correo,
        nueva_password: claveTrim,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * RF-06: Activar o desactivar cuenta (una cuenta desactivada no puede iniciar sesión)
 */
const cambiarEstadoUsuario = (req, res) => {
  try {
    const { id } = req.params;
    const { activo } = req.body;

    const nuevoEstado = activo ? 1 : 0;
    db.prepare('UPDATE usuarios SET activo = ?, actualizado_en = CURRENT_TIMESTAMP WHERE id = ?').run(nuevoEstado, id);

    return res.status(200).json({
      success: true,
      message: `Cuenta de usuario ${nuevoEstado === 1 ? 'activada' : 'desactivada'} correctamente.`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = {
  listarUsuarios,
  obtenerUsuarioPorId,
  crearUsuario,
  actualizarUsuario,
  restablecerPasswordUsuario,
  cambiarEstadoUsuario,
  cambiarRango,
  listarSolicitudes,
  crearSolicitud,
  actualizarSolicitud,
};
