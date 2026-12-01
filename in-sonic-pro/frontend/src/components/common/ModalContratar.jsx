import React, { useState } from 'react';

/**
 * Modal Interactivo para Compra / Contratación de Plan en Línea
 */
export default function ModalContratar({ plan, onClose, onSuccess }) {
  const [nombres, setNombres] = useState('');
  const [documento, setDocumento] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmado, setConfirmado] = useState(false);

  if (!plan) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setLoading(true);

    // Registro simulado/real
    setTimeout(() => {
      setLoading(false);
      setConfirmado(true);
      if (onSuccess) onSuccess();
    }, 1000);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🛒 Contratar {plan.nombre}</h3>
          <button className="modal-close-btn" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          {confirmado ? (
            <div style={{ textAlign: 'center', padding: '15px' }}>
              <div style={{ fontSize: '48px', color: '#4caf50', marginBottom: '10px' }}>✓</div>
              <h4 style={{ color: '#1e3a5f', fontSize: '20px', marginBottom: '8px' }}>
                ¡Contratación Registrada!
              </h4>
              <p style={{ color: '#555', fontSize: '14px', marginBottom: '16px' }}>
                Hemos registrado tu solicitud para el plan <strong>{plan.nombre}</strong> a la dirección: <strong>{direccion}</strong>.
              </p>
              <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '20px' }}>
                Un instalador de INTER-SONIC te llamará al {telefono} para coordinar la visita técnica sin costo.
              </p>
              <button
                className="btn-plan btn-comprar"
                style={{ width: '100%' }}
                onClick={onClose}
              >
                Cerrar
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div style={{ backgroundColor: '#eef2f5', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px' }}>
                <span style={{ fontSize: '13px', color: '#64748b' }}>Plan Seleccionado:</span>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ color: '#1e3a5f', fontSize: '16px' }}>{plan.nombre}</strong>
                  <span style={{ color: '#4caf50', fontWeight: 'bold', fontSize: '18px' }}>
                    ${plan.precio_unitario ? plan.precio_unitario.toLocaleString('es-CO') : (plan.precio ? plan.precio.toLocaleString('es-CO') : '75.000')} /Mes
                  </span>
                </div>
              </div>

              <div className="form-group">
                <label>Nombre y Apellidos</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  placeholder="Ej. Andrés Gómez"
                  value={nombres}
                  onChange={(e) => setNombres(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Cédula de Ciudadanía (C.C.)</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  placeholder="Número de documento"
                  value={documento}
                  onChange={(e) => setDocumento(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Teléfono de Contacto</label>
                <input
                  type="tel"
                  required
                  className="form-input"
                  placeholder="Ej. 310 987 6543"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Dirección de Instalación</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  placeholder="Calle, Carrera, Barrio y Apto"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-plan btn-comprar"
                style={{ marginTop: '15px' }}
              >
                {loading ? 'Confirmando solicitud...' : 'Confirmar Contratación en Línea'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
