/**
 * =============================================================================
 * CONTROLADOR: FLUJO B - RECLAMACIÓN DE CUENTA DE CLIENTE EXISTENTE
 * =============================================================================
 * Meta: Que SOLO el titular real pueda crear la cuenta.
 * No escribe correo ni teléfono, se usa el ya registrado en la empresa.
 * Lo que protege el flujo es el código de 6 dígitos enviado a su correo guardado.
 * =============================================================================
 */

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { db } = require('../database/db');
const { enviarCorreoSegundoPlano, obtenerUltimoCodigo } = require('../services/email.service');

// Función auxiliar para enmascarar correo (ej. j***@gmail.com o l***z@gmail.com)
function enmascararCorreo(email) {
  if (!email || !email.includes('@')) return '***@correo.com';
  const [nombre, dominio] = email.split('@');
  if (nombre.length <= 2) {
    return `${nombre[0]}***@${dominio}`;
  }
  return `${nombre[0]}***${nombre[nombre.length - 1]}@${dominio}`;
}

/**
 * PANTALLAS 1 Y 2: Buscar cliente por documento y contrato
 * Mensaje idéntico si falla: "No pudimos verificar tus datos. Revísalos o regístrate como visitante."
 */
const iniciarFlujoB = (req, res) => {
  try {
    const { tipo_documento_id, numero_documento, numero_contrato, turnstile_token } = req.body;
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';

    const docTrim = String(numero_documento || '').trim();
    const contratoTrim = String(numero_contrato || '').trim();
    const tipoDocId = Number(tipo_documento_id) || 1;

    // ── 1. Verificar si IP o Documento están bloqueados (Regla 5) ───────────────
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
        error: 'Operación bloqueada temporalmente por 24 horas tras 3 intentos fallidos.',
      });
    }

    const mensajeErrorGenerico = 'No pudimos verificar tus datos. Revísalos o regístrate como visitante.';

    // ── 2. Buscar en la tabla de clientes de la empresa ─────────────────────────
    const cliente = db.prepare(`
      SELECT * FROM clientes_empresa 
      WHERE tipo_documento_id = ? AND numero_documento = ? AND LOWER(numero_contrato) = LOWER(?)
    `).get(tipoDocId, docTrim, contratoTrim);

    // Casos de Fallo:
    // A) No coincide documento y contrato
    // B) El cliente ya tiene cuenta web creada (cuenta_web_creada = 1 o usuario_id no null)
    // C) Coincide pero no tiene correo guardado en la empresa
    let fallo = false;
    let motivoInterno = '';

    if (!cliente) {
      fallo = true;
      motivoInterno = 'Datos de documento o contrato no coinciden con ningún registro de cliente';
    } else if (cliente.cuenta_web_creada === 1 || cliente.usuario_id) {
      fallo = true;
      motivoInterno = 'El cliente ya tiene una cuenta web habilitada';
    } else if (!cliente.correo || !cliente.correo.trim()) {
      fallo = true;
      motivoInterno = 'Cliente encontrado pero no tiene correo electrónico registrado en la empresa';
      // Aviso interno para soporte
      db.prepare(`
        INSERT INTO incidencias (usuario_id, tipo, motivo, detalle, estado)
        VALUES (NULL, 'SOPORTE_CLIENTE', 'CLIENTE_SIN_CORREO_FLUJO_B', ?, 'abierta')
      `).run(`El cliente con contrato ${contratoTrim} (Doc: ${docTrim}) intentó habilitar cuenta web pero no posee correo registrado.`);
    }

    if (fallo) {
      // Registrar intento fallido para conteo de 3 errores y bloqueo 24 horas
      const ahora = new Date();
      const bloqueaHasta = new Date(ahora.getTime() + 24 * 60 * 60 * 1000).toISOString();

      // Control por documento
      const regDoc = db.prepare('SELECT * FROM control_bloqueos WHERE tipo_bloqueo = ? AND valor = ?').get('DOCUMENTO', docTrim);
      const fallosDoc = (regDoc?.intentos_fallidos || 0) + 1;
      if (fallosDoc >= 3) {
        db.prepare(`
          INSERT INTO control_bloqueos (tipo_bloqueo, valor, intentos_fallidos, bloqueado_hasta, motivo)
          VALUES ('DOCUMENTO', ?, ?, ?, 'Bloqueo 24 horas tras 3 intentos fallidos en Flujo B')
          ON CONFLICT(tipo_bloqueo, valor) DO UPDATE SET intentos_fallidos = ?, bloqueado_hasta = ?, motivo = 'Bloqueo 24 horas tras 3 intentos fallidos en Flujo B'
        `).run(docTrim, fallosDoc, bloqueaHasta, fallosDoc, bloqueaHasta);
      } else {
        db.prepare(`
          INSERT INTO control_bloqueos (tipo_bloqueo, valor, intentos_fallidos, bloqueado_hasta, motivo)
          VALUES ('DOCUMENTO', ?, ?, NULL, 'Intento fallido en Flujo B')
          ON CONFLICT(tipo_bloqueo, valor) DO UPDATE SET intentos_fallidos = ?
        `).run(docTrim, fallosDoc, fallosDoc);
      }

      // Control por IP
      const regIp = db.prepare('SELECT * FROM control_bloqueos WHERE tipo_bloqueo = ? AND valor = ?').get('IP', ip);
      const fallosIp = (regIp?.intentos_fallidos || 0) + 1;
      if (fallosIp >= 3) {
        db.prepare(`
          INSERT INTO control_bloqueos (tipo_bloqueo, valor, intentos_fallidos, bloqueado_hasta, motivo)
          VALUES ('IP', ?, ?, ?, 'Bloqueo 24 horas tras 3 intentos fallidos en Flujo B')
          ON CONFLICT(tipo_bloqueo, valor) DO UPDATE SET intentos_fallidos = ?, bloqueado_hasta = ?, motivo = 'Bloqueo 24 horas tras 3 intentos fallidos en Flujo B'
        `).run(ip, fallosIp, bloqueaHasta, fallosIp, bloqueaHasta);
      } else {
        db.prepare(`
          INSERT INTO control_bloqueos (tipo_bloqueo, valor, intentos_fallidos, bloqueado_hasta, motivo)
          VALUES ('IP', ?, ?, NULL, 'Intento fallido en Flujo B')
          ON CONFLICT(tipo_bloqueo, valor) DO UPDATE SET intentos_fallidos = ?
        `).run(ip, fallosIp, fallosIp);
      }

      // Auditoría
      db.prepare(`
        INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, detalles)
        VALUES (?, ?, 'usuario', 'FLUJO_B_FALLIDO', 'clientes_empresa', ?)
      `).run(ip, docTrim, `Fallo en Flujo B: ${motivoInterno}`);

      return res.status(400).json({
        success: false,
        error: mensajeErrorGenerico,
      });
    }

    // ── 3. Todo coincide y hay correo guardado: pasar a PANTALLA 3 ──────────────
    // Limpiar fallos previos si tuvo
    db.prepare("DELETE FROM control_bloqueos WHERE valor IN (?, ?)").run(docTrim, ip);

    // Generar código de 6 dígitos numéricos
    const codigo6 = String(Math.floor(100000 + Math.random() * 900000));
    const codigoHash = bcrypt.hashSync(codigo6, 10);
    const expiraEn = new Date(Date.now() + 5 * 60 * 1000).toISOString(); // 5 minutos
    const claimToken = crypto.randomBytes(32).toString('hex');

    const metadatos = JSON.stringify({
      cliente_id: cliente.id,
      numero_documento: cliente.numero_documento,
      correo: cliente.correo,
      paso: 3,
      claim_token: claimToken,
      ultimo_envio: Date.now(),
    });

    db.prepare(`
      INSERT INTO tokens_seguridad (tipo, identificador, token_hash, expira_en, ip_origen, metadatos)
      VALUES ('FLUJO_B_CODIGO', ?, ?, ?, ?, ?)
    `).run(docTrim, codigoHash, expiraEn, ip, metadatos);

    // Enviar código al correo registrado en la empresa
    enviarCorreoSegundoPlano({
      para: cliente.correo,
      asunto: 'Código de Verificación para Activar tu Cuenta Web - INTER-SONIC',
      mensaje: `Hola ${cliente.nombres}. Hemos recibido una solicitud para habilitar tu cuenta web de cliente INTER-SONIC.\n\nTu código de verificación de 6 dígitos es:\n\n${codigo6}\n\nEste código vence en 5 minutos. Si no fuiste tú, contáctanos de inmediato.`,
      codigo: codigo6,
    });

    const correoOculto = enmascararCorreo(cliente.correo);

    db.prepare(`
      INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, detalles)
      VALUES (?, ?, 'usuario', 'FLUJO_B_CODIGO_ENVIADO', 'clientes_empresa', ?)
    `).run(ip, docTrim, `Código de 6 dígitos enviado al correo guardado ${cliente.correo}`);

    return res.status(200).json({
      success: true,
      paso: 3,
      claim_token: claimToken,
      correo_enmascarado: correoOculto,
      message: `Enviamos un código a ${correoOculto}`,
    });
  } catch (err) {
    console.error('Error en iniciarFlujoB:', err);
    return res.status(500).json({ success: false, error: 'Error interno en el servidor.' });
  }
};

/**
 * PANTALLA 3: Reenviar código (respetando tiempo de espera de 1 minuto)
 */
const reenviarCodigoFlujoB = (req, res) => {
  try {
    const { claim_token } = req.body;
    if (!claim_token) return res.status(400).json({ success: false, error: 'Token no suministrado.' });

    const tokenRow = db.prepare(`
      SELECT * FROM tokens_seguridad 
      WHERE tipo = 'FLUJO_B_CODIGO' AND metadatos LIKE ? AND usado = 0
      ORDER BY id DESC LIMIT 1
    `).get(`%"claim_token":"${claim_token}"%`);

    if (!tokenRow) {
      return res.status(400).json({ success: false, error: 'Sesión de reclamación inválida o expirada.' });
    }

    const meta = JSON.parse(tokenRow.metadatos);
    const ahoraMs = Date.now();
    const tiempoDesdeUltimo = ahoraMs - (meta.ultimo_envio || 0);

    // Espera obligatoria de 1 minuto (60,000 ms)
    if (tiempoDesdeUltimo < 60000) {
      const segundosRestantes = Math.ceil((60000 - tiempoDesdeUltimo) / 1000);
      return res.status(429).json({
        success: false,
        error: `Debes esperar ${segundosRestantes} segundo(s) antes de solicitar otro código.`,
      });
    }

    const nuevoCodigo = String(Math.floor(100000 + Math.random() * 900000));
    const nuevoCodigoHash = bcrypt.hashSync(nuevoCodigo, 10);
    const nuevaExpira = new Date(ahoraMs + 5 * 60 * 1000).toISOString();

    meta.ultimo_envio = ahoraMs;

    db.prepare(`
      UPDATE tokens_seguridad 
      SET token_hash = ?, expira_en = ?, metadatos = ?, intentos_fallidos = 0
      WHERE id = ?
    `).run(nuevoCodigoHash, nuevaExpira, JSON.stringify(meta), tokenRow.id);

    enviarCorreoSegundoPlano({
      para: meta.correo,
      asunto: 'Nuevo Código de Verificación - INTER-SONIC',
      mensaje: `Hola. Tu nuevo código de verificación de 6 dígitos es:\n\n${nuevoCodigo}\n\nVence en 5 minutos.`,
      codigo: nuevoCodigo,
    });

    return res.status(200).json({
      success: true,
      message: 'Nuevo código enviado con éxito a tu correo registrado.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * PANTALLA 3: Validar código de 6 dígitos
 * El servidor recuerda el paso: solo tras validar el código se desbloquea el paso 4
 */
const validarCodigoFlujoB = (req, res) => {
  try {
    const { claim_token, codigo } = req.body;
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';

    if (!claim_token || !codigo) {
      return res.status(400).json({ success: false, error: 'Código de verificación requerido.' });
    }

    const tokenRow = db.prepare(`
      SELECT * FROM tokens_seguridad 
      WHERE tipo = 'FLUJO_B_CODIGO' AND metadatos LIKE ? AND usado = 0
      ORDER BY id DESC LIMIT 1
    `).get(`%"claim_token":"${claim_token}"%`);

    if (!tokenRow) {
      return res.status(400).json({ success: false, error: 'Sesión de reclamación no encontrada o expirada.' });
    }

    const ahora = new Date();
    if (new Date(tokenRow.expira_en) < ahora) {
      return res.status(400).json({
        success: false,
        error: 'El código de 6 dígitos ha expirado (vigencia 5 minutos). Solicita uno nuevo.',
      });
    }

    const meta = JSON.parse(tokenRow.metadatos);
    const docTrim = meta.numero_documento;

    // Validar código con Bcrypt
    const valido = bcrypt.compareSync(String(codigo).trim(), tokenRow.token_hash);

    if (!valido) {
      const nuevosFallos = tokenRow.intentos_fallidos + 1;

      if (nuevosFallos >= 3) {
        // Quemar token y bloquear por 24 horas
        db.prepare('UPDATE tokens_seguridad SET usado = 1 WHERE id = ?').run(tokenRow.id);

        const bloqueaHasta = new Date(ahora.getTime() + 24 * 60 * 60 * 1000).toISOString();
        db.prepare(`
          INSERT INTO control_bloqueos (tipo_bloqueo, valor, intentos_fallidos, bloqueado_hasta, motivo)
          VALUES ('DOCUMENTO', ?, 3, ?, 'Bloqueo 24h por 3 códigos erróneos en Flujo B')
          ON CONFLICT(tipo_bloqueo, valor) DO UPDATE SET intentos_fallidos = 3, bloqueado_hasta = ?, motivo = 'Bloqueo 24h por 3 códigos erróneos en Flujo B'
        `).run(docTrim, bloqueaHasta, bloqueaHasta);

        db.prepare(`
          INSERT INTO control_bloqueos (tipo_bloqueo, valor, intentos_fallidos, bloqueado_hasta, motivo)
          VALUES ('IP', ?, 3, ?, 'Bloqueo 24h por 3 códigos erróneos en Flujo B')
          ON CONFLICT(tipo_bloqueo, valor) DO UPDATE SET intentos_fallidos = 3, bloqueado_hasta = ?, motivo = 'Bloqueo 24h por 3 códigos erróneos en Flujo B'
        `).run(ip, bloqueaHasta, bloqueaHasta);

        db.prepare(`
          INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, detalles)
          VALUES (?, ?, 'usuario', 'BLOQUEO_24H_CODIGOS_FALLIDOS', 'tokens_seguridad', '3 intentos fallidos de código 2FA en Flujo B')
        `).run(ip, docTrim);

        return res.status(429).json({
          success: false,
          error: 'Has fallado 3 veces. El proceso ha sido bloqueado por 24 horas para este documento e IP.',
        });
      } else {
        db.prepare('UPDATE tokens_seguridad SET intentos_fallidos = ? WHERE id = ?').run(nuevosFallos, tokenRow.id);
        const restantes = 3 - nuevosFallos;
        return res.status(400).json({
          success: false,
          error: `Código incorrecto. Te queda(n) ${restantes} intento(s) antes del bloqueo.`,
        });
      }
    }

    // Código Correcto: Desbloquear Paso 4 en el servidor
    meta.paso = 4;
    meta.codigo_validado = true;

    db.prepare(`
      UPDATE tokens_seguridad 
      SET usado = 1, metadatos = ? 
      WHERE id = ?
    `).run(JSON.stringify(meta), tokenRow.id);

    db.prepare(`
      INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, detalles)
      VALUES (?, ?, 'usuario', 'CODIGO_FLUJO_B_VALIDADO', 'tokens_seguridad', 'Código de 6 dígitos validado con éxito')
    `).run(ip, docTrim);

    return res.status(200).json({
      success: true,
      paso: 4,
      message: 'Código validado correctamente. Ahora puedes definir tu contraseña.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * PANTALLA 4 Y 5: Crear contraseña, aceptar términos y activar la cuenta (Paso 5)
 */
const completarCuentaFlujoB = (req, res) => {
  try {
    const { claim_token, password, acepta_terminos, acepta_politica } = req.body;
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';

    // ── 1. Verificar autorización y paso en el servidor (No saltar pasos) ──────
    const tokenRow = db.prepare(`
      SELECT * FROM tokens_seguridad 
      WHERE tipo = 'FLUJO_B_CODIGO' AND metadatos LIKE ?
      ORDER BY id DESC LIMIT 1
    `).get(`%"claim_token":"${claim_token}"%`);

    if (!tokenRow) {
      return res.status(403).json({ success: false, error: 'Sesión no autorizada o expirada.' });
    }

    const meta = JSON.parse(tokenRow.metadatos);
    if (meta.paso !== 4 || !meta.codigo_validado) {
      return res.status(403).json({
        success: false,
        error: 'No has validado el código de verificación previo. No se permite saltar pasos.',
      });
    }

    // ── 2. Validar aceptación legal de términos y Habeas Data (Ley 1581) ────────
    if (!acepta_terminos || !acepta_politica) {
      return res.status(400).json({
        success: false,
        error: 'Debes aceptar los términos y condiciones y la política de tratamiento de datos personales (Ley 1581 de 2012).',
      });
    }

    // ── 3. Validar fortaleza de la contraseña ───────────────────────────────────
    const passRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!passRegex.test(password)) {
      return res.status(400).json({
        success: false,
        error: 'La contraseña debe tener mínimo 8 caracteres, al menos una mayúscula, un número y un símbolo especial.',
      });
    }

    // ── 4. Obtener registro de cliente de la empresa ─────────────────────────────
    const cliente = db.prepare('SELECT * FROM clientes_empresa WHERE id = ?').get(meta.cliente_id);
    if (!cliente) {
      return res.status(404).json({ success: false, error: 'Registro de cliente no encontrado.' });
    }

    if (cliente.cuenta_web_creada === 1 && cliente.usuario_id) {
      return res.status(400).json({ success: false, error: 'Este cliente ya tiene una cuenta web vinculada.' });
    }

    // ── 5. Generar consecutivo de ID (U-1, U-2... U-100) ────────────────────────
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
    const passHash = bcrypt.hashSync(password, 10);

    const transaccion = db.transaction(() => {
      // A. Crear usuario con rol 'usuario', rango 'cliente' y estado 'ACTIVO'
      db.prepare(`
        INSERT INTO usuarios (
          id, tipo_documento_id, numero_documento, nombres, apellidos, correo,
          password_hash, telefono, direccion, estrato, rango, rol, estado, activo,
          cliente_empresa_id, terminos_aceptados, politica_aceptada, ip_registro
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'cliente', 'usuario', 'ACTIVO', 1, ?, 1, 1, ?)
      `).run(
        nuevoId,
        cliente.tipo_documento_id,
        cliente.numero_documento,
        cliente.nombres,
        cliente.apellidos,
        cliente.correo,
        passHash,
        cliente.telefono || '',
        cliente.direccion || '',
        cliente.estrato || 3,
        cliente.id,
        ip
      );

      // B. Vincular registro de clientes_empresa
      db.prepare(`
        UPDATE clientes_empresa 
        SET cuenta_web_creada = 1, usuario_id = ? 
        WHERE id = ?
      `).run(nuevoId, cliente.id);

      // C. Registrar consentimiento Habeas Data
      db.prepare(`
        INSERT INTO autorizacion_datos (usuario_id, version_politica) VALUES (?, '1.0')
      `).run(nuevoId);

      // D. Quemar sesión de reclamación
      meta.paso = 5;
      meta.cuenta_creada = true;
      meta.usuario_id = nuevoId;
      db.prepare('UPDATE tokens_seguridad SET metadatos = ? WHERE id = ?').run(JSON.stringify(meta), tokenRow.id);

      // E. Auditoría
      db.prepare(`
        INSERT INTO registros_auditoria (ip, usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
        VALUES (?, ?, 'usuario', 'CUENTA_CLIENTE_HABILITADA_FLUJO_B', 'usuarios', ?, ?)
      `).run(
        ip,
        nuevoId,
        nuevoId,
        `El cliente ${cliente.nombres} ${cliente.apellidos} habilitó su cuenta web mediante contrato ${cliente.numero_contrato}`
      );
    });

    transaccion();

    // ── 6. Enviar correo de notificación de cuenta creada en segundo plano ──────
    enviarCorreoSegundoPlano({
      para: cliente.correo,
      asunto: 'Se ha creado tu cuenta web en INTER-SONIC',
      mensaje: `Hola ${cliente.nombres}. Se ha creado y activado exitosamente tu cuenta web en el portal de INTER-SONIC.\n\nYa puedes acceder a "Mi Cuenta" para consultar tus facturas electrónicas, revisar tu servicio y realizar pagos en línea.\n\nSi no fuiste tú quien realizó esta acción, por favor contáctanos de inmediato para asegurar tu cuenta.`,
    });

    return res.status(200).json({
      success: true,
      paso: 5,
      usuario_id: nuevoId,
      message: '¡Tu cuenta ha sido creada y activada con éxito! Ya puedes iniciar sesión con tu correo.',
    });
  } catch (err) {
    console.error('Error en completarCuentaFlujoB:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Dev helper para obtener el último código de Flujo B generado en pruebas
 */
const consultarCodigoFlujoBDev = (req, res) => {
  const { doc } = req.query;
  if (!doc) return res.status(400).json({ success: false, error: 'Documento requerido' });
  const row = db.prepare(`
    SELECT * FROM tokens_seguridad 
    WHERE tipo = 'FLUJO_B_CODIGO' AND identificador = ? AND usado = 0
    ORDER BY id DESC LIMIT 1
  `).get(doc);
  if (!row) return res.status(404).json({ success: false, error: 'No hay código pendiente' });
  const meta = JSON.parse(row.metadatos);
  const ultimoCod = obtenerUltimoCodigo(meta.correo);
  return res.status(200).json({ success: true, correo: meta.correo, codigo: ultimoCod });
};

module.exports = {
  iniciarFlujoB,
  reenviarCodigoFlujoB,
  validarCodigoFlujoB,
  completarCuentaFlujoB,
  consultarCodigoFlujoBDev,
};
