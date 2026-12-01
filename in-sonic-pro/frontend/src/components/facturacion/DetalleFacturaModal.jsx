import React from 'react';
import { apiService } from '../../services/api.service';

/**
 * =============================================================================
 * COMPONENTE: DETALLE DE FACTURA ELECTRÓNICA LEGAL (RF-12, RF-15)
 * =============================================================================
 * Muestra el desglose oficial de la factura electrónica emitida por INTER-SONIC:
 * - Datos fiscales del emisor (NIT, Dirección, Régimen, Modalidad)
 * - Datos del cliente titular receptor
 * - Consecutivo fiscal atómico inmutable
 * - Desglose de ítems, precios base, IVA y Total
 * - Soporte para impresión nativa (window.print)
 * =============================================================================
 */
export default function DetalleFacturaModal({ factura, onClose }) {
  if (!factura) return null;

  const handlePrint = () => {
    window.print();
  };

  const estadoBadgeClass = () => {
    const st = (factura.estado_calculado || factura.estado || '').toLowerCase();
    if (st === 'pagada') return { bg: '#dcfce7', color: '#15803d', label: '✓ PAGADA' };
    if (st === 'anulada') return { bg: '#fee2e2', color: '#b91c1c', label: '✕ ANULADA' };
    if (st === 'vencida') return { bg: '#fef3c7', color: '#b45309', label: '⚠️ VENCIDA' };
    return { bg: '#e0f2fe', color: '#0369a1', label: '⏳ PENDIENTE POR PAGAR' };
  };

  const badge = estadoBadgeClass();

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content printable-factura"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '780px', width: '95%', padding: '24px', backgroundColor: '#ffffff', borderRadius: '12px' }}
      >
        {/* Cabecera del Modal con Botones */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #e2e8f0', paddingBottom: '12px', marginBottom: '20px' }}>
          <div>
            <span style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px', color: '#64748b', fontWeight: 'bold' }}>
              Comprobante de Facturación
            </span>
            <h3 style={{ margin: '2px 0 0', color: '#1e3a5f', fontSize: '20px' }}>
              Factura de Venta N° {factura.numero_completo || factura.numero}
            </h3>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => apiService.descargarFacturaPdf(factura.id, factura.numero_completo)}
              style={{
                backgroundColor: '#0284c7',
                color: '#ffffff',
                border: 'none',
                padding: '8px 14px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 'bold',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
              title="Descargar archivo en formato .pdf real"
            >
              📥 Descargar Archivo PDF
            </button>
            <button
              onClick={handlePrint}
              style={{
                backgroundColor: '#1e3a5f',
                color: '#ffffff',
                border: 'none',
                padding: '8px 14px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 'bold',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              🖨️ Imprimir
            </button>
            <button className="modal-close-btn" onClick={onClose} style={{ fontSize: '22px' }}>×</button>
          </div>
        </div>

        {/* Cuerpo de la Factura Oficial */}
        <div id="area-impresion-factura" style={{ color: '#1e293b', fontSize: '13px' }}>
          {/* Fila Emisor y Consecutivo */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '20px', marginBottom: '20px', paddingBottom: '15px', borderBottom: '1px solid #e2e8f0' }}>
            <div>
              <h2 style={{ margin: '0 0 4px', color: '#1e3a5f', fontSize: '22px', fontWeight: '800' }}>
                INTER-SONIC S.A.S.
              </h2>
              <div style={{ color: '#475569', fontSize: '12px', lineHeight: '1.4' }}>
                <strong>NIT:</strong> 901.834.120-4 (Régimen Común - IVA Responsable)<br />
                <strong>Actividad Económica:</strong> 6110 Telecomunicaciones Alámbricas (Fibra Óptica)<br />
                <strong>Dirección:</strong> Carrera 15 # 45-20, Bogotá D.C., Colombia<br />
                <strong>Contacto:</strong> contacto@inter-sonic.com | Tel: +57 (601) 789-0123<br />
                <strong>Modalidad:</strong> Facturación por Computador (Registro Interno de la Empresa)
              </div>
            </div>

            <div style={{ backgroundColor: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid #cbd5e1', textAlign: 'right' }}>
              <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold' }}>FACTURA DE VENTA POR COMPUTADOR</div>
              <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#1e3a5f', margin: '4px 0' }}>
                {factura.numero_completo || factura.numero}
              </div>
              <div style={{ margin: '8px 0' }}>
                <span style={{ backgroundColor: badge.bg, color: badge.color, padding: '4px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 'bold', display: 'inline-block' }}>
                  {badge.label}
                </span>
              </div>
              <div style={{ fontSize: '11px', color: '#475569', lineHeight: '1.5' }}>
                <strong>Fecha Emisión:</strong> {factura.fecha_emision ? String(factura.fecha_emision).slice(0, 10) : '-'}<br />
                <strong>Fecha Vencimiento:</strong> {factura.fecha_vencimiento ? String(factura.fecha_vencimiento).slice(0, 10) : '-'}
                {factura.periodo_inicio && factura.periodo_fin && (
                  <>
                    <br /><strong>Período Facturado:</strong> {factura.periodo_inicio} al {factura.periodo_fin}
                  </>
                )}
                {factura.fecha_corte && (
                  <>
                    <br /><strong>Fecha Corte:</strong> {factura.fecha_corte}
                  </>
                )}
                {factura.fecha_aviso_suspension && (
                  <>
                    <br /><strong style={{ color: '#b45309' }}>Aviso Suspensión:</strong> {factura.fecha_aviso_suspension}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Fila Cliente Titular */}
          <div style={{ backgroundColor: '#f1f5f9', padding: '14px 16px', borderRadius: '8px', marginBottom: '20px' }}>
            <span style={{ fontSize: '11px', fontWeight: 'bold', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              DATOS DEL SUSCRIPTOR / CLIENTE RECEPTOR
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px 20px', marginTop: '8px', fontSize: '13px' }}>
              <div><strong>Nombre / Razón Social:</strong> {factura.cliente_nombre || factura.usuario?.nombres + ' ' + factura.usuario?.apellidos || 'Cliente Titular'}</div>
              <div><strong>Documento (C.C. / NIT):</strong> {factura.cliente_documento || factura.usuario?.numero_documento || 'No registrado'}</div>
              <div><strong>Dirección de Servicio:</strong> {factura.cliente_direccion || factura.usuario?.direccion || 'Dirección registrada'}</div>
              <div><strong>Teléfono:</strong> {factura.cliente_telefono || factura.usuario?.telefono || '+57 300 000 0000'}</div>
            </div>
          </div>

          {/* Tabla de Conceptos Facturados */}
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px', fontSize: '13px' }}>
            <thead>
              <tr style={{ backgroundColor: '#1e3a5f', color: '#ffffff', textAlign: 'left' }}>
                <th style={{ padding: '10px 12px' }}>Descripción del Servicio</th>
                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Cant.</th>
                <th style={{ padding: '10px 12px', textAlign: 'right' }}>Valor Unitario</th>
                <th style={{ padding: '10px 12px', textAlign: 'right' }}>Tarifa IVA</th>
                <th style={{ padding: '10px 12px', textAlign: 'right' }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {factura.detalles && factura.detalles.length > 0 ? (
                factura.detalles.map((d, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '10px 12px', fontWeight: '600' }}>
                      {d.descripcion || 'Servicio de Internet Fibra Óptica'}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>{d.cantidad || 1}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                      ${Number(d.precio_unitario || 0).toLocaleString('es-CO', { minimumFractionDigits: 2 })}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                      ${Number(d.iva_valor || 0).toLocaleString('es-CO', { minimumFractionDigits: 2 })} (19%)
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 'bold' }}>
                      ${Number(d.total_linea || 0).toLocaleString('es-CO', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))
              ) : (
                <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '10px 12px', fontWeight: '600' }}>
                    {factura.detalle || 'Suscripción Mensual Internet Fibra Óptica Simétrica'}
                  </td>
                  <td style={{ padding: '10px 12px', textAlign: 'center' }}>1</td>
                  <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                    ${Number(factura.subtotal || 0).toLocaleString('es-CO', { minimumFractionDigits: 2 })}
                  </td>
                  <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                    ${Number(factura.iva_total || factura.iva || 0).toLocaleString('es-CO', { minimumFractionDigits: 2 })} (19%)
                  </td>
                  <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 'bold' }}>
                    ${Number(factura.total || 0).toLocaleString('es-CO', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Liquidación de Totales */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '20px', alignItems: 'start' }}>
            <div style={{ backgroundColor: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '11px', color: '#64748b' }}>
              <strong>Nota Legal & Tributaria:</strong><br />
              Esta factura electrónica de venta constituye título valor según el Artículo 774 del Código de Comercio colombiano.
              Conserve este documento como soporte de sus servicios de telecomunicaciones.
              {factura.fecha_pago && (
                <div style={{ marginTop: '8px', color: '#15803d', fontWeight: 'bold', fontSize: '12px' }}>
                  ✓ Pagado el: {new Date(factura.fecha_pago).toLocaleString('es-CO')}
                </div>
              )}
            </div>

            <div style={{ backgroundColor: '#ffffff', padding: '12px 16px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: '13px' }}>
                <span>Subtotal Gravado (Base):</span>
                <span>${Number(factura.subtotal || 0).toLocaleString('es-CO', { minimumFractionDigits: 2 })}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: '13px' }}>
                <span>IVA Tarifa General (19%):</span>
                <span>${Number(factura.iva_total || factura.iva || 0).toLocaleString('es-CO', { minimumFractionDigits: 2 })}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0 0', marginTop: '6px', borderTop: '2px solid #1e3a5f', fontSize: '16px', fontWeight: 'bold', color: '#1e3a5f' }}>
                <span>TOTAL A PAGAR:</span>
                <span style={{ color: '#4caf50' }}>${Number(factura.total || 0).toLocaleString('es-CO', { minimumFractionDigits: 2 })} COP</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
