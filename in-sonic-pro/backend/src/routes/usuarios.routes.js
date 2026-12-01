/**
 * Rutas de Gestión de Usuarios / Clientes (RF-01, RF-05, RF-06)
 */
const express = require('express');
const router = express.Router();
const { verificarAdmin } = require('../middlewares/auth.middleware');
const {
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
} = require('../controllers/usuarios.controller');

// Solicitudes de admisión y servicios básicos
router.get('/solicitudes', listarSolicitudes);
router.post('/solicitudes', crearSolicitud);
router.patch('/solicitudes/:id', verificarAdmin, actualizarSolicitud);

// Gestión de usuarios y rangos (operaciones administrativas protegidas)
router.get('/', listarUsuarios);
router.get('/:id', obtenerUsuarioPorId);
router.post('/', verificarAdmin, crearUsuario);
router.put('/:id', verificarAdmin, actualizarUsuario);
router.post('/:id/restablecer-password', verificarAdmin, restablecerPasswordUsuario);
router.patch('/:id/estado', verificarAdmin, cambiarEstadoUsuario);
router.patch('/:id/rango', verificarAdmin, cambiarRango);

module.exports = router;
