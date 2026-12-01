/**
 * =============================================================================
 * RUTAS DE ADMINISTRACIÓN (PROTEGIDAS EN EL SERVIDOR - REGLA 9)
 * =============================================================================
 */
const express = require('express');
const router = express.Router();
const { verificarAdmin } = require('../middlewares/auth.middleware');
const {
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
} = require('../controllers/administradores.controller');

// REGLA 9: Todas las acciones administrativas exigen validación estricta en el servidor
router.use(verificarAdmin);

// Bitácora de Auditoría Institucional
router.get('/auditoria', listarAuditoria);

// Gestión de Administradores
router.get('/', listarAdministradores);
router.post('/', crearAdministrador);
router.put('/:id', actualizarAdministrador);
router.patch('/:id/estado', cambiarEstadoAdmin);

// Gestión de Solicitudes de Registro de Visitantes (Flujo A)
router.get('/solicitudes-pendientes', listarSolicitudesRegistro);
router.post('/solicitudes-pendientes/:id/aprobar', aprobarSolicitud);
router.post('/solicitudes-pendientes/:id/rechazar', rechazarSolicitud);

// Gestión de Bloqueos por Seguridad (IPs y Documentos)
router.get('/bloqueos', listarBloqueos);
router.post('/desbloquear/:id', desbloquear);

module.exports = router;
