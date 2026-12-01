import React from 'react';

/**
 * Barra de Navegación Unificada - INTER-SONIC
 * @prop {function} onToggleUserPanel - Abre/cierra el panel lateral de usuario
 */
export default function Navbar({ activeTab, setActiveTab, searchQuery, setSearchQuery, onOpenAdmin, onToggleUserPanel }) {
  return (
    <header className="app-header">
      <div className="logo-container" onClick={() => setActiveTab('catalogo')}>
        <img
          src="/logo.jpg"
          alt="Logo Inter Sonic"
          style={{
            height: '46px',
            width: 'auto',
            objectFit: 'contain',
            borderRadius: '8px',
          }}
        />
        <div>
          <span className="logo-texto">Inter Sonic</span>
          <span className="logo-sub">Internet Fibra Óptica</span>
        </div>
      </div>

      <nav className="main-nav">
        <button
          className={activeTab === 'catalogo' ? 'active' : ''}
          onClick={() => setActiveTab('catalogo')}
        >
          Catálogo
        </button>

        <button
          onClick={onToggleUserPanel}
          title="Acceder a Mi Cuenta"
        >
          Mi Cuenta
        </button>

        <button
          className={activeTab === 'hogar' ? 'active' : ''}
          onClick={() => setActiveTab('hogar')}
        >
          Internet Hogar
        </button>

        <button
          className={activeTab === 'crear_cuenta' ? 'active' : ''}
          onClick={() => setActiveTab('crear_cuenta')}
        >
          Crear Cuentas
        </button>

        <button
          className={activeTab === 'mantenimiento' ? 'active' : ''}
          onClick={() => setActiveTab('mantenimiento')}
        >
          Soporte y Fallas
        </button>
      </nav>

      <div className="header-actions">
        <div className="buscador-wrapper">
          <input
            type="text"
            placeholder="¿Qué plan buscas? (ej. 600M)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <button
          className="btn-admin-header"
          onClick={onOpenAdmin}
          title="Acceso para Administradores de INTER-SONIC"
        >
          🔐 Administrador
        </button>
      </div>
    </header>
  );
}
