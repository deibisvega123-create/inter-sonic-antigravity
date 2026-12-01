import React from 'react';

/**
 * Grilla de Planes del Catálogo con Botones 100% Funcionales
 */
export default function CatalogoPlanes({ planes, searchQuery, onSelectPlan, onOpenLlamar }) {
  const planesFiltrados = planes.filter((p) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.nombre.toLowerCase().includes(q) ||
      p.descripcion.toLowerCase().includes(q) ||
      p.precio_unitario.toString().includes(q)
    );
  });

  return (
    <section className="catalogo-planes-wrapper">
      <p className="titulo-seccion-general">
        Inter Sonic te trae red de buena calidad a las puertas de tu hogar
      </p>
      <p className="subtitulo-seccion">
        Selecciona tu plan ideal con velocidad simétrica y sin cláusula de permanencia.
      </p>

      {planesFiltrados.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
          No encontramos ningún plan que coincida con "<strong>{searchQuery}</strong>".
        </div>
      ) : (
        <div className="planes-grid">
          {planesFiltrados.map((plan) => {
            const esOferta = plan.codigo.includes('600') || plan.destacado;
            return (
              <div key={plan.id} className={`plan-card ${esOferta ? 'destacado' : ''}`}>
                {esOferta && <span className="tag-destacado">⭐ Más Popular</span>}
                <div className="plan-card-header">{plan.nombre}</div>
                <div className="plan-card-body">
                  <p className="info-vel">📶 {plan.descripcion}</p>
                  <div className="precio">
                    ${plan.precio_unitario.toLocaleString('es-CO')}
                    <span style={{ fontSize: '13px', fontWeight: 'normal', color: '#64748b' }}>
                      /Mes
                    </span>
                  </div>

                  <button
                    className="btn-plan btn-llamar"
                    onClick={() => onOpenLlamar(plan)}
                  >
                    📞 Llama ahora
                  </button>

                  <button
                    className="btn-plan btn-comprar"
                    onClick={() => onSelectPlan(plan)}
                  >
                    🛒 Compra en línea
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
