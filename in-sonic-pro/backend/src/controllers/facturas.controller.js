/**
 * =============================================================================
 * CONTROLADOR: FACTURACIÓN Y PAGOS (INTER-SONIC ISP)
 * =============================================================================
 * Implementa los requerimientos del ciclo contable y fiscal:
 * - RF-08: Generar reportes de facturas por estado (pendiente, pagada, vencida, anulada)
 * - RF-10: Generar factura para usuario activo calculando subtotal, IVA y total
 * - RF-11: Numerar facturas con consecutivo único atómico (sin omitir ni repetir)
 * - RF-12: Descargar/Visualizar factura con detalle de ítems, IVA y totales
 * - RF-13: Actualizar estado de factura (Pendiente -> Pagada)
 * - RF-14: Anular facturas pendientes indicando motivo
 * - RF-15: Proteger facturas generadas (inmutables, no editar ni eliminar)
 * - RF-16: Registrar pagos (1 pago exacto por factura)
 * - RF-17: Consultar historial de facturas
 * - RNF-14: Precisión exacta de dos decimales
 * =============================================================================
 */

const { db, crearFacturaTransaccional, anularFactura, registrarPago } = require('../database/db');
const { enviarCorreoSegundoPlano } = require('../services/email.service');
const PDFDocument = require('pdfkit');

/**
 * RF-08 y RF-17: Listar facturas con filtros avanzados
 */
const listarFacturas = (req, res) => {
  try {
    const { estado, usuario_id, fecha_inicio, fecha_fin, busqueda } = req.query;

    let sql = `
      SELECT f.id, f.prefijo, f.numero, f.numero_completo, f.usuario_id,
             u.nombres || ' ' || u.apellidos AS cliente_nombre,
             u.numero_documento AS cliente_documento,
             u.direccion AS cliente_direccion,
             f.fecha_emision, f.fecha_vencimiento,
             f.periodo_inicio, f.periodo_fin, f.fecha_corte, f.fecha_aviso_suspension,
             f.valor_instalacion, f.observaciones,
             f.subtotal, f.descuento_valor, f.iva_total, f.total,
             f.fecha_pago, f.motivo_anulacion,
             CASE
               WHEN f.estado = 'pendiente_por_pagar' AND date(f.fecha_vencimiento) < date('now') THEN 'vencida'
               ELSE f.estado
             END AS estado_calculado,
             f.estado AS estado_original
      FROM factura f
      JOIN usuarios u ON u.id = f.usuario_id
      WHERE 1=1
    `;
    const params = [];

    if (usuario_id) {
      sql += ` AND f.usuario_id = ?`;
      params.push(usuario_id);
    }

    if (busqueda && busqueda.trim()) {
      sql += ` AND (f.numero_completo LIKE ? OR u.nombres LIKE ? OR u.apellidos LIKE ? OR u.numero_documento LIKE ?)`;
      const term = `%${busqueda.trim()}%`;
      params.push(term, term, term, term);
    }

    if (estado && estado !== 'todos') {
      if (estado === 'vencida') {
        sql += ` AND f.estado = 'pendiente_por_pagar' AND date(f.fecha_vencimiento) < date('now')`;
      } else {
        sql += ` AND f.estado = ?`;
        params.push(estado);
      }
    }

    if (fecha_inicio) {
      sql += ` AND date(f.fecha_emision) >= date(?)`;
      params.push(fecha_inicio);
    }

    if (fecha_fin) {
      sql += ` AND date(f.fecha_emision) <= date(?)`;
      params.push(fecha_fin);
    }

    sql += ` ORDER BY f.id DESC`;

    const facturas = db.prepare(sql).all(...params);

    return res.status(200).json({
      success: true,
      total: facturas.length,
      data: facturas,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * RF-12: Obtener detalle completo de una factura
 */
const obtenerFacturaPorId = (req, res) => {
  try {
    const { id } = req.params;

    const factura = db.prepare(`
      SELECT f.*,
             u.nombres || ' ' || u.apellidos AS cliente_nombre,
             u.numero_documento AS cliente_documento,
             u.correo AS cliente_correo,
             u.telefono AS cliente_telefono,
             u.direccion AS cliente_direccion,
             a.nombres || ' ' || a.apellidos AS admin_emisor_nombre
      FROM factura f
      JOIN usuarios u ON u.id = f.usuario_id
      JOIN administradores a ON a.id = f.generada_por
      WHERE f.id = ?
    `).get(id);

    if (!factura) {
      return res.status(404).json({ success: false, error: 'Factura no encontrada.' });
    }

    // Obtener líneas de detalle
    const detalles = db.prepare(`
      SELECT fd.*, ic.codigo AS item_codigo
      FROM factura_detalle fd
      JOIN item_catalogo ic ON ic.id = fd.item_id
      WHERE fd.factura_id = ?
    `).all(id);

    // Obtener información de pago si existe
    const pago = db.prepare(`
      SELECT p.*, mp.nombre AS medio_pago_nombre
      FROM pago p
      JOIN medio_pago mp ON mp.id = p.medio_pago_id
      WHERE p.factura_id = ?
    `).get(id);

    return res.status(200).json({
      success: true,
      data: {
        ...factura,
        detalles,
        pago: pago || null,
        snapshot_emisor: JSON.parse(factura.snapshot_emisor || '{}'),
        snapshot_cliente: JSON.parse(factura.snapshot_cliente || '{}'),
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * RF-10 y RF-11: Generar nueva factura electrónica con consecutivo atómico
 */
const generarFactura = (req, res) => {
  try {
    const {
      usuario_id,
      generada_por = 'adm-001',
      items, // Array de { item_id, cantidad, precio_unitario }
      descuento_porcentaje = 0,
      dias_vencimiento = 15,
      fecha_emision = null,
      fecha_vencimiento = null,
      periodo_inicio = null,
      periodo_fin = null,
      fecha_corte = null,
      fecha_aviso_suspension = null,
      valor_instalacion = 0,
      observaciones = null,
    } = req.body;

    if (!usuario_id) {
      return res.status(400).json({ success: false, error: 'Debe seleccionar un usuario/cliente titular.' });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, error: 'Debe incluir al menos un ítem o plan a facturar.' });
    }

    // Validar que el usuario esté activo
    const usuario = db.prepare('SELECT id, nombres, apellidos, correo, activo FROM usuarios WHERE id = ?').get(usuario_id);
    if (!usuario) {
      return res.status(404).json({ success: false, error: 'El usuario seleccionado no existe.' });
    }
    if (!usuario.activo) {
      return res.status(400).json({ success: false, error: 'No se puede facturar a un usuario desactivado.' });
    }

    const descuentoEfectivo = Number(descuento_porcentaje) || Number(items[0]?.descuento) || 0;

    // Ejecutar creación transaccional con consecutivo atómico
    const resultado = crearFacturaTransaccional({
      usuario_id,
      generada_por,
      items,
      descuento_porcentaje: descuentoEfectivo,
      dias_vencimiento,
      fecha_emision,
      fecha_vencimiento,
      periodo_inicio,
      periodo_fin,
      fecha_corte,
      fecha_aviso_suspension,
      valor_instalacion,
      observaciones,
    });

    // REQUERIMIENTO 3: Enviar notificación al usuario indicando que le ha llegado una nueva factura
    if (usuario.correo) {
      enviarCorreoSegundoPlano({
        para: usuario.correo,
        asunto: `Nueva Factura Emitida ${resultado.numero_completo} - INTER-SONIC`,
        mensaje: `Estimado(a) ${usuario.nombres} ${usuario.apellidos}:\n\n` +
                 `Te informamos que se ha generado tu nueva factura electrónica ${resultado.numero_completo} ` +
                 `por un valor total de $${Number(resultado.total).toLocaleString('es-CO')} COP.\n\n` +
                 `Período facturado: ${resultado.periodo_inicio} al ${resultado.periodo_fin}\n` +
                 `Fecha de corte estándar: ${resultado.fecha_corte}\n` +
                 `Fecha límite de pago: ${resultado.fecha_vencimiento}\n` +
                 `Aviso para suspensión: ${resultado.fecha_aviso_suspension}\n` +
                 `Estado inicial: Pendiente por pagar.\n\n` +
                 `Puedes ingresar a tu portal de usuario en INTER-SONIC para consultar el detalle, descargar tu factura en PDF y realizar el pago.\n\n` +
                 `Gracias por confiar en nuestro servicio de Fibra Óptica.`,
      });
    }

    return res.status(201).json({
      success: true,
      message: `Factura ${resultado.numero_completo} generada exitosamente. Notificación enviada al usuario.`,
      data: resultado,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Facturación Masiva para todos los usuarios activos del sistema
 */
const generarFacturasMasivas = (req, res) => {
  try {
    const {
      item_id,
      cantidad = 1,
      descuento_porcentaje = 0,
      dias_vencimiento = 15,
      fecha_emision = null,
      fecha_vencimiento = null,
      periodo_inicio = null,
      periodo_fin = null,
      fecha_corte = null,
      fecha_aviso_suspension = null,
      valor_instalacion = 0,
      observaciones = 'Facturación mensual masiva de servicio Fibra Óptica',
      generada_por = 'adm-001',
      solo_clientes = false,
    } = req.body;

    if (!item_id) {
      return res.status(400).json({ success: false, error: 'Debe seleccionar el plan de fibra óptica a facturar masivamente.' });
    }

    const filtroRango = solo_clientes ? "AND rango = 'cliente'" : '';
    const usuariosActivos = db.prepare(`
      SELECT id, nombres, apellidos, correo, estrato
      FROM usuarios
      WHERE activo = 1 ${filtroRango}
      ORDER BY id ASC
    `).all();

    if (usuariosActivos.length === 0) {
      return res.status(400).json({ success: false, error: 'No hay usuarios activos elegibles para facturación masiva.' });
    }

    const emitidas = [];
    let totalFacturadoMasivo = 0;

    for (const u of usuariosActivos) {
      const resultado = crearFacturaTransaccional({
        usuario_id: u.id,
        generada_por,
        items: [{ item_id: Number(item_id), cantidad: Number(cantidad) || 1, descripcion: observaciones || undefined }],
        descuento_porcentaje: Number(descuento_porcentaje) || 0,
        dias_vencimiento: Number(dias_vencimiento) || 15,
        fecha_emision,
        fecha_vencimiento,
        periodo_inicio,
        periodo_fin,
        fecha_corte,
        fecha_aviso_suspension,
        valor_instalacion: Number(valor_instalacion) || 0,
        observaciones,
      });

      emitidas.push({
        usuario_id: u.id,
        cliente: `${u.nombres} ${u.apellidos}`,
        numero_completo: resultado.numero_completo,
        total: resultado.total,
      });
      totalFacturadoMasivo += Number(resultado.total) || 0;

      if (u.correo) {
        enviarCorreoSegundoPlano({
          para: u.correo,
          asunto: `Nueva Factura Emitida ${resultado.numero_completo} - INTER-SONIC`,
          mensaje: `Estimado(a) ${u.nombres} ${u.apellidos}:\n\n` +
                   `Se ha emitido tu factura ${resultado.numero_completo} por $${Number(resultado.total).toLocaleString('es-CO')} COP.\n` +
                   `Período: ${resultado.periodo_inicio} a ${resultado.periodo_fin} | Vencimiento: ${resultado.fecha_vencimiento} | Aviso suspensión: ${resultado.fecha_aviso_suspension}.\n\n` +
                   `Ingresa a "Mi Cuenta" en INTER-SONIC para ver o descargar tu PDF.`,
        });
      }
    }

    db.prepare(`
      INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
      VALUES (?, 'administrador', 'FACTURACION_MASIVA', 'factura', 'MASIVA', ?)
    `).run(
      generada_por,
      `Facturación masiva ejecutada para ${emitidas.length} usuarios activos. Total emitido: $${Math.round(totalFacturadoMasivo).toLocaleString('es-CO')} COP.`
    );

    return res.status(201).json({
      success: true,
      message: `¡Facturación masiva completada! Se emitieron ${emitidas.length} facturas oficiales.`,
      data: {
        total_emitidas: emitidas.length,
        total_facturado: Math.round(totalFacturadoMasivo * 100) / 100,
        primer_consecutivo: emitidas[0]?.numero_completo,
        ultimo_consecutivo: emitidas[emitidas.length - 1]?.numero_completo,
        facturas: emitidas,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Parametrización General de Facturación (GET)
 */
const obtenerParametrizacion = (req, res) => {
  try {
    const config = db.prepare('SELECT * FROM configuracion_facturacion WHERE id = 1').get();
    return res.status(200).json({ success: true, data: config });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Parametrización General de Facturación (PUT)
 */
const actualizarParametrizacion = (req, res) => {
  try {
    const {
      dia_corte_estandar,
      dias_vencimiento,
      dias_aviso_suspension,
      valor_instalacion_estandar,
      porcentaje_iva_estandar,
      prefijo,
      admin_id = 'adm-001',
    } = req.body;

    db.prepare(`
      UPDATE configuracion_facturacion
      SET dia_corte_estandar = COALESCE(?, dia_corte_estandar),
          dias_vencimiento = COALESCE(?, dias_vencimiento),
          dias_aviso_suspension = COALESCE(?, dias_aviso_suspension),
          valor_instalacion_estandar = COALESCE(?, valor_instalacion_estandar),
          porcentaje_iva_estandar = COALESCE(?, porcentaje_iva_estandar),
          prefijo = COALESCE(?, prefijo),
          actualizada_en = CURRENT_TIMESTAMP
      WHERE id = 1
    `).run(
      dia_corte_estandar !== undefined ? Number(dia_corte_estandar) : null,
      dias_vencimiento !== undefined ? Number(dias_vencimiento) : null,
      dias_aviso_suspension !== undefined ? Number(dias_aviso_suspension) : null,
      valor_instalacion_estandar !== undefined ? Number(valor_instalacion_estandar) : null,
      porcentaje_iva_estandar !== undefined ? Number(porcentaje_iva_estandar) : null,
      prefijo ? prefijo.trim().toUpperCase() : null
    );

    const nuevaConfig = db.prepare('SELECT * FROM configuracion_facturacion WHERE id = 1').get();

    db.prepare(`
      INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
      VALUES (?, 'administrador', 'ACTUALIZACION_PARAMETRIZACION', 'configuracion_facturacion', '1', ?)
    `).run(
      admin_id,
      `Parametrización actualizada: Corte día ${nuevaConfig.dia_corte_estandar}, Vencimiento ${nuevaConfig.dias_vencimiento}d, Aviso suspensión ${nuevaConfig.dias_aviso_suspension}d, Instalación $${nuevaConfig.valor_instalacion_estandar}, IVA ${nuevaConfig.porcentaje_iva_estandar}%`
    );

    return res.status(200).json({
      success: true,
      message: 'Parametrización general de facturación guardada exitosamente.',
      data: nuevaConfig,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * RF-16 y RF-13: Registrar pago de una factura
 */
const registrarPagoFactura = (req, res) => {
  try {
    const { id } = req.params;
    const { medio_pago_id = 1, valor, referencia, registrado_por = 'adm-001' } = req.body;

    if (!valor || Number(valor) <= 0) {
      return res.status(400).json({ success: false, error: 'El valor del pago debe ser mayor a 0.' });
    }

    const resultado = registrarPago(id, medio_pago_id, valor, referencia, registrado_por);

    return res.status(200).json({
      success: true,
      message: resultado.message,
    });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
};

/**
 * RF-14: Anular una factura pendiente indicando motivo
 */
const anularFacturaHandler = (req, res) => {
  try {
    const { id } = req.params;
    const { motivo, admin_id = 'adm-001' } = req.body;

    if (!motivo || !motivo.trim()) {
      return res.status(400).json({ success: false, error: 'RF-14: Debe especificar el motivo de anulación.' });
    }

    const resultado = anularFactura(id, admin_id, motivo);

    return res.status(200).json({
      success: true,
      message: resultado.message,
    });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
};

/**
 * Consulta pública de facturas por documento del cliente (portal web)
 */
const consultarPorDocumento = (req, res) => {
  try {
    const { documento } = req.body;
    if (!documento || !documento.trim()) {
      return res.status(400).json({ success: false, error: 'Debe ingresar el número de cédula o documento.' });
    }

    const usuario = db.prepare(`
      SELECT id, nombres, apellidos, numero_documento, direccion, telefono
      FROM usuarios
      WHERE numero_documento = ?
    `).get(documento.trim());

    if (!usuario) {
      return res.status(404).json({ success: false, error: 'No se encontraron clientes registrados con ese documento.' });
    }

    const facturas = db.prepare(`
      SELECT f.id, f.numero_completo, f.fecha_emision, f.fecha_vencimiento,
             f.estado, f.subtotal, f.iva_total, f.total, f.fecha_pago,
             CASE
               WHEN f.estado = 'pendiente_por_pagar' AND date(f.fecha_vencimiento) < date('now') THEN 'vencida'
               ELSE f.estado
             END AS estado_calculado
      FROM factura f
      WHERE f.usuario_id = ?
      ORDER BY f.id DESC
    `).all(usuario.id);

    return res.status(200).json({
      success: true,
      usuario,
      facturas,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * RF-08 y RF-17: Generación de Reportes Financieros y de Cartera
 */
const generarReporteFacturacion = (req, res) => {
  try {
    const { fecha_inicio, fecha_fin, estado } = req.query;

    let baseSql = `FROM factura f JOIN usuarios u ON u.id = f.usuario_id WHERE 1=1`;
    const params = [];

    if (fecha_inicio) {
      baseSql += ` AND date(f.fecha_emision) >= date(?)`;
      params.push(fecha_inicio);
    }
    if (fecha_fin) {
      baseSql += ` AND date(f.fecha_emision) <= date(?)`;
      params.push(fecha_fin);
    }
    if (estado && estado !== 'todos') {
      if (estado === 'vencida') {
        baseSql += ` AND f.estado = 'pendiente_por_pagar' AND date(f.fecha_vencimiento) < date('now')`;
      } else {
        baseSql += ` AND f.estado = ?`;
        params.push(estado);
      }
    }

    // Totales agregados
    const stats = db.prepare(`
      SELECT 
        COUNT(*) AS total_facturas,
        COALESCE(SUM(f.total), 0) AS total_facturado,
        COALESCE(SUM(f.subtotal), 0) AS subtotal_facturado,
        COALESCE(SUM(f.iva_total), 0) AS iva_total_recaudable,
        COALESCE(SUM(CASE WHEN f.estado = 'pagada' THEN f.total ELSE 0 END), 0) AS total_recaudado,
        COALESCE(SUM(CASE WHEN f.estado = 'pendiente_por_pagar' AND date(f.fecha_vencimiento) >= date('now') THEN f.total ELSE 0 END), 0) AS total_por_cobrar,
        COALESCE(SUM(CASE WHEN f.estado = 'pendiente_por_pagar' AND date(f.fecha_vencimiento) < date('now') THEN f.total ELSE 0 END), 0) AS total_en_mora,
        COALESCE(SUM(CASE WHEN f.estado = 'anulada' THEN f.total ELSE 0 END), 0) AS total_anulado,
        COUNT(CASE WHEN f.estado = 'pagada' THEN 1 END) AS cant_pagadas,
        COUNT(CASE WHEN f.estado = 'pendiente_por_pagar' AND date(f.fecha_vencimiento) >= date('now') THEN 1 END) AS cant_pendientes,
        COUNT(CASE WHEN f.estado = 'pendiente_por_pagar' AND date(f.fecha_vencimiento) < date('now') THEN 1 END) AS cant_vencidas,
        COUNT(CASE WHEN f.estado = 'anulada' THEN 1 END) AS cant_anuladas
      ${baseSql}
    `).get(...params);

    // Listado de facturas para el reporte
    const facturas = db.prepare(`
      SELECT f.id, f.numero_completo, f.fecha_emision, f.fecha_vencimiento, f.subtotal, f.iva_total, f.total,
             f.estado, f.fecha_pago,
             CASE
               WHEN f.estado = 'pendiente_por_pagar' AND date(f.fecha_vencimiento) < date('now') THEN 'vencida'
               ELSE f.estado
             END AS estado_calculado,
             u.nombres || ' ' || u.apellidos AS cliente_nombre,
             u.numero_documento AS cliente_documento
      ${baseSql}
      ORDER BY f.id DESC
    `).all(...params);

    // Clientes con facturas en mora
    const clientesMora = db.prepare(`
      SELECT u.id, u.nombres || ' ' || u.apellidos AS cliente_nombre, u.numero_documento, u.telefono,
             COUNT(f.id) AS facturas_vencidas,
             SUM(f.total) AS deuda_total
      FROM factura f
      JOIN usuarios u ON u.id = f.usuario_id
      WHERE f.estado = 'pendiente_por_pagar' AND date(f.fecha_vencimiento) < date('now')
      GROUP BY u.id
      ORDER BY deuda_total DESC
    `).all();

    return res.status(200).json({
      success: true,
      data: {
        resumen: stats,
        facturas,
        clientes_mora: clientesMora,
        fecha_generacion: new Date().toISOString(),
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * REQUERIMIENTO 4: Registro de Cartera y Pagos por Cliente
 * Devuelve un desglose por cada persona de:
 * - Cuánto le han pagado a la empresa
 * - Cuánto debe actualmente
 * - Cantidad de facturas pagadas vs. pendientes
 */
const obtenerCarteraClientes = (req, res) => {
  try {
    const cartera = db.prepare(`
      SELECT 
        u.id AS usuario_id,
        u.nombres || ' ' || u.apellidos AS cliente_nombre,
        u.numero_documento AS cliente_documento,
        u.telefono AS cliente_telefono,
        u.correo AS cliente_correo,
        u.direccion AS cliente_direccion,
        u.estrato,
        COUNT(f.id) AS total_facturas_emitidas,
        COALESCE(SUM(f.total), 0) AS total_facturado,
        COALESCE(SUM(CASE WHEN f.estado = 'pagada' THEN f.total ELSE 0 END), 0) AS total_pagado,
        COALESCE(SUM(CASE WHEN f.estado = 'pendiente_por_pagar' THEN f.total ELSE 0 END), 0) AS total_debe,
        COUNT(CASE WHEN f.estado = 'pagada' THEN 1 END) AS cant_pagadas,
        COUNT(CASE WHEN f.estado = 'pendiente_por_pagar' THEN 1 END) AS cant_pendientes,
        COUNT(CASE WHEN f.estado = 'anulada' THEN 1 END) AS cant_anuladas,
        MAX(f.fecha_pago) AS ultimo_pago_fecha,
        CASE
          WHEN COALESCE(SUM(CASE WHEN f.estado = 'pendiente_por_pagar' THEN f.total ELSE 0 END), 0) > 0 THEN 'con_deuda'
          ELSE 'al_dia'
        END AS estado_cartera
      FROM usuarios u
      LEFT JOIN factura f ON f.usuario_id = u.id
      GROUP BY u.id
      HAVING total_facturas_emitidas > 0
      ORDER BY total_debe DESC, total_facturado DESC
    `).all();

    // Totales consolidados de la empresa
    const totales = db.prepare(`
      SELECT 
        COALESCE(SUM(f.total), 0) AS gran_total_facturado,
        COALESCE(SUM(CASE WHEN f.estado = 'pagada' THEN f.total ELSE 0 END), 0) AS gran_total_pagado,
        COALESCE(SUM(CASE WHEN f.estado = 'pendiente_por_pagar' THEN f.total ELSE 0 END), 0) AS gran_total_por_cobrar
      FROM factura f
    `).get();

    return res.status(200).json({
      success: true,
      data: {
        clientes: cartera,
        totales_empresa: totales,
        fecha_consulta: new Date().toISOString(),
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * RF-12: Descarga física de la Factura Oficial en formato binario PDF (.pdf)
 */
const descargarFacturaPdf = (req, res) => {
  try {
    const { id } = req.params;
    const factura = db.prepare(`
      SELECT f.*,
             u.nombres || ' ' || u.apellidos AS cliente_nombre,
             u.numero_documento AS cliente_documento,
             u.correo AS cliente_correo,
             u.telefono AS cliente_telefono,
             u.direccion AS cliente_direccion,
             u.estrato,
             a.nombres || ' ' || a.apellidos AS admin_emisor_nombre
      FROM factura f
      JOIN usuarios u ON u.id = f.usuario_id
      LEFT JOIN administradores a ON a.id = f.generada_por
      WHERE f.id = ?
    `).get(id);

    if (!factura) {
      return res.status(404).json({ success: false, error: 'Factura no encontrada en la base de datos' });
    }

    const detalles = db.prepare(`
      SELECT fd.*, i.codigo AS item_codigo
      FROM factura_detalle fd
      LEFT JOIN item_catalogo i ON i.id = fd.item_id
      WHERE fd.factura_id = ?
    `).all(id);

    const pago = db.prepare(`
      SELECT p.*, mp.nombre AS medio_pago_nombre
      FROM pago p
      JOIN medio_pago mp ON mp.id = p.medio_pago_id
      WHERE p.factura_id = ?
      ORDER BY p.id DESC
      LIMIT 1
    `).get(id);

    const doc = new PDFDocument({ margin: 40, size: 'LETTER' });

    const filename = `Factura-${factura.numero_completo || factura.id}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    doc.pipe(res);

    // Barra superior empresarial
    doc.rect(40, 40, 532, 68).fill('#1E3A5F');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(18).text('INTER-SONIC S.A.S.', 55, 52);
    doc.font('Helvetica').fontSize(8.5).fillColor('#E2E8F0');
    doc.text('NIT: 901.834.120-4 | Régimen Común - IVA Responsable', 55, 74);
    doc.text('Telecomunicaciones Alámbricas (Internet Fibra Óptica) | Carrera 15 # 45-20, Bogotá D.C.', 55, 86);
    doc.text('Contacto: contacto@inter-sonic.com | Tel: +57 (601) 789-0123', 55, 96);

    // Cuadro de Consecutivo y Fechas
    doc.rect(40, 118, 532, 64).fill('#F8FAFC').stroke('#CBD5E1');
    doc.fillColor('#1E3A5F').font('Helvetica-Bold').fontSize(10).text('FACTURA DE VENTA POR COMPUTADOR', 55, 126);
    doc.fontSize(15).text(factura.numero_completo || `INS-${factura.numero}`, 55, 140);
    
    const est = (factura.estado_calculado || factura.estado || '').toLowerCase();
    const esPagada = est === 'pagada';
    const esAnulada = est === 'anulada';
    const estadoTexto = esPagada ? 'PAGADA' : esAnulada ? 'ANULADA' : 'PENDIENTE POR PAGAR';
    const estadoColor = esPagada ? '#15803D' : esAnulada ? '#B91C1C' : '#0369A1';
    
    doc.fillColor(estadoColor).font('Helvetica-Bold').fontSize(10).text(`ESTADO: ${estadoTexto}`, 55, 160);

    doc.fillColor('#475569').font('Helvetica').fontSize(8.5);
    doc.text(`Emisión: ${factura.fecha_emision ? factura.fecha_emision.slice(0, 10) : '-'}`, 350, 124);
    doc.text(`Vencimiento: ${factura.fecha_vencimiento ? factura.fecha_vencimiento.slice(0, 10) : '-'}`, 350, 136);
    if (factura.periodo_inicio && factura.periodo_fin) {
      doc.text(`Período: ${factura.periodo_inicio} a ${factura.periodo_fin}`, 350, 148);
    }
    if (factura.fecha_corte || factura.fecha_aviso_suspension) {
      doc.text(`Corte: ${factura.fecha_corte || '-'} | Aviso Susp: ${factura.fecha_aviso_suspension || '-'}`, 350, 160);
    } else if (esPagada && (factura.fecha_pago || pago?.fecha_pago)) {
      doc.fillColor('#15803D').font('Helvetica-Bold').text(`Fecha de Pago: ${(factura.fecha_pago || pago?.fecha_pago).slice(0, 16)}`, 350, 160);
    } else {
      doc.fillColor('#64748B').text('Modalidad: Control y Registro Interno', 350, 160);
    }

    // Cuadro de Datos del Suscriptor / Cliente
    doc.rect(40, 192, 532, 65).fill('#F1F5F9').stroke('#E2E8F0');
    doc.fillColor('#1E3A5F').font('Helvetica-Bold').fontSize(9).text('DATOS DEL SUSCRIPTOR / CLIENTE RECEPTOR', 55, 200);
    doc.fillColor('#1E293B').font('Helvetica').fontSize(9);
    doc.text(`Cliente: ${factura.cliente_nombre}`, 55, 216);
    doc.text(`Cédula / NIT: ${factura.cliente_documento}   |   Estrato: ${factura.estrato || '-'}`, 55, 230);
    doc.text(`Dirección: ${factura.cliente_direccion || 'No registrada'}`, 55, 244);

    doc.text(`Correo: ${factura.cliente_correo || '-'}`, 340, 216);
    doc.text(`Teléfono: ${factura.cliente_telefono || '-'}`, 340, 230);

    // Tabla de Ítems / Servicios
    let y = 268;
    doc.rect(40, y, 532, 22).fill('#1E3A5F');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5);
    doc.text('DESCRIPCIÓN DEL SERVICIO', 50, y + 6, { width: 230 });
    doc.text('CANT.', 280, y + 6, { width: 40, align: 'center' });
    doc.text('VALOR UNIT.', 320, y + 6, { width: 80, align: 'right' });
    doc.text('IVA %', 405, y + 6, { width: 45, align: 'right' });
    doc.text('TOTAL', 455, y + 6, { width: 105, align: 'right' });

    y += 22;
    detalles.forEach((det, idx) => {
      const bg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      doc.rect(40, y, 532, 24).fill(bg).stroke('#E2E8F0');
      doc.fillColor('#1E293B').font('Helvetica').fontSize(8.5);
      doc.text(det.descripcion || 'Servicio de Internet Fibra Óptica', 50, y + 6, { width: 230 });
      doc.text(String(det.cantidad || 1), 280, y + 6, { width: 40, align: 'center' });
      doc.text(`$${Number(det.precio_unitario || 0).toLocaleString('es-CO')}`, 320, y + 6, { width: 80, align: 'right' });
      doc.text(`${det.porcentaje_iva ?? 19}%`, 405, y + 6, { width: 45, align: 'right' });
      doc.text(`$${Number(det.total_linea || det.subtotal_linea || 0).toLocaleString('es-CO')}`, 455, y + 6, { width: 105, align: 'right' });
      y += 24;
    });

    // Cuadro de Resumen de Totales
    y += 15;
    const totalsY = y;
    doc.rect(340, totalsY, 232, 95).fill('#F8FAFC').stroke('#CBD5E1');
    doc.fillColor('#475569').font('Helvetica').fontSize(9);
    doc.text('Subtotal Base:', 355, totalsY + 10);
    doc.text(`$${Number(factura.subtotal).toLocaleString('es-CO')} COP`, 450, totalsY + 10, { width: 110, align: 'right' });

    if (Number(factura.descuento_valor) > 0) {
      doc.fillColor('#DC2626');
      doc.text('Descuento Comercial:', 355, totalsY + 26);
      doc.text(`-$${Number(factura.descuento_valor).toLocaleString('es-CO')} COP`, 450, totalsY + 26, { width: 110, align: 'right' });
    }

    doc.fillColor('#475569');
    doc.text('IVA Total:', 355, totalsY + 42);
    doc.text(`$${Number(factura.iva_total).toLocaleString('es-CO')} COP`, 450, totalsY + 42, { width: 110, align: 'right' });

    doc.moveTo(355, totalsY + 58).lineTo(560, totalsY + 58).stroke('#CBD5E1');

    doc.fillColor('#1E3A5F').font('Helvetica-Bold').fontSize(11);
    doc.text('TOTAL A PAGAR:', 355, totalsY + 68);
    doc.fontSize(12).fillColor('#15803D');
    doc.text(`$${Number(factura.total).toLocaleString('es-CO')} COP`, 450, totalsY + 67, { width: 110, align: 'right' });

    // Cuadro Informativo de Pago a la izquierda
    doc.rect(40, totalsY, 285, 95).fill('#F1F5F9').stroke('#E2E8F0');
    doc.fillColor('#1E3A5F').font('Helvetica-Bold').fontSize(8.5).text('INFORMACIÓN DE PAGO Y REGISTRO', 50, totalsY + 10);
    doc.fillColor('#334155').font('Helvetica').fontSize(8);
    if (esPagada && pago) {
      doc.text(`Medio de Pago: ${pago.medio_pago_nombre || 'Bancolombia / Manual'}`, 50, totalsY + 26);
      doc.text(`Referencia de Pago: ${pago.referencia || 'N/A'}`, 50, totalsY + 40);
      doc.text(`Valor Pagado: $${Number(pago.valor).toLocaleString('es-CO')} COP`, 50, totalsY + 54);
      doc.fillColor('#15803D').font('Helvetica-Bold').text(`Pago validado en tesorería el ${pago.fecha_pago}`, 50, totalsY + 68);
    } else {
      doc.text('Estado: Pendiente por pagar.', 50, totalsY + 26);
      doc.text(`Pague oportunamente antes de: ${factura.fecha_vencimiento}`, 50, totalsY + 40);
      doc.text('Métodos: QR Nequi, Transferencia Bancolombia, Pago en Portal.', 50, totalsY + 54);
    }

    // Pie de Página
    doc.fillColor('#94A3B8').font('Helvetica').fontSize(7.5);
    doc.text(
      'Documento de cobro y comprobante de facturación de uso y control interno emitido por INTER-SONIC S.A.S. - Generado automáticamente.',
      40,
      720,
      { align: 'center', width: 532 }
    );

    doc.end();
  } catch (error) {
    console.error('Error al generar PDF de factura:', error);
    res.status(500).json({ success: false, error: 'Error al generar PDF: ' + error.message });
  }
};

module.exports = {
  listarFacturas,
  obtenerFacturaPorId,
  generarFactura,
  generarFacturasMasivas,
  obtenerParametrizacion,
  actualizarParametrizacion,
  registrarPagoFactura,
  anularFacturaHandler,
  consultarPorDocumento,
  generarReporteFacturacion,
  obtenerCarteraClientes,
  descargarFacturaPdf,
};
