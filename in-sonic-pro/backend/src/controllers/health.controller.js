const { db } = require('../database/db');

/**
 * Controlador de Salud del Backend IN-SONIC
 */
const healthCheck = (req, res) => {
  try {
    const startTime = Date.now();
    const countAdmins = db.prepare('SELECT COUNT(*) AS total FROM administradores').get().total;
    const countUsers = db.prepare('SELECT COUNT(*) AS total FROM usuarios').get().total;
    const countFacturas = db.prepare('SELECT COUNT(*) AS total FROM factura').get().total;
    const latency = Date.now() - startTime;

    return res.status(200).json({
      success: true,
      service: 'IN-SONIC Backend REST API',
      status: 'OPERATIONAL',
      timestamp: new Date().toISOString(),
      database: {
        engine: 'Relational SQL Active Engine (ACID / WAL)',
        connected: true,
        latencyMs: latency,
        stats: {
          administradores: countAdmins,
          usuarios: countUsers,
          facturas: countFacturas,
        },
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      service: 'IN-SONIC Backend REST API',
      status: 'ERROR',
      error: err.message,
    });
  }
};

module.exports = { healthCheck };
