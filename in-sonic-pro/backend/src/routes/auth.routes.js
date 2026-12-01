const express = require('express');
const router = express.Router();
const {
  login,
  getMe,
  crearCuenta,
  verificar2faAdmin,
  consultarUltimoCodigoDev,
} = require('../controllers/auth.controller');

const {
  registrarVisitante,
  confirmarCorreo,
  consultarUltimoEnlaceDev,
} = require('../controllers/flujoA.controller');

const {
  iniciarFlujoB,
  reenviarCodigoFlujoB,
  validarCodigoFlujoB,
  completarCuentaFlujoB,
  consultarCodigoFlujoBDev,
} = require('../controllers/flujoB.controller');

// Rutas de Sesión y Autenticación General
router.post('/login', login);
router.post('/verificar-2fa-admin', verificar2faAdmin);
router.get('/me', getMe);
router.post('/crear-cuenta', crearCuenta);

// Rutas Flujo A: Registro de Visitantes y Confirmación de Correo
router.post('/registro-visitante', registrarVisitante);
router.get('/confirmar-correo', confirmarCorreo);
router.get('/confirmar-correo/:token', confirmarCorreo);
router.get('/dev-ultimo-enlace', consultarUltimoEnlaceDev);
router.get('/dev-ultimo-codigo', consultarUltimoCodigoDev);

// Rutas Flujo B: Reclamación de Cuenta de Cliente Existente
router.post('/flujo-b/iniciar', iniciarFlujoB);
router.post('/flujo-b/reenviar-codigo', reenviarCodigoFlujoB);
router.post('/flujo-b/validar-codigo', validarCodigoFlujoB);
router.post('/flujo-b/completar', completarCuentaFlujoB);
router.get('/flujo-b/dev-codigo', consultarCodigoFlujoBDev);

module.exports = router;
