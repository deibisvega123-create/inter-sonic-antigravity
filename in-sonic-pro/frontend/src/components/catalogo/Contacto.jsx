import React, { useState } from 'react';

export default function Contacto({ preselectedPlan }) {
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [plan, setPlan] = useState(preselectedPlan || '600 Megas');
  const [mensaje, setMensaje] = useState('');
  const [enviado, setEnviado] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setEnviado(true);
    setTimeout(() => {
      setEnviado(false);
      setNombre('');
      setTelefono('');
      setMensaje('');
    }, 4000);
  };

  return (
    <section className="contacto-container">
      <h2 style={{ textAlign: 'center', color: '#1e3a5f', marginBottom: '8px' }}>
        Solicita tu Instalación o Contáctanos
      </h2>
      <p style={{ textAlign: 'center', color: '#64748b', fontSize: '14px', marginBottom: '24px' }}>
        Déjanos tus datos y un asesor técnico validará tu cobertura de inmediato.
      </p>

      {enviado ? (
        <div style={{ backgroundColor: '#dcfce7', border: '1px solid #22c55e', color: '#15803d', padding: '16px', borderRadius: '8px', textAlign: 'center' }}>
          <strong>¡Solicitud enviada exitosamente!</strong>
          <p style={{ margin: '4px 0 0', fontSize: '13px' }}>Un asesor de INTER-SONIC te llamará al {telefono} en los próximos minutos.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Nombre Completo</label>
            <input
              type="text"
              required
              className="form-input"
              placeholder="Ej. Juan Pérez"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Número de Teléfono / Celular</label>
            <input
              type="tel"
              required
              className="form-input"
              placeholder="Ej. 300 123 4567"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Plan de Interés</label>
            <select
              className="form-select"
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
            >
              <option>400 Megas ($60.000/Mes)</option>
              <option>500 Megas ($70.000/Mes)</option>
              <option>600 Megas ¡Oferta! ($75.000/Mes)</option>
              <option>700 Megas Gamer ($90.000/Mes)</option>
              <option>900 Megas Total ($110.000/Mes)</option>
              <option>Arreglo o Mantenimiento Técnico</option>
            </select>
          </div>

          <div className="form-group">
            <label>Dirección o Barrio (Opcional)</label>
            <textarea
              className="form-textarea"
              rows="3"
              placeholder="Indica tu dirección para verificar cobertura de fibra óptica..."
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
            />
          </div>

          <button type="submit" className="btn-submit-contacto">
            🚀 Enviar Solicitud de Cobertura
          </button>
        </form>
      )}
    </section>
  );
}
