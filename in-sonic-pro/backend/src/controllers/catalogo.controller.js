/**
 * =============================================================================
 * CONTROLADOR: CATÁLOGO DE PLANES Y SERVICIOS (INTER-SONIC)
 * =============================================================================
 * Permite a los usuarios consultar planes en tiempo real y a los administradores
 * crear, actualizar, activar/desactivar y eliminar planes del catálogo.
 * =============================================================================
 */

const { db } = require('../database/db');

/**
 * Consulta pública de planes activos
 */
const getPlanes = (req, res) => {
  try {
    const planes = db.prepare('SELECT * FROM item_catalogo WHERE activo = 1 ORDER BY precio_unitario ASC').all();
    return res.status(200).json({ success: true, data: planes });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Consulta de todos los planes para el panel de administración (incluyendo inactivos)
 */
const getTodosLosPlanesAdmin = (req, res) => {
  try {
    const planes = db.prepare('SELECT * FROM item_catalogo ORDER BY id DESC').all();
    return res.status(200).json({ success: true, data: planes });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Crear nuevo plan, servicio u oferta en el catálogo (Exclusivo Administrador)
 */
const crearPlan = (req, res) => {
  try {
    const { codigo, nombre, descripcion, velocidad_mbps = 0, precio_unitario, porcentaje_iva = 19.00 } = req.body;

    if (!nombre || !precio_unitario) {
      return res.status(400).json({ success: false, error: 'El nombre y el precio del plan son obligatorios.' });
    }

    const codGenerado = codigo && codigo.trim() ? codigo.trim().toUpperCase() : 'PLAN-' + Math.floor(100 + Math.random() * 900) + 'M';

    const insert = db.prepare(`
      INSERT INTO item_catalogo (codigo, nombre, descripcion, velocidad_mbps, precio_unitario, porcentaje_iva, activo)
      VALUES (?, ?, ?, ?, ?, ?, 1)
    `);

    const result = insert.run(codGenerado, nombre, descripcion || '', Number(velocidad_mbps) || 0, Number(precio_unitario), Number(porcentaje_iva));

    const nuevoPlan = db.prepare('SELECT * FROM item_catalogo WHERE id = ?').get(result.lastInsertRowid);

    return res.status(201).json({
      success: true,
      message: 'Plan creado exitosamente.',
      data: nuevoPlan,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Modificar un plan existente
 */
const actualizarPlan = (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, descripcion, velocidad_mbps, precio_unitario, porcentaje_iva, activo } = req.body;

    const planActual = db.prepare('SELECT * FROM item_catalogo WHERE id = ?').get(id);
    if (!planActual) {
      return res.status(404).json({ success: false, error: 'El plan no existe.' });
    }

    const update = db.prepare(`
      UPDATE item_catalogo
      SET nombre = COALESCE(?, nombre),
          descripcion = COALESCE(?, descripcion),
          velocidad_mbps = COALESCE(?, velocidad_mbps),
          precio_unitario = COALESCE(?, precio_unitario),
          porcentaje_iva = COALESCE(?, porcentaje_iva),
          activo = COALESCE(?, activo)
      WHERE id = ?
    `);

    update.run(
      nombre !== undefined ? nombre : null,
      descripcion !== undefined ? descripcion : null,
      velocidad_mbps !== undefined ? Number(velocidad_mbps) : null,
      precio_unitario !== undefined ? Number(precio_unitario) : null,
      porcentaje_iva !== undefined ? Number(porcentaje_iva) : null,
      activo !== undefined ? (activo ? 1 : 0) : null,
      id
    );

    const planModificado = db.prepare('SELECT * FROM item_catalogo WHERE id = ?').get(id);

    return res.status(200).json({
      success: true,
      message: 'Plan actualizado exitosamente.',
      data: planModificado,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Eliminar o desactivar un plan
 */
const eliminarPlan = (req, res) => {
  try {
    const { id } = req.params;

    // Verificar si el plan está en alguna factura
    const enFactura = db.prepare('SELECT COUNT(*) AS total FROM factura_detalle WHERE item_id = ?').get(id).total;

    if (enFactura > 0) {
      // Desactivar para preservar integridad contable
      db.prepare('UPDATE item_catalogo SET activo = 0 WHERE id = ?').run(id);
      return res.status(200).json({
        success: true,
        message: 'El plan ha sido desactivado del catálogo porque cuenta con facturas emitidas.',
      });
    }

    // Si no tiene facturas, eliminar definitivamente
    db.prepare('DELETE FROM item_catalogo WHERE id = ?').run(id);
    return res.status(200).json({
      success: true,
      message: 'Plan eliminado definitivamente del catálogo.',
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

const getEmpresa = (req, res) => {
  try {
    const empresa = db.prepare('SELECT * FROM empresa WHERE id = 1').get();
    return res.status(200).json({ success: true, data: empresa });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

const getMediosPago = (req, res) => {
  try {
    const medios = db.prepare('SELECT * FROM medio_pago WHERE activo = 1 ORDER BY id ASC').all();
    return res.status(200).json({ success: true, data: medios });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

const getConfiguracion = (req, res) => {
  try {
    const config = db.prepare('SELECT * FROM configuracion_facturacion WHERE id = 1').get();
    return res.status(200).json({ success: true, data: config });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = {
  getPlanes,
  getTodosLosPlanesAdmin,
  crearPlan,
  actualizarPlan,
  eliminarPlan,
  getEmpresa,
  getMediosPago,
  getConfiguracion,
};
