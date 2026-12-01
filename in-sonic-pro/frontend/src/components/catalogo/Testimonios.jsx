import React from 'react';

export default function Testimonios() {
  const opiniones = [
    {
      estrellas: '★★★★★',
      comentario: 'La instalación fue rapidísima y el internet nunca se cae. Excelente velocidad para teletrabajar.',
      autor: 'Laura M.',
      ciudad: 'Cliente Residencial 600M',
    },
    {
      estrellas: '★★★★★',
      comentario: 'El soporte técnico responde súper rápido cuando lo necesito. Mucho mejor que los operadores tradicionales.',
      autor: 'Carlos R.',
      ciudad: 'Cliente Gamer 700M',
    },
    {
      estrellas: '★★★★☆',
      comentario: 'Buena velocidad para el precio, ideal para toda la familia. Los pagos en línea por PSE funcionan de maravilla.',
      autor: 'Andrea P.',
      ciudad: 'Cliente Hogar 500M',
    },
  ];

  return (
    <section className="testimonios-section">
      <h2 className="titulo-seccion-general">Lo que dicen nuestros clientes</h2>
      <div className="testimonios-grid">
        {opiniones.map((op, i) => (
          <div key={i} className="testimonio-card">
            <div className="estrellas">{op.estrellas}</div>
            <p style={{ fontStyle: 'italic', marginBottom: '14px', color: '#333333' }}>
              "{op.comentario}"
            </p>
            <div style={{ fontWeight: 'bold', color: '#1e3a5f' }}>— {op.autor}</div>
            <div style={{ fontSize: '12px', color: '#64748b' }}>{op.ciudad}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
