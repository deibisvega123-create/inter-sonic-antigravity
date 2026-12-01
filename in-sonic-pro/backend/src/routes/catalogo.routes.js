/**
 * Rutas del Catálogo de Planes y Ofertas (INTER-SONIC)
 */
const express = require('express');
const router = express.Router();
const {
  getPlanes,
  getTodosLosPlanesAdmin,
  crearPlan,
  actualizarPlan,
  eliminarPlan,
  getEmpresa,
  getMediosPago,
  getConfiguracion,
} = require('../controllers/catalogo.controller');

router.get('/planes', getPlanes);
router.get('/planes/admin', getTodosLosPlanesAdmin);
router.post('/planes', crearPlan);
router.put('/planes/:id', actualizarPlan);
router.delete('/planes/:id', eliminarPlan);

router.get('/empresa', getEmpresa);
router.get('/medios-pago', getMediosPago);
router.get('/configuracion', getConfiguracion);

module.exports = router;
