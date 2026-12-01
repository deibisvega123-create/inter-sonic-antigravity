import React, { useState, useEffect } from 'react';
import './assets/styles/main.css';

// Componentes del Ecosistema IN-SONIC (Carpetas organizadas)
import Navbar from './components/common/Navbar';
import Footer from './components/common/Footer';
import ModalContratar from './components/common/ModalContratar';
import ModalLlamar from './components/common/ModalLlamar';

import BannerOferta from './components/catalogo/BannerOferta';
import CatalogoPlanes from './components/catalogo/CatalogoPlanes';
import Beneficios from './components/catalogo/Beneficios';
import TablaComparativa from './components/catalogo/TablaComparativa';
import FAQ from './components/catalogo/FAQ';
import Contacto from './components/catalogo/Contacto';
import SeccionMantenimiento from './components/catalogo/SeccionMantenimiento';

import CrearCuentas from './components/cuentas/CrearCuentas';
import SeccionFacturas from './components/facturacion/SeccionFacturas';
import SeccionAdmin from './components/admin/SeccionAdmin';
import PanelUsuario from './components/cuentas/PanelUsuario';

import { apiService } from './services/api.service';

/**
 * Aplicación Principal IN-SONIC
 * Desplegada por defecto desde la plantilla oficial de Catálogo
 * Integra el módulo oficial de "Crear cuentas" (RF-01 y RNF-16)
 */
export default function App() {
  // Pestaña activa ('catalogo', 'hogar', 'crear_cuenta', 'mantenimiento', 'facturas')
  const [activeTab, setActiveTab] = useState('catalogo');
  const [searchQuery, setSearchQuery] = useState('');

  // Modales interactivos
  const [modalContratarPlan, setModalContratarPlan] = useState(null);
  const [modalLlamarPlan, setModalLlamarPlan] = useState(null);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showUserPanel, setShowUserPanel] = useState(false);

  // Lista de planes
  const [planes, setPlanes] = useState([]);

  useEffect(() => {
    // Cargar catálogo de planes desde la API local o datos oficiales
    const fetchPlanes = async () => {
      const data = await apiService.getPlanes();
      setPlanes(data);
    };
    fetchPlanes();
  }, []);

  // Bloquear el scroll del body principal mientras esté abierto el Portal de Admin o Usuario
  // para evitar barras de desplazamiento duplicadas o inactivas
  useEffect(() => {
    const portalAbierto = showAdminModal || showUserPanel;
    document.body.style.overflow = portalAbierto ? 'hidden' : '';
    document.documentElement.style.overflow = portalAbierto ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, [showAdminModal, showUserPanel]);

  const handleSelectPlan = (plan) => {
    setModalContratarPlan(plan);
  };

  const handleSelectPlanByName = (megasTexto) => {
    const encontrado = planes.find((p) => p.nombre.toLowerCase().includes(megasTexto.toLowerCase()));
    if (encontrado) {
      setModalContratarPlan(encontrado);
    } else {
      setModalContratarPlan({ nombre: megasTexto, precio: 75000, velocidad: megasTexto });
    }
  };

  const handleOpenLlamar = (plan) => {
    setModalLlamarPlan(plan || { nombre: 'Inter Sonic Fibra' });
  };

  return (
    <div className="in-sonic-app">
      {/* 1. BARRA DE NAVEGACIÓN SUPERIOR */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onOpenAdmin={() => setShowAdminModal(true)}
        onToggleUserPanel={() => setShowUserPanel(true)}
      />

      {/* 2. VISTAS SEGÚN NAVEGACIÓN ACTIVA */}
      {activeTab === 'catalogo' && (
        <main>
          {/* Banner de Oferta Destacada */}
          <BannerOferta onSelectPlan={handleSelectPlan} />

          {/* Catálogo de Planes con Búsqueda en Vivo */}
          <CatalogoPlanes
            planes={planes}
            searchQuery={searchQuery}
            onSelectPlan={handleSelectPlan}
            onOpenLlamar={handleOpenLlamar}
          />

          {/* Beneficios de la Fibra Óptica */}
          <Beneficios />

          {/* Tabla Comparativa de Planes */}
          <TablaComparativa onSelectPlanByName={handleSelectPlanByName} />

          {/* Preguntas Frecuentes (Acordeones Interactivos) */}
          <FAQ />

          {/* Formulario de Contacto y Solicitud */}
          <Contacto preselectedPlan={modalContratarPlan ? modalContratarPlan.nombre : null} />
        </main>
      )}

      {activeTab === 'hogar' && (
        <main style={{ padding: '20px 0' }}>
          <div className="banner" style={{ padding: '30px 20px' }}>
            <h1>Internet Fibra Óptica para el Hogar</h1>
            <p>Conecta a toda tu familia con la red más estable y de mayor cobertura.</p>
          </div>
          <CatalogoPlanes
            planes={planes}
            searchQuery={searchQuery}
            onSelectPlan={handleSelectPlan}
            onOpenLlamar={handleOpenLlamar}
          />
          <Beneficios />
          <Contacto preselectedPlan="Plan Hogar 500 Megas" />
        </main>
      )}

      {activeTab === 'crear_cuenta' && (
        <main>
          <CrearCuentas onAccountCreated={() => {}} />
        </main>
      )}

      {activeTab === 'mantenimiento' && (
        <main>
          <SeccionMantenimiento />
        </main>
      )}

      {activeTab === 'facturas' && (
        <main>
          <SeccionFacturas />
        </main>
      )}

      {/* 3. BOTÓN FLOTANTE DE WHATSAPP OFICIAL */}
      <button
        className="whatsapp-flotante"
        title="Chatear con soporte de Inter Sonic por WhatsApp"
        onClick={() => handleOpenLlamar({ nombre: 'Soporte y Ventas WhatsApp' })}
      >
        💬
      </button>

      {/* 4. MODALES ACTIVOS */}
      {modalContratarPlan && (
        <ModalContratar
          plan={modalContratarPlan}
          onClose={() => setModalContratarPlan(null)}
          onSuccess={() => {}}
        />
      )}

      {modalLlamarPlan && (
        <ModalLlamar
          plan={modalLlamarPlan}
          onClose={() => setModalLlamarPlan(null)}
        />
      )}

      {showAdminModal && (
        <SeccionAdmin
          onClose={() => setShowAdminModal(false)}
        />
      )}

      {/* Panel completo de Usuario (Página Completa con Login) */}
      <PanelUsuario
        isOpen={showUserPanel}
        onClose={() => setShowUserPanel(false)}
        onNavigateToRegister={() => {
          setShowUserPanel(false);
          setActiveTab('crear_cuenta');
        }}
      />

      {/* 5. PIE DE PÁGINA */}
      <Footer onNavigate={(tab) => setActiveTab(tab)} />
    </div>
  );
}
