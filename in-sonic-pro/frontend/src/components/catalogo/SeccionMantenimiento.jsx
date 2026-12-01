import React, { useState } from 'react';

/**
 * Módulo de Arreglo, Soporte Técnico y Mantenimiento de Internet
 */
export default function SeccionMantenimiento() {
  const [ticketId, setTicketId] = useState('');
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [telefono, setTelefono] = useState('');
  const [tipoFalla, setTipoFalla] = useState('luz_roja');
  const [descripcion, setDescripcion] = useState('');
  const [enviado, setEnviado] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    const generado = 'TCK-' + Math.floor(100000 + Math.random() * 900000);
    setTicketId(generado);
    setEnviado(true);
  };

  return (
    <section style={{ maxWidth: '850px', margin: '30px auto 60px', padding: '0 20px' }}>
      <h2 className="titulo-seccion-general">Arreglo, Mantenimiento y Soporte Técnico</h2>
      <p className="subtitulo-seccion">
        ¿Tienes intermitencia o falla en tu servicio de fibra óptica? Reporta tu caso para atención técnica inmediata.
      </p>

      {enviado ? (
        <div style={{ backgroundColor: '#ffffff', padding: '35px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', textAlign: 'center' }}>
          <div style={{ fontSize: '50px', color: '#4caf50', marginBottom: '12px' }}>🛠️</div>
          <h3 style={{ color: '#1e3a5f', fontSize: '22px', marginBottom: '8px' }}>
            Ticket Técnico #{ticketId} Generado
          </h3>
          <p style={{ color: '#555', fontSize: '15px', marginBottom: '16px' }}>
            Hemos recibido el reporte para la dirección: <strong>{direccion}</strong>.
          </p>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '24px' }}>
            Un técnico de INTER-SONIC se comunicará al <strong>{telefono}</strong> dentro de las próximas 2 horas para coordinar la revisión de tu ONT/fibra óptica.
          </p>
          <button
            className="btn-plan btn-comprar"
            style={{ width: 'auto', display: 'inline-block', padding: '10px 24px' }}
            onClick={() => setEnviado(false)}
          >
            Generar Otro Reporte
          </button>
        </div>
      ) : (
        <div style={{ backgroundColor: '#ffffff', padding: '30px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }}>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Nombre del Titular del Servicio</label>
              <input
                type="text"
                required
                className="form-input"
                placeholder="Ej. María Rodríguez"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Dirección del Inmueble con Falla</label>
              <input
                type="text"
                required
                className="form-input"
                placeholder="Calle, Carrera, Barrio y Apto"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Teléfono de Contacto</label>
              <input
                type="tel"
                required
                className="form-input"
                placeholder="Ej. 300 456 7890"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Tipo de Falla Presentada</label>
              <select
                className="form-select"
                value={tipoFalla}
                onChange={(e) => setTipoFalla(e.target.value)}
              >
                <option value="luz_roja">Luz LOS roja o parpadeando en la ONT/Módem</option>
                <option value="sin_navegacion">Conectado a WiFi pero sin acceso a internet</option>
                <option value="lentitud">Lentitud o intermitencia en la velocidad</option>
                <option value="cable_cortado">Cable de fibra óptica averiado o cortado</option>
                <option value="cambio_clave">Cambio de nombre de red o contraseña WiFi</option>
                <option value="traslado">Solicitud de traslado de acometida interna</option>
              </select>
            </div>

            <div className="form-group">
              <label>Detalles Adicionales del Problema</label>
              <textarea
                className="form-textarea"
                rows="4"
                placeholder="Describe brevemente lo que ocurre..."
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
              />
            </div>

            <button type="submit" className="btn-plan btn-comprar" style={{ marginTop: '10px' }}>
              📡 Enviar Reporte Técnico a Soporte
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
