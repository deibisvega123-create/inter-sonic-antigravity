import React from 'react';

export default function TablaComparativa({ onSelectPlanByName }) {
  const filas = [
    { plan: 'Básico', megas: '400 Megas', ideal: 'Navegación general, redes sociales y música', precio: '$60.000' },
    { plan: 'Hogar', megas: '500 Megas', ideal: 'Streaming 4K simultáneo y videollamadas Zoom', precio: '$70.000' },
    { plan: 'Oferta Especial', megas: '600 Megas', ideal: 'Excelente equilibrio para toda la familia', precio: '$75.000' },
    { plan: 'Gamer Pro', megas: '700 Megas', ideal: 'Juegos online competitivos con baja latencia y streaming en vivo', precio: '$90.000' },
    { plan: 'Total Ultra', megas: '900 Megas', ideal: 'Pymes, oficinas y hogares inteligentes con más de 10 dispositivos', precio: '$110.000' },
  ];

  return (
    <section className="tabla-wrapper">
      <h2 className="titulo-seccion-general">Comparativa Detallada de Planes</h2>
      <table className="tabla-comparativa">
        <thead>
          <tr>
            <th>Plan</th>
            <th>Velocidad</th>
            <th>Ideal Para</th>
            <th>Precio Mensual</th>
            <th style={{ textAlign: 'center' }}>Acción</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={i}>
              <td style={{ fontWeight: 'bold', color: '#1e3a5f' }}>{f.plan}</td>
              <td>📶 {f.megas}</td>
              <td style={{ color: '#555555' }}>{f.ideal}</td>
              <td style={{ fontWeight: 'bold', color: '#4caf50' }}>{f.precio}</td>
              <td style={{ textAlign: 'center' }}>
                <button
                  className="btn-plan btn-comprar"
                  style={{ width: 'auto', padding: '6px 14px', fontSize: '12px', margin: 0, display: 'inline-block' }}
                  onClick={() => onSelectPlanByName(f.megas)}
                >
                  Contratar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
