import React, { useState, useEffect } from 'react';
import { apiService } from '../../services/api.service';
import DetalleFacturaModal from './DetalleFacturaModal';

/**
 * =============================================================================
 * MÓDULO: CONSULTA Y PAGO DE FACTURAS EN LÍNEA (RF-08, RF-12, RF-13, RF-16)
 * =============================================================================
 * Conectado en tiempo real a la base de datos relacional de INTER-SONIC:
 * - Consulta por número de cédula o NIT del titular
 * - Muestra estado en vivo: Pendiente por pagar, Pagada, Vencida, Anulada
 * - Pasarela de pago autorizada (Bancolombia, Nequi, Efecty, PSE)
 * - Actualización transaccional instantánea en la base de datos
 * - Generación y visualización de factura oficial con soporte de impresión
 * =============================================================================
 */
export default function SeccionFacturas() {
  const [documento, setDocumento] = useState('1020304050');
  const [usuarioEncontrado, setUsuarioEncontrado] = useState(null);
  const [facturas, setFacturas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Modales
  const [modalPago, setModalPago] = useState(null);
  const [medioSeleccionado, setMedioSeleccionado] = useState(1); // 1: Bancolombia, 2: Daviplata/Nequi, etc.
  const [medioNombre, setMedioNombre] = useState('Bancolombia');
  const [referencia, setReferencia] = useState('');
  const [procesandoPago, setProcesandoPago] = useState(false);
  const [facturaSeleccionada, setFacturaSeleccionada] = useState(null);

  // Cargar facturas iniciales en el primer render
  useEffect(() => {
    cargarFacturasPorDocumento('1020304050');
  }, []);

  const cargarFacturasPorDocumento = async (doc) => {
    if (!doc || !doc.trim()) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiService.consultarFacturasPorDocumento(doc.trim());
      setLoading(false);
      if (res.success) {
        setUsuarioEncontrado(res.usuario);
        setFacturas(res.facturas || []);
      } else {
        setUsuarioEncontrado(null);
        setFacturas([]);
        setErrorMsg(res.error || 'No se encontraron registros para este documento.');
      }
    } catch (err) {
      setLoading(false);
      setErrorMsg('Error de conexión al consultar facturas: ' + err.message);
    }
  };

  const handleBuscar = (e) => {
    e.preventDefault();
    cargarFacturasPorDocumento(documento);
  };

  const handleAbrirPago = (factura) => {
    setModalPago(factura);
    setReferencia('PAG-' + Math.floor(100000 + Math.random() * 900000));
  };

  const handleConfirmarPago = async () => {
    if (!modalPago) return;
    setProcesandoPago(true);
    try {
      const res = await apiService.registrarPago(modalPago.id, {
        medio_pago_id: medioSeleccionado,
        valor: modalPago.total,
        referencia: referencia || 'PAG-LINEA-' + Date.now(),
        registrado_por: 'adm-001',
      });
      setProcesandoPago(false);

      if (res.success) {
        alert(`¡Pago de $${Number(modalPago.total).toLocaleString('es-CO')} registrado con éxito por ${medioNombre}!\nLa factura ${modalPago.numero_completo} ahora figura como PAGADA.`);
        setModalPago(null);
        // Recargar desde la BD activa
        cargarFacturasPorDocumento(documento);
      } else {
        alert('Error al procesar el pago: ' + res.error);
      }
    } catch (err) {
      setProcesandoPago(false);
      alert('Error de conexión: ' + err.message);
    }
  };

  const handleVerDetalle = async (factura) => {
    try {
      const res = await apiService.obtenerFacturaDetalle(factura.id);
      if (res.success && res.data) {
        setFacturaSeleccionada(res.data);
      } else {
        setFacturaSeleccionada({
          ...factura,
          cliente_nombre: usuarioEncontrado ? `${usuarioEncontrado.nombres} ${usuarioEncontrado.apellidos}` : 'Cliente Suscriptor',
          cliente_documento: documento,
          cliente_direccion: usuarioEncontrado ? usuarioEncontrado.direccion : 'Dirección registrada',
          cliente_telefono: usuarioEncontrado ? usuarioEncontrado.telefono : '',
        });
      }
    } catch (e) {
      setFacturaSeleccionada(factura);
    }
  };

  return (
    <section className="seccion-facturas-container" style={{ maxWidth: '1100px', margin: '30px auto 60px', padding: '0 20px' }}>
      <h2 className="titulo-seccion-general">Portal de Facturación y Pagos en Línea</h2>
      <p className="subtitulo-seccion">
        Consulta el estado de tu suscripción de fibra óptica y efectúa tus pagos con confirmación inmediata en la base de datos.
      </p>

      {/* Buscador de Facturas por Cédula */}
      <div style={{ backgroundColor: '#ffffff', padding: '24px', borderRadius: '12px', boxShadow: '0 4px 14px rgba(0,0,0,0.06)', marginBottom: '30px', border: '1px solid #e2e8f0' }}>
        <form onSubmit={handleBuscar} style={{ display: 'flex', gap: '15px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 280px' }}>
            <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e3a5f', display: 'block', marginBottom: '6px' }}>
              Documento de Identificación del Suscriptor (Cédula o NIT):
            </label>
            <input
              type="text"
              required
              value={documento}
              onChange={(e) => setDocumento(e.target.value)}
              placeholder="Ej. 1020304050"
              style={{ width: '100%', padding: '12px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', outline: 'none', fontSize: '14px' }}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="btn-plan btn-comprar"
            style={{ width: 'auto', padding: '12px 24px', margin: 0, fontWeight: 'bold' }}
          >
            {loading ? 'Consultando BD...' : '🔍 Consultar Facturas'}
          </button>
        </form>

        {/* Mensaje de Error si no encuentra */}
        {errorMsg && (
          <div style={{ marginTop: '15px', padding: '12px 16px', backgroundColor: '#fef2f2', border: '1px solid #f87171', color: '#b91c1c', borderRadius: '8px', fontSize: '13px' }}>
            ⚠️ {errorMsg}
          </div>
        )}

        {/* Información del Cliente Encontrado */}
        {usuarioEncontrado && (
          <div style={{ marginTop: '18px', padding: '14px 18px', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <span style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', color: '#15803d', fontWeight: 'bold' }}>Suscriptor Identificado en Base de Datos:</span>
              <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#14532d' }}>
                {usuarioEncontrado.nombres} {usuarioEncontrado.apellidos}
              </div>
              <div style={{ fontSize: '12px', color: '#166534' }}>
                C.C. {usuarioEncontrado.numero_documento} | Dirección: {usuarioEncontrado.direccion} | Tel: {usuarioEncontrado.telefono}
              </div>
            </div>
            <span style={{ backgroundColor: '#15803d', color: '#ffffff', padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 'bold' }}>
              ✓ Cuenta Activa en INTER-SONIC
            </span>
          </div>
        )}
      </div>

      {/* Tabla de Facturas */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 4px 14px rgba(0,0,0,0.06)', border: '1px solid #e2e8f0' }}>
        <div style={{ backgroundColor: '#1e3a5f', color: '#ffffff', padding: '16px 20px', fontWeight: 'bold', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Historial de Facturas Emitidas (Tabla Relacional `factura`)</span>
          <span style={{ fontSize: '12px', color: '#7ed957' }}>● Base de Datos Local Activa</span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', color: '#1e3a5f', fontSize: '13px', borderBottom: '2px solid #e2e8f0' }}>
                <th style={{ padding: '14px 16px' }}>Consecutivo</th>
                <th style={{ padding: '14px 16px' }}>Fecha Emisión</th>
                <th style={{ padding: '14px 16px' }}>Vencimiento</th>
                <th style={{ padding: '14px 16px', textAlign: 'right' }}>Subtotal Base</th>
                <th style={{ padding: '14px 16px', textAlign: 'right' }}>IVA (19%)</th>
                <th style={{ padding: '14px 16px', textAlign: 'right' }}>Total Facturado</th>
                <th style={{ padding: '14px 16px', textAlign: 'center' }}>Estado Fiscal</th>
                <th style={{ padding: '14px 16px', textAlign: 'center' }}>Operaciones</th>
              </tr>
            </thead>
            <tbody>
              {facturas.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ padding: '36px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
                    {loading ? 'Consultando base de datos...' : 'No hay facturas registradas para el documento ingresado.'}
                  </td>
                </tr>
              ) : (
                facturas.map((f) => {
                  const est = f.estado_calculado || f.estado;
                  const esPendiente = est === 'pendiente_por_pagar';
                  const esPagada = est === 'pagada';
                  const esVencida = est === 'vencida';
                  const esAnulada = est === 'anulada';

                  return (
                    <tr key={f.id} style={{ borderBottom: '1px solid #e2e8f0', fontSize: '13px' }}>
                      <td style={{ padding: '14px 16px', fontWeight: 'bold', color: '#1e3a5f' }}>
                        {f.numero_completo}
                      </td>
                      <td style={{ padding: '14px 16px', color: '#475569' }}>
                        {f.fecha_emision ? new Date(f.fecha_emision).toLocaleDateString('es-CO') : '-'}
                      </td>
                      <td style={{ padding: '14px 16px', color: esVencida ? '#dc2626' : '#475569', fontWeight: esVencida ? 'bold' : 'normal' }}>
                        {f.fecha_vencimiento ? new Date(f.fecha_vencimiento).toLocaleDateString('es-CO') : '-'}
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                        ${Number(f.subtotal).toLocaleString('es-CO', { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                        ${Number(f.iva_total).toLocaleString('es-CO', { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right', fontWeight: 'bold', color: '#1e3a5f', fontSize: '14px' }}>
                        ${Number(f.total).toLocaleString('es-CO', { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '4px 10px',
                            borderRadius: '12px',
                            fontSize: '11px',
                            fontWeight: 'bold',
                            backgroundColor: esPagada ? '#dcfce7' : esAnulada ? '#fee2e2' : esVencida ? '#fef3c7' : '#e0f2fe',
                            color: esPagada ? '#15803d' : esAnulada ? '#b91c1c' : esVencida ? '#b45309' : '#0369a1',
                          }}
                        >
                          {esPagada ? '✓ Pagada' : esAnulada ? '✕ Anulada' : esVencida ? '⚠️ Vencida' : '⏳ Pendiente'}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        {(esPendiente || esVencida) && (
                          <button
                            className="btn-plan btn-comprar"
                            style={{ width: 'auto', display: 'inline-block', padding: '6px 14px', fontSize: '12px', margin: '0 6px 0 0' }}
                            onClick={() => handleAbrirPago(f)}
                          >
                            💳 Pagar en Línea
                          </button>
                        )}
                        <button
                          className="btn-plan btn-llamar"
                          style={{ width: 'auto', display: 'inline-block', padding: '6px 12px', fontSize: '12px', margin: 0 }}
                          onClick={() => handleVerDetalle(f)}
                        >
                          📄 Ver Factura
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Pasarela de Pagos (Bancolombia, Nequi, Efecty, PSE) */}
      {modalPago && (
        <div className="modal-overlay" onClick={() => setModalPago(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>💳 Pasarela de Pago - Factura {modalPago.numero_completo}</h3>
              <button className="modal-close-btn" onClick={() => setModalPago(null)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ backgroundColor: '#eef2f5', padding: '14px 18px', borderRadius: '8px', marginBottom: '16px' }}>
                <span style={{ fontSize: '12px', color: '#64748b' }}>Total a Pagar (IVA 19% Incluido):</span>
                <div style={{ fontSize: '26px', fontWeight: 'bold', color: '#4caf50' }}>
                  ${Number(modalPago.total).toLocaleString('es-CO', { minimumFractionDigits: 2 })} COP
                </div>
              </div>

              <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e3a5f', display: 'block', marginBottom: '8px' }}>
                Selecciona tu Medio de Pago Autorizado:
              </label>

              <div className="metodos-pago-grid">
                <div
                  className={`metodo-pago-card ${medioSeleccionado === 1 ? 'seleccionado' : ''}`}
                  onClick={() => { setMedioSeleccionado(1); setMedioNombre('Bancolombia'); }}
                >
                  <div style={{ fontSize: '24px' }}>🏦</div>
                  <span style={{ fontSize: '12px', fontWeight: 'bold' }}>Bancolombia</span>
                </div>

                <div
                  className={`metodo-pago-card ${medioSeleccionado === 2 ? 'seleccionado' : ''}`}
                  onClick={() => { setMedioSeleccionado(2); setMedioNombre('Daviplata'); }}
                >
                  <div style={{ fontSize: '24px' }}>📱</div>
                  <span style={{ fontSize: '12px', fontWeight: 'bold' }}>Daviplata</span>
                </div>

                <div
                  className={`metodo-pago-card ${medioSeleccionado === 3 ? 'seleccionado' : ''}`}
                  onClick={() => { setMedioSeleccionado(3); setMedioNombre('Nequi'); }}
                >
                  <div style={{ fontSize: '24px' }}>🟣</div>
                  <span style={{ fontSize: '12px', fontWeight: 'bold' }}>Nequi</span>
                </div>

                <div
                  className={`metodo-pago-card ${medioSeleccionado === 4 ? 'seleccionado' : ''}`}
                  onClick={() => { setMedioSeleccionado(4); setMedioNombre('PSE / Tarjeta'); }}
                >
                  <div style={{ fontSize: '24px' }}>💳</div>
                  <span style={{ fontSize: '12px', fontWeight: 'bold' }}>PSE / Débito</span>
                </div>
              </div>

              <div className="form-group" style={{ marginTop: '16px' }}>
                <label>Número de Transacción / Referencia Bancaria</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={referencia}
                  onChange={(e) => setReferencia(e.target.value)}
                />
              </div>

              <button
                className="btn-plan btn-comprar"
                style={{ width: '100%', marginTop: '16px', padding: '12px', fontSize: '15px' }}
                disabled={procesandoPago}
                onClick={handleConfirmarPago}
              >
                {procesandoPago
                  ? 'Registrando en Base de Datos...'
                  : `Confirmar Pago de $${Number(modalPago.total).toLocaleString('es-CO')} por ${medioNombre}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Ver / Imprimir Factura Electrónica */}
      {facturaSeleccionada && (
        <DetalleFacturaModal
          factura={facturaSeleccionada}
          onClose={() => setFacturaSeleccionada(null)}
        />
      )}
    </section>
  );
}
