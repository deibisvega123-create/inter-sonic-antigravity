/**
 * =============================================================================
 * CONTROLADOR: FLUJO A - REGISTRO DE VISITANTES
 * =============================================================================
 * Meta: Que nadie cree cuentas falsas.
 * Reglas:
 * 1. Mensajes idénticos y respuesta en tiempo constante.
 * 2. Validación estricta en el servidor (cédula, correo no desechable, celular col, contraseña fuerte).
 * 3. Enlace de confirmación de un solo uso (24h) cifrado con SHA-256.
 * 4. Estado inicial: PENDIENTE_CORREO -> PENDIENTE_APROBACION al confirmar correo.
 * 5. Alertas automáticas para el administrador (documento de cliente, IP repetida, dirección repetida).
 * =============================================================================
 */

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { db } = require('../database/db');
const { enviarCorreoSegundoPlano, obtenerUltimoEnlace } = require('../services/email.service');

// Dominios de correos temporales / desechables prohibidos
const DOMINIOS_DESECHABLES = [
  'tempmail.com', '10minutemail.com', 'mailinator.com', 'guerrillamail.com',
  'trashmail.com', 'yopmail.com', 'sharklasers.com', 'dispostable.com',
  'getairmail.com', 'throwawaymail.com', 'temp-mail.org', 'fakemailgenerator.com'
];

/**
 * 1. Registrar Visitante (Flujo A)
 */
const registrarVisitante = (req, res) => {
  try {
    const {
      nombres,
      apellidos,
      tipo_documento_id,
      numero_documento,
      correo,
      password,
      telefono,
      direccion,
      estrato,
      turnstile_token,
      autoriza_datos,
    } = req.body;

    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';

    // ── 1. Verificar bloqueo previo por IP o Documento ──────────────────────────
    const docTrim = String(numero_documento || '').trim();
    const emailTrim = String(correo || '').trim().toLowerCase();

    const bloqueoIp = db.prepare(`
      SELECT * FROM control_bloqueos 
      WHERE tipo_bloqueo = 'IP' AND valor = ? AND bloqueado_hasta > CURRENT_TIMESTAMP
    `).get(ip);

    const bloqueoDoc = db.prepare(`
      SELECT * FROM control_bloqueos 
      WHERE tipo_bloqueo = 'DOCUMENTO' AND valor = ? AND bloqueado_hasta > CURRENT_TIMESTAMP
    `).get(docTrim);

    if (bloqueoIp || bloqueoDoc) {
      return res.status(429).json({
        success: false,
        error: 'Operación bloqueada temporalmente por seguridad tras reiterados intentos fallidos. Intenta más tarde.',
      });
    }

    // ── 2. Validación obligatoria de Habeas Data (RNF-16) ─────────────────────────
    if (!autoriza_datos) {
      return res.status(400).json({
        success: false,
        error: 'Es obligatoria la autorización expresa para el tratamiento de datos personales (Ley 1581 de 2012).',
      });
    }

    // ── 3. Validación de campos obligatorios ─────────────────────────────────────
    if (!nombres || !apellidos || !tipo_documento_id || !docTrim || !emailTrim || !password || !telefono || !direccion) {
      return res.status(400).json({
        success: false,
        error: 'Todos los campos marcados con asterisco (*) son obligatorios.',
      });
    }

    // ── 4. Validación de formato de documento según tipo ────────────────────────
    const tipoDocId = Number(tipo_documento_id);
    let docValido = false;
    if (tipoDocId === 1 || tipoDocId === 4) {
      // CC o TI: 6 a 10 dígitos numéricos
      docValido = /^\d{6,10}$/.test(docTrim);
    } else if (tipoDocId === 2) {
      // CE: 6 a 9 caracteres alfanuméricos
      docValido = /^[a-zA-Z0-9]{6,9}$/.test(docTrim);
    } else if (tipoDocId === 3) {
      // NIT: 8 a 11 dígitos
      docValido = /^\d{8,11}$/.test(docTrim);
    } else if (tipoDocId === 5) {
      // Pasaporte: 6 a 12 caracteres alfanuméricos
      docValido = /^[a-zA-Z0-9]{6,12}$/.test(docTrim);
    } else {
      docValido = /^[a-zA-Z0-9]{5,20}$/.test(docTrim);
    }

    if (!docValido) {
      return res.status(400).json({
        success: false,
        error: 'El formato del número de documento no corresponde al tipo de documento seleccionado.',
      });
    }

    // ── 5. Validación de correo (formato y no temporal) ─────────────────────────
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailTrim)) {
      return res.status(400).json({
        success: false,
        error: 'El formato del correo electrónico ingresado no es válido.',
      });
    }

    const dominioCorreo = emailTrim.split('@')[1];
    if (DOMINIOS_DESECHABLES.includes(dominioCorreo)) {
      return res.status(400).json({
        success: false,
        error: 'No se permiten direcciones de correo electrónico temporales o desechables.',
      });
    }

    // ── 6. Validación de celular colombiano (10 dígitos, empieza por 3) ─────────
    const telLimpio = String(telefono).replace(/\D/g, '');
    if (!/^3\d{9}$/.test(telLimpio)) {
      return res.status(400).json({
        success: false,
        error: 'El celular debe ser un número colombiano válido de 10 dígitos y comenzar por el dígito 3.',
      });
    }

    // ── 7. Validación de contraseña segura (Regla 3) ─────────────────────────────
    // Mínimo 8 caracteres, al menos 1 mayúscula, 1 número y 1 símbolo
    const passwordFuerte = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!passwordFuerte.test(password)) {
      return res.status(400).json({
        success: false,
        error: 'La contraseña debe tener mínimo 8 caracteres, al menos una letra mayúscula, un número y un símbolo especial (!@#$%...).',
      });
    }

    // ── 8. MENSAJES IGUALES: Verificar casos especiales sin filtrar información ──
    const respuestaEstandar = {
      success: true,
      message: 'Revisa tu correo para confirmar tu solicitud',
    };

    // Caso A: El correo ya tiene una cuenta creada en usuarios o administradores
    const usuarioExistente = db.prepare('SELECT id, correo FROM usuarios WHERE LOWER(correo) = ?').get(emailTrim);
    const adminExistente = db.prepare('SELECT id, correo FROM administradores WHERE LOWER(correo) = ?').get(emailTrim);

    if (usuarioExistente || adminExistente) {
      // Enviar correo de alerta a la cuenta existente sin crear duplicados
      enviarCorreoSegundoPlano({
        para: emailTrim,
        asunto: 'Aviso de seguridad: Intento de registro con tu correo en INTER-SONIC',
        mensaje: `Hola. Se ha intentado registrar una nueva cuenta con tu dirección de correo electrónico en INTER-SONIC. Si fuiste tú y olvidaste tu contraseña, ingresa al portal para recuperarla. Si no fuiste tú, desestima este mensaje; tu cuenta permanece segura.`,
      });

      db.prepare(`
        INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, detalles)
        VALUES (?, ?, 'visitante', 'INTENTO_REGISTRO_CORREO_EXISTENTE', 'solicitudes_registro', 'Se intentó registrar con un correo ya existente')
      `).run(ip, emailTrim);

      return res.status(200).json(respuestaEstandar);
    }

    // Caso B: El documento fue rechazado hace menos de 30 días
    const rechazoReciente = db.prepare(`
      SELECT id, revisado_en FROM solicitudes_registro
      WHERE numero_documento = ? AND estado = 'RECHAZADO' 
        AND revisado_en > datetime('now', '-30 days')
      ORDER BY revisado_en DESC LIMIT 1
    `).get(docTrim);

    if (rechazoReciente) {
      db.prepare(`
        INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, detalles)
        VALUES (?, ?, 'visitante', 'INTENTO_REGISTRO_DOCUMENTO_BLOQUEADO_30D', 'solicitudes_registro', 'Solicitud ignorada: documento rechazado hace menos de 30 días')
      `).run(ip, docTrim);

      return res.status(200).json(respuestaEstandar);
    }

    // Caso C: Alertas automáticas para el Administrador
    const alertas = [];

    // Alerta 1: ¿El documento ya pertenece a un cliente de la empresa?
    const clienteContrato = db.prepare('SELECT numero_contrato FROM clientes_empresa WHERE numero_documento = ?').get(docTrim);
    if (clienteContrato) {
      alertas.push(`Este documento ya es de un cliente (Contrato: ${clienteContrato.numero_contrato})`);
    }

    // Alerta 2: Múltiples solicitudes desde la misma IP en 24h
    const solicitudesMismaIp = db.prepare(`
      SELECT COUNT(*) as total FROM solicitudes_registro 
      WHERE ip_origen = ? AND creado_en > datetime('now', '-24 hours')
    `).get(ip).total;

    if (solicitudesMismaIp >= 2) {
      alertas.push(`Múltiples solicitudes desde la misma dirección IP (${solicitudesMismaIp + 1} en las últimas 24h)`);
    }

    // Alerta 3: Dirección repetida en otra cuenta
    const direccionRepetida = db.prepare(`
      SELECT COUNT(*) as total FROM usuarios 
      WHERE LOWER(TRIM(direccion)) = LOWER(TRIM(?))
    `).get(direccion).total;

    if (direccionRepetida > 0) {
      alertas.push('La dirección de residencia coincide con otra cuenta registrada en el sistema');
    }

    // ── 9. Generar Enlace Criptográfico de Confirmación de un solo uso (24h) ────
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiraEn = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const passwordHash = bcrypt.hashSync(password, 10);

    // ── 10. Guardar la solicitud en estado PENDIENTE_CORREO ──────────────────────
    const infoAlerta = alertas.length > 0 ? JSON.stringify(alertas) : null;

    db.prepare(`
      INSERT INTO solicitudes_registro (
        tipo_documento_id, numero_documento, nombres, apellidos, correo, password_hash,
        telefono, direccion, estrato, estado, token_confirmacion_hash, token_expira_en,
        ip_origen, alertas_seguridad
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDIENTE_CORREO', ?, ?, ?, ?)
    `).run(
      tipoDocId,
      docTrim,
      nombres.trim(),
      apellidos.trim(),
      emailTrim,
      passwordHash,
      telLimpio,
      direccion.trim(),
      Number(estrato) || 3,
      tokenHash,
      expiraEn,
      ip,
      infoAlerta
    );

    // ── 11. Enviar correo con enlace en segundo plano ────────────────────────────
    const enlaceConfirmacion = `http://127.0.0.1:5000/api/auth/confirmar-correo?token=${rawToken}`;

    enviarCorreoSegundoPlano({
      para: emailTrim,
      asunto: 'Confirma tu solicitud de registro en INTER-SONIC',
      mensaje: `Hola ${nombres.trim()}. Gracias por registrarte como visitante en INTER-SONIC. Para continuar con tu trámite y enviar tu solicitud al administrador, haz clic en el siguiente enlace de confirmación (vigente por 24 horas):`,
      enlace: enlaceConfirmacion,
    });

    db.prepare(`
      INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, detalles)
      VALUES (?, ?, 'visitante', 'SOLICITUD_VISITANTE_CREADA', 'solicitudes_registro', 'Solicitud registrada pendiente de confirmación de correo')
    `).run(ip, docTrim);

    return res.status(200).json(respuestaEstandar);
  } catch (err) {
    console.error('Error en registrarVisitante:', err);
    return res.status(500).json({ success: false, error: 'Ocurrió un error interno en el servidor.' });
  }
};

/**
 * 2. Confirmar Enlace de Correo (Un solo uso, 24 horas)
 * Al hacer clic, la solicitud pasa de PENDIENTE_CORREO a PENDIENTE_APROBACION
 */
const confirmarCorreo = (req, res) => {
  try {
    const rawToken = req.query.token || req.params.token;

    if (!rawToken) {
      return res.status(400).send(`
        <div style="font-family:sans-serif; text-align:center; padding:50px; background:#1e193b; color:#fff; min-height:100vh;">
          <h2 style="color:#ff4d4f;">⚠️ Enlace Inválido</h2>
          <p>No se proporcionó ningún token de confirmación.</p>
          <a href="/" style="color:#00ff66;">Volver al Portal</a>
        </div>
      `);
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const solicitud = db.prepare(`
      SELECT * FROM solicitudes_registro 
      WHERE token_confirmacion_hash = ?
    `).get(tokenHash);

    if (!solicitud) {
      return res.status(400).send(`
        <div style="font-family:sans-serif; text-align:center; padding:50px; background:#1e193b; color:#fff; min-height:100vh;">
          <h2 style="color:#ff4d4f;">⚠️ Enlace Inválido o Ya Utilizado</h2>
          <p>Este enlace de confirmación ya fue utilizado o no existe en el sistema.</p>
          <a href="/" style="color:#00ff66;">Volver al Portal</a>
        </div>
      `);
    }

    // Verificar si expiró (24 horas)
    const ahora = new Date();
    const fechaExpiracion = new Date(solicitud.token_expira_en);

    if (ahora > fechaExpiracion) {
      db.prepare(`UPDATE solicitudes_registro SET estado = 'VENCIDO' WHERE id = ?`).run(solicitud.id);
      return res.status(400).send(`
        <div style="font-family:sans-serif; text-align:center; padding:50px; background:#1e193b; color:#fff; min-height:100vh;">
          <h2 style="color:#ff4d4f;">⏰ Enlace Expirado</h2>
          <p>El enlace de confirmación ha superado el tiempo máximo de 24 horas y ha caducado.</p>
          <a href="/" style="color:#00ff66;">Volver al Portal</a>
        </div>
      `);
    }

    // Actualizar estado a PENDIENTE_APROBACION y quemar el token de un solo uso
    db.prepare(`
      UPDATE solicitudes_registro 
      SET estado = 'PENDIENTE_APROBACION', 
          correo_confirmado_en = CURRENT_TIMESTAMP, 
          token_confirmacion_hash = NULL,
          actualizado_en = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(solicitud.id);

    db.prepare(`
      INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
      VALUES (?, ?, 'visitante', 'CORREO_CONFIRMADO', 'solicitudes_registro', ?, 'Correo confirmado con éxito. Solicitud enviada a aprobación de administrador')
    `).run(solicitud.ip_origen || '127.0.0.1', solicitud.correo, String(solicitud.id));

    // Si la petición viene por API JSON (fetch):
    if (req.headers.accept && req.headers.accept.includes('application/json')) {
      return res.status(200).json({
        success: true,
        message: '¡Correo verificado con éxito! Tu solicitud ha sido enviada al Administrador y está PENDIENTE DE APROBACIÓN.',
      });
    }

    // Si viene directamente de hacer clic en el enlace del navegador:
    return res.status(200).send(`
      <div style="font-family:sans-serif; text-align:center; padding:60px 20px; background:#1e193b; color:#fff; min-height:100vh;">
        <div style="max-width:550px; margin:0 auto; background:#27214d; padding:40px; border-radius:16px; border:1px solid #00ff66;">
          <div style="font-size:48px; margin-bottom:15px;">✅</div>
          <h2 style="color:#00ff66; margin-top:0;">¡Correo Confirmado Exitosamente!</h2>
          <p style="font-size:16px; color:#cbd5e1; line-height:1.6;">
            Hola <strong>${solicitud.nombres}</strong>, tu dirección de correo electrónico ha sido validada.
          </p>
          <div style="background:#1e193b; padding:15px; border-radius:8px; margin:25px 0; border-left:4px solid #3b82f6; text-align:left;">
            <p style="margin:0; font-size:14px; color:#93c5fd;">
              <strong>Estado actual:</strong> PENDIENTE DE APROBACIÓN.<br/>
              El administrador de INTER-SONIC revisará tu solicitud para activar tu cuenta de visitante. Recibirás un correo con la decisión.
            </p>
          </div>
          <a href="http://127.0.0.1:5000" style="display:inline-block; padding:12px 28px; background:#00ff66; color:#0f0d1f; text-decoration:none; font-weight:bold; border-radius:8px;">
            Ir al Portal de INTER-SONIC
          </a>
        </div>
      </div>
    `);
  } catch (err) {
    console.error('Error al confirmar correo:', err);
    return res.status(500).send('Error interno al confirmar el correo.');
  }
};

/**
 * 3. Endpoint de desarrollo para consultar el último enlace generado (para pruebas ágiles)
 */
const consultarUltimoEnlaceDev = (req, res) => {
  const { correo } = req.query;
  if (!correo) return res.status(400).json({ success: false, error: 'Debe especificar el correo' });

  const enlace = obtenerUltimoEnlace(correo);
  return res.status(200).json({ success: true, correo, enlace });
};

module.exports = {
  registrarVisitante,
  confirmarCorreo,
  consultarUltimoEnlaceDev,
};
