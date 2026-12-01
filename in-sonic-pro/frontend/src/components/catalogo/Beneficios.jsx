import React from 'react';

export default function Beneficios() {
  const lista = [
    {
      icono: '⚡',
      titulo: 'Velocidad 100% Simétrica',
      desc: 'Misma velocidad de subida y de bajada mediante fibra óptica pura GPON.',
    },
    {
      icono: '🛠️',
      titulo: 'Instalación Sin Costo',
      desc: 'Acometida e instalación básica de ONT router incluida sin costo adicional.',
    },
    {
      icono: '🕒',
      titulo: 'Soporte Técnico 24/7',
      desc: 'Equipo especializado disponible en horario extendido y resolución rápida.',
    },
    {
      icono: '🔒',
      titulo: 'Sin Cláusula de Permanencia',
      desc: 'Libertad absoluta: cancela o modifica tu plan en cualquier momento.',
    },
  ];

  return (
    <section className="beneficios-container">
      {lista.map((b, i) => (
        <div key={i} className="beneficio-item">
          <div className="icono">{b.icono}</div>
          <h3>{b.titulo}</h3>
          <p>{b.desc}</p>
        </div>
      ))}
    </section>
  );
}
