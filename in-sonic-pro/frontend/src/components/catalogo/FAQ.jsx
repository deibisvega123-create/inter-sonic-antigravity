import React, { useState } from 'react';

export default function FAQ() {
  const [abierto, setAbierto] = useState(0);

  const preguntas = [
    {
      q: '¿Cuánto tarda la instalación del servicio?',
      a: 'La instalación se realiza en un plazo máximo de 24 a 48 horas hábiles después de validar la cobertura y confirmar tus datos.',
    },
    {
      q: '¿Hay permanencia mínima obligatoria?',
      a: 'No. En INTER-SONIC no manejamos cláusulas de permanencia; puedes cancelar o pausar el servicio cuando lo desees sin penalidades ni cobros ocultos.',
    },
    {
      q: '¿Qué métodos de pago tienen disponibles?',
      a: 'Aceptamos Bancolombia, Nequi, Efecty, pagos en línea por PSE con tarjeta débito/crédito, y recaudo presencial en nuestros puntos autorizados.',
    },
    {
      q: '¿Puedo cambiar o mejorar mi plan de Megas después?',
      a: '¡Sí, claro! Puedes solicitar un cambio de plan en cualquier momento desde la sección de soporte o comunicándote con nuestro centro de atención telefónico.',
    },
  ];

  return (
    <section className="faq-section">
      <h2 className="titulo-seccion-general">Preguntas Frecuentes</h2>
      <div>
        {preguntas.map((p, i) => (
          <div key={i} className="faq-card">
            <div
              className="faq-header"
              onClick={() => setAbierto(abierto === i ? null : i)}
            >
              <span>{p.q}</span>
              <span>{abierto === i ? '▲' : '▼'}</span>
            </div>
            {abierto === i && <div className="faq-body">{p.a}</div>}
          </div>
        ))}
      </div>
    </section>
  );
}
