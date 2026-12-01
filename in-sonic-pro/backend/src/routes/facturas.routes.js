/**
 * Rutas de Facturación y Pagos (RF-08 a RF-17)
 */
const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/facturas.controller');

router.get('/', listarFacturas);
router.get('/parametrizacion', obtenerParametrizacion);
router.put('/parametrizacion', actualizarParametrizacion);
router.get('/reporte', generarReporteFacturacion);
router.get('/cartera-clientes', obtenerCarteraClientes);
router.get('/:id/pdf', descargarFacturaPdf);
router.get('/:id/descargar-pdf', descargarFacturaPdf);
router.get('/:id', obtenerFacturaPorId);
router.post('/', generarFactura);
router.post('/masiva', generarFacturasMasivas);
router.post('/:id/pagar', registrarPagoFactura);
router.post('/:id/anular', anularFacturaHandler);
router.post('/consultar-documento', consultarPorDocumento);

module.exports = router;
