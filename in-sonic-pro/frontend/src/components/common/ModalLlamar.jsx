import React from 'react';

/**
 * Modal para Llamadas Directas y Atención por WhatsApp
 */
export default function ModalLlamar({ plan, onClose }) {
  const telefonoFijo = '34677089';
  const whatsappNum = '573001234567';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px' }}>
        <div className="modal-header">
          <h3>📞 Central de Atención Inter Sonic</h3>
          <button className="modal-close-btn" onClick={onClose}>×</button>
        </div>

        <div className="modal-body" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '42px', marginBottom: '10px' }}>📡</div>
          <h4 style={{ color: '#1e3a5f', fontSize: '18px', marginBottom: '6px' }}>
            Línea de Ventas y Soporte
          </h4>
          <p style={{ color: '#64748b', fontSize: '13px', marginBottom: '20px' }}>
            {plan ? `Consultando disponibilidad para ${plan.nombre}` : 'Horario: Lun - Vie 8:00 AM - 9:00 PM'}
          </p>

          <div style={{ backgroundColor: '#eef2f5', padding: '16px', borderRadius: '10px', marginBottom: '20px' }}>
            <span style={{ fontSize: '12px', color: '#64748b', textTransform: 'uppercase' }}>Teléfono Fijo Oficial</span>
            <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#1e3a5f', marginTop: '4px' }}>
              {telefonoFijo}
            </div>
            <a
              href={`tel:${telefonoFijo}`}
              className="btn-plan btn-llamar"
              style={{ marginTop: '10px', textDecoration: 'none' }}
            >
              Llamar ahora desde tu dispositivo
            </a>
          </div>

          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '18px' }}>
            <span style={{ fontSize: '13px', color: '#555', display: 'block', marginBottom: '10px' }}>
              ¿Prefieres chatear con un asesor humano?
            </span>
            <a
              href={`https://wa.me/${whatsappNum}?text=Hola,%20deseo%20información%20sobre%20el%20servicio%20de%20Internet%20Inter%20Sonic`}
              target="_blank"
              rel="noreferrer"
              className="btn-plan"
              style={{
                backgroundColor: '#25d366',
                color: 'white',
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <span>💬</span> Escribir al WhatsApp Oficial
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
