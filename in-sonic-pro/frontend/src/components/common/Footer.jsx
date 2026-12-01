import React from 'react';

/**
 * Pie de Página Institucional - INTER-SONIC
 */
export default function Footer({ onNavigate }) {
  return (
    <footer className="app-footer">
      <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '20px', marginBottom: '20px' }}>
        <div style={{ textAlign: 'left' }}>
          <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#ffffff' }}>Inter Sonic</div>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#7ed957' }}>Proveedor de Servicios de Internet (ISP) - Fibra Óptica</p>
        </div>
        <div style={{ display: 'flex', gap: '15px' }}>
          <button onClick={() => onNavigate('catalogo')} style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', fontSize: '13px' }}>Catálogo</button>
          <button onClick={() => onNavigate('hogar')} style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', fontSize: '13px' }}>Internet Hogar</button>
          <button onClick={() => onNavigate('mantenimiento')} style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', fontSize: '13px' }}>Soporte Técnico</button>
          <button onClick={() => onNavigate('facturas')} style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', fontSize: '13px' }}>Mis Facturas</button>
        </div>
      </div>

      <p>Soporte | Mi Inter Sonic | Internet | Ayuda | Atención al cliente | Avisos legales (Habeas Data Ley 1581)</p>
      <p style={{ fontWeight: 'bold', color: '#7ed957' }}>📱 Central Telefónica: 34677089</p>

      <div className="footer-redes">
        <a href="https://facebook.com" target="_blank" rel="noreferrer">Facebook</a>
        <a href="https://instagram.com" target="_blank" rel="noreferrer">Instagram</a>
        <a href="https://wa.me/573001234567" target="_blank" rel="noreferrer">WhatsApp Oficial</a>
      </div>

      <div style={{ marginTop: '20px', fontSize: '12px', color: '#64748b' }}>
        © 2026 INTER-SONIC TELECOMUNICACIONES S.A.S. Todos los derechos reservados.
      </div>
    </footer>
  );
}
