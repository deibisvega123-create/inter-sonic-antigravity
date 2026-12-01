import React from 'react';

/**
 * Banner de Oferta Destacada (600 Megas)
 */
export default function BannerOferta({ onSelectPlan }) {
  const planOferta = {
    nombre: '600 Megas ¡Oferta!',
    precio: 75000,
    velocidad: '600 Megas',
  };

  return (
    <section className="banner">
      <h1>¡Oferta!</h1>
      <div
        className="oferta"
        onClick={() => onSelectPlan(planOferta)}
        title="Haz clic para contratar de inmediato"
      >
        ⚡ 600 Megas a $75.000 pesos
      </div>
      <p>
        Internet de 600 Megas simétricas a tan solo <strong>$75.000 pesos/mes</strong>.
        ¡Instalación prioritaria y WiFi 6 de doble banda!
      </p>
    </section>
  );
}
