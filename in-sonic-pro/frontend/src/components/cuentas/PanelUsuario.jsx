import React, { useState, useEffect } from 'react';
import { apiService } from '../../services/api.service';
import { authService } from '../../services/auth.service';
import DetalleFacturaModal from '../facturacion/DetalleFacturaModal';

/**
 * =============================================================================
 * PÁGINA COMPLETA: PORTAL DE USUARIO / CLIENTES INTER-SONIC
 * =============================================================================
 * Implementa:
 * 1. Acceso mediante LOGIN exclusivo para usuarios/clientes (igual que en administración)
 * 2. Visualización en PÁGINA COMPLETA (no un drawer lateral)
 * 3. 3 Botones/Módulos Principales:
 *    - "Mis facturas": Consulta de facturas del usuario, estados y PDF oficial.
 *    - "Mis planes": Planes, ofertas y servicios administrados por la empresa.
 *    - "Pagar": Pasarela con Código QR Nequi de la empresa y confirmación inmediata.
 * 4. Módulo "Datos de mi Cuenta" e información del suscriptor.
 * =============================================================================
 */
export default function PanelUsuario({ isOpen, onClose, onNavigateToRegister }) {
  // Estado de Sesión del Usuario
  const [session, setSession] = useState(null);
  const [usuarioActivo, setUsuarioActivo] = useState(null);

  // Formulario de Login del Usuario
  const [emailOrDoc, setEmailOrDoc] = useState('');
  const [password, setPassword] = useState('');
  const [loadingLogin, setLoadingLogin] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Sección activa dentro del portal: 'facturas' | 'planes' | 'pagar' | 'usuario'
  const [seccion, setSeccion] = useState('facturas');

  // Datos del suscriptor
  const [facturasUsuario, setFacturasUsuario] = useState([]);
  const [planesEmpresa, setPlanesEmpresa] = useState([]);
  const [loadingFacturas, setLoadingFacturas] = useState(false);
  const [loadingPlanes, setLoadingPlanes] = useState(false);

  // Modal de detalle de factura
  const [facturaSeleccionada, setFacturaSeleccionada] = useState(null);

  // Formulario de Pago QR Nequi
  const [facturaAPagar, setFacturaAPagar] = useState('');
  const [referenciaNequi, setReferenciaNequi] = useState('');
  const [procesandoPagoNequi, setProcesandoPagoNequi] = useState(false);
  const [pagoExitosoMsg, setPagoExitosoMsg] = useState('');

  // Estados exclusivos para Visitantes / Usuarios Generales
  const [solicitudTipo, setSolicitudTipo] = useState('admision_cliente');
  const [solicitudAsunto, setSolicitudAsunto] = useState('Solicitud de Admisión como Cliente Titular');
  const [solicitudMensaje, setSolicitudMensaje] = useState('');
  const [enviandoSolicitud, setEnviandoSolicitud] = useState(false);
  const [solicitudExito, setSolicitudExito] = useState('');

  // Verificar si ya existe una sesión de usuario guardada al abrir
  useEffect(() => {
    if (isOpen) {
      checkExistingSession();
      cargarPlanes();
    }
  }, [isOpen]);

  const checkExistingSession = async () => {
    try {
      const s = await authService.getSession();
      if (s.success && (s.profile?.rol === 'usuario' || s.profile?.rango === 'visitante' || s.profile?.rango === 'cliente')) {
        setSession(s.session);
        setUsuarioActivo(s.profile);
        if ((s.profile.rango || 'visitante') === 'visitante') {
          setSeccion('servicios_basicos');
        } else {
          setSeccion('facturas');
          cargarFacturas(s.profile.documento || s.profile.numero_documento);
        }
      }
    } catch (e) {
      console.error('Error al verificar sesión de usuario:', e);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!emailOrDoc.trim() || !password) {
      setLoginError('Por favor ingresa tu correo o número de cédula y tu contraseña.');
      return;
    }

    setLoadingLogin(true);
    setLoginError('');

    try {
      const res = await authService.login(emailOrDoc.trim(), password);
      setLoadingLogin(false);

      if (res.success && res.data) {
        const prof = res.data.profile;
        setSession(res.data.session);
        setUsuarioActivo(prof);
        setPassword('');
        if ((prof.rango || 'visitante') === 'visitante') {
          setSeccion('servicios_basicos');
        } else {
          setSeccion('facturas');
          cargarFacturas(prof.documento || prof.numero_documento);
        }
      } else {
        setLoginError(res.error || 'Credenciales inválidas. Verifica tu documento/correo o regístrate en Crear Cuentas.');
      }
    } catch (err) {
      setLoadingLogin(false);
      setLoginError('Error de conexión con el servidor: ' + err.message);
    }
  };

  const handleCrearSolicitudBasica = async (e) => {
    e.preventDefault();
    if (!solicitudMensaje.trim()) {
      alert('Por favor escribe el detalle o mensaje de tu solicitud.');
      return;
    }
    setEnviandoSolicitud(true);
    setSolicitudExito('');
    try {
      const res = await apiService.crearSolicitud({
        usuario_id: usuarioActivo.id,
        tipo_solicitud: solicitudTipo,
        asunto: solicitudAsunto,
        mensaje: solicitudMensaje.trim(),
      });
      setEnviandoSolicitud(false);
      if (res.success) {
        setSolicitudExito('¡Tu solicitud ha sido radicada con éxito! Aparecerá en la pestaña de Admisiones del Administrador para su aprobación.');
        setSolicitudMensaje('');
      } else {
        alert('Error: ' + res.error);
      }
    } catch (err) {
      setEnviandoSolicitud(false);
      alert('Error de conexión: ' + err.message);
    }
  };

  const handleLogout = async () => {
    await authService.logout();
    setSession(null);
    setUsuarioActivo(null);
    setFacturasUsuario([]);
    setEmailOrDoc('');
    setPassword('');
    setLoginError('');
  };

  const cargarPlanes = async () => {
    setLoadingPlanes(true);
    try {
      const data = await apiService.getPlanes();
      setPlanesEmpresa(data);
    } catch (e) {
      console.error('Error al cargar planes:', e);
    } finally {
      setLoadingPlanes(false);
    }
  };

  const cargarFacturas = async (documento) => {
    if (!documento) return;
    setLoadingFacturas(true);
    try {
      const res = await apiService.consultarFacturasPorDocumento(documento);
      setLoadingFacturas(false);
      if (res.success) {
        setFacturasUsuario(res.facturas || []);
        if (res.facturas && res.facturas.length > 0) {
          const pendiente = res.facturas.find((f) => f.estado === 'pendiente_por_pagar');
          if (pendiente) setFacturaAPagar(pendiente.id);
        }
      }
    } catch (e) {
      setLoadingFacturas(false);
      console.error('Error al cargar facturas:', e);
    }
  };

  const handleConfirmarPagoNequi = async (e) => {
    e.preventDefault();
    if (!facturaAPagar) {
      alert('Selecciona una factura pendiente para pagar.');
      return;
    }
    if (!referenciaNequi || !referenciaNequi.trim()) {
      alert('Ingresa el número de comprobante o referencia de Nequi.');
      return;
    }

    const fac = facturasUsuario.find((f) => String(f.id) === String(facturaAPagar));
    if (!fac) return;

    setProcesandoPagoNequi(true);
    try {
      const res = await apiService.registrarPago(fac.id, {
        medio_pago_id: 2, // Nequi
        valor: fac.total,
        referencia: 'NEQUI-' + referenciaNequi.trim(),
        registrado_por: usuarioActivo ? usuarioActivo.id : 'usr-web',
      });
      setProcesandoPagoNequi(false);

      if (res.success) {
        setPagoExitosoMsg(`¡Pago de $${Number(fac.total).toLocaleString('es-CO')} registrado con éxito en Nequi! La factura ${fac.numero_completo} ahora está PAGADA.`);
        setReferenciaNequi('');
        cargarFacturas(usuarioActivo.documento || usuarioActivo.numero_documento);
      } else {
        alert('Error al registrar pago Nequi: ' + (res.error || 'Verifica los datos'));
      }
    } catch (err) {
      setProcesandoPagoNequi(false);
      alert('Error de conexión: ' + err.message);
    }
  };

  if (!isOpen) return null;

  const nombreMostrar = usuarioActivo?.nombres
    ? usuarioActivo.nombres.charAt(0).toUpperCase() + usuarioActivo.nombres.slice(1)
    : 'Suscriptor';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        backgroundColor: '#26214d',
        color: '#ffffff',
        zIndex: 99999,
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
        overflowX: 'hidden',
      }}
    >
      {/* =====================================================================
          CABECERA SUPERIOR DE LA PÁGINA COMPLETA
          ===================================================================== */}
      <header
        style={{
          backgroundColor: '#1b173a',
          borderBottom: '2px solid rgba(0, 255, 102, 0.25)',
          padding: '14px 28px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
          position: 'sticky',
          top: 0,
          zIndex: 20,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <img
            src="/logo.jpg"
            alt="Logo INTER-SONIC"
            style={{
              height: '42px',
              width: 'auto',
              objectFit: 'contain',
              borderRadius: '8px',
            }}
          />
          <div>
            <h1 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold', color: '#ffffff' }}>
              Portal de Usuarios INTER-SONIC
            </h1>
            <span style={{ fontSize: '11px', color: '#00ff66', fontWeight: '600' }}>
              Autogestión de Cuenta • Facturas • Planes y Pagos Nequi
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {session && (
            <button
              onClick={handleLogout}
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.15)',
                color: '#f87171',
                border: '1px solid #f87171',
                borderRadius: '8px',
                padding: '8px 14px',
                fontSize: '13px',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              🚪 Cerrar Sesión
            </button>
          )}

          <button
            onClick={onClose}
            title="Volver al Catálogo y Página Principal"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.12)',
              color: '#ffffff',
              border: '1px solid rgba(255, 255, 255, 0.25)',
              borderRadius: '8px',
              padding: '8px 16px',
              fontSize: '13px',
              fontWeight: 'bold',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            ✕ Volver al Catálogo
          </button>
        </div>
      </header>

      {/* =====================================================================
          CASO 1: USUARIO NO AUTENTICADO -> MOSTRAR PÁGINA COMPLETA DE LOGIN
          ===================================================================== */}
      {!session ? (
        <main
          style={{
            flex: '1 0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '30px 20px',
            backgroundColor: '#26214d',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '460px',
              backgroundColor: '#322b64',
              borderRadius: '16px',
              padding: '34px 28px',
              boxShadow: '0 12px 40px rgba(0,0,0,0.5)',
              border: '1px solid rgba(0, 255, 102, 0.3)',
            }}
          >
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  margin: '0 auto 12px',
                  borderRadius: '16px',
                  backgroundColor: 'rgba(0, 255, 102, 0.15)',
                  border: '2px solid #00ff66',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '30px',
                }}
              >
                🔐
              </div>
              <h2 style={{ fontSize: '24px', fontWeight: 'bold', color: '#ffffff', margin: '0 0 6px' }}>
                Iniciar Sesión de Usuario
              </h2>
              <p style={{ fontSize: '13px', color: '#cbd5e1', margin: 0 }}>
                Accede a tu cuenta para consultar tus facturas, planes activos y pagar tu servicio.
              </p>
            </div>

            {loginError && (
              <div
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.2)',
                  border: '1px solid #f87171',
                  color: '#fca5a5',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  fontSize: '13px',
                  marginBottom: '18px',
                  lineHeight: '1.4',
                }}
              >
                ⚠️ {loginError}
              </div>
            )}

            <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold', color: '#00ff66', marginBottom: '6px' }}>
                  Correo Electrónico o Número de Cédula
                </label>
                <input
                  type="text"
                  required
                  placeholder="ej: janner@gmail.com o 1020304050"
                  value={emailOrDoc}
                  onChange={(e) => setEmailOrDoc(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.3)',
                    backgroundColor: 'rgba(0, 0, 0, 0.25)',
                    color: '#ffffff',
                    fontSize: '14px',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold', color: '#00ff66', marginBottom: '6px' }}>
                  Contraseña de Acceso
                </label>
                <input
                  type="password"
                  required
                  placeholder="Tu contraseña registrada"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.3)',
                    backgroundColor: 'rgba(0, 0, 0, 0.25)',
                    color: '#ffffff',
                    fontSize: '14px',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
                  <button
                    type="button"
                    onClick={() => alert('ℹ️ ¿Olvidaste tu contraseña o tu cuenta fue bloqueada por intentos fallidos?\n\nComunícate con el área de soporte o administración de INTER-SONIC (arieta.h@gmail.com).\nEl administrador verificará tu número de cédula y te asignará una nueva contraseña temporal mediante el panel administrativo, la cual llegará automáticamente a tu correo.')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#93c5fd',
                      fontSize: '12px',
                      cursor: 'pointer',
                      textDecoration: 'underline',
                      padding: 0,
                    }}
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loadingLogin}
                style={{
                  marginTop: '8px',
                  padding: '13px',
                  backgroundColor: '#00ff66',
                  color: '#1b173a',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '15px',
                  fontWeight: 'bold',
                  cursor: loadingLogin ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 15px rgba(0, 255, 102, 0.35)',
                  transition: 'all 0.2s ease',
                }}
              >
                {loadingLogin ? 'Validando Credenciales...' : 'Ingresar al Portal de Usuario'}
              </button>
            </form>

            <div style={{ marginTop: '22px', paddingTop: '18px', borderTop: '1px solid rgba(255, 255, 255, 0.15)', textAlign: 'center' }}>
              <p style={{ fontSize: '13px', color: '#cbd5e1', margin: '0 0 10px' }}>
                ¿Aún no tienes cuenta registrada con nosotros?
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onNavigateToRegister) onNavigateToRegister();
                }}
                style={{
                  backgroundColor: 'transparent',
                  color: '#00ff66',
                  border: '1px solid #00ff66',
                  borderRadius: '8px',
                  padding: '8px 18px',
                  fontSize: '13px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                }}
              >
                👤 Crear Cuenta Nueva (Clientes)
              </button>
            </div>
          </div>
        </main>
      ) : (
        /* =====================================================================
            CASO 2: USUARIO AUTENTICADO -> MOSTRAR PÁGINA COMPLETA DEL PORTAL
            ===================================================================== */
        <main
          style={{
            flex: 1,
            maxWidth: '1280px',
            width: '100%',
            margin: '0 auto',
            padding: '24px 24px 50px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
          }}
        >
          {/* Banner de Bienvenida y Datos del Suscriptor (Estilo Hola Janner :)) */}
          <section
            style={{
              backgroundColor: '#322b64',
              borderRadius: '16px',
              padding: '22px 28px',
              border: '1px solid rgba(0, 255, 102, 0.35)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '16px',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                <h2 style={{ fontSize: '30px', fontWeight: 'bold', margin: 0, color: '#ffffff' }}>
                  Hola {nombreMostrar} :)
                </h2>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 'bold',
                    padding: '3px 10px',
                    borderRadius: '12px',
                    backgroundColor: (usuarioActivo?.rango || 'visitante') === 'visitante' ? '#f59e0b' : '#00ff66',
                    color: '#1b173a',
                    textTransform: 'uppercase',
                  }}
                >
                  {(usuarioActivo?.rango || 'visitante') === 'visitante' ? '👁️ Rango: Visitante' : '👤 Cliente Titular'}
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '13px', color: '#cbd5e1' }}>
                <span><strong>Cédula:</strong> {usuarioActivo.documento || usuarioActivo.numero_documento}</span>
                <span>•</span>
                <span><strong>Correo:</strong> {usuarioActivo.correo}</span>
                <span>•</span>
                <span><strong>Estrato:</strong> {usuarioActivo.estrato || 3}</span>
                <span>•</span>
                <span style={{ color: (usuarioActivo?.rango || 'visitante') === 'visitante' ? '#f59e0b' : '#00ff66', fontWeight: 'bold' }}>
                  ● {(usuarioActivo?.rango || 'visitante') === 'visitante' ? 'En Proceso de Admisión' : 'Servicio Activo'}
                </span>
              </div>
            </div>

            {/* Selector de Opciones según Rango del Usuario */}
            {(usuarioActivo?.rango || 'visitante') === 'visitante' ? (
              /* Opciones Restringidas para Visitante (Requerimiento 3) */
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <button
                  onClick={() => setSeccion('servicios_basicos')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '11px 18px',
                    borderRadius: '10px',
                    border: seccion === 'servicios_basicos' ? '2px solid #00ff66' : '1px solid rgba(255, 255, 255, 0.2)',
                    backgroundColor: seccion === 'servicios_basicos' ? '#00ff66' : 'rgba(255, 255, 255, 0.08)',
                    color: seccion === 'servicios_basicos' ? '#1b173a' : '#ffffff',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <span>🛠️</span>
                  <span>Pedir Servicios Básicos</span>
                </button>

                <button
                  onClick={() => setSeccion('contacto')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '11px 18px',
                    borderRadius: '10px',
                    border: seccion === 'contacto' ? '2px solid #00ff66' : '1px solid rgba(255, 255, 255, 0.2)',
                    backgroundColor: seccion === 'contacto' ? '#00ff66' : 'rgba(255, 255, 255, 0.08)',
                    color: seccion === 'contacto' ? '#1b173a' : '#ffffff',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <span>📞</span>
                  <span>Contactar con la Empresa</span>
                </button>

                <button
                  onClick={() => setSeccion('usuario')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '11px 18px',
                    borderRadius: '10px',
                    border: seccion === 'usuario' ? '2px solid #00ff66' : '1px solid rgba(255, 255, 255, 0.2)',
                    backgroundColor: seccion === 'usuario' ? '#00ff66' : 'rgba(255, 255, 255, 0.08)',
                    color: seccion === 'usuario' ? '#1b173a' : '#ffffff',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <span>👤</span>
                  <span>Datos de mi Cuenta</span>
                </button>
              </div>
            ) : (
              /* Opciones Completas para Cliente Titular */
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <button
                  onClick={() => setSeccion('facturas')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '11px 18px',
                    borderRadius: '10px',
                    border: seccion === 'facturas' ? '2px solid #00ff66' : '1px solid rgba(255, 255, 255, 0.2)',
                    backgroundColor: seccion === 'facturas' ? '#00ff66' : 'rgba(255, 255, 255, 0.08)',
                    color: seccion === 'facturas' ? '#1b173a' : '#ffffff',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <span>🧾</span>
                  <span>Mis Facturas</span>
                </button>

                <button
                  onClick={() => {
                    cargarPlanes();
                    setSeccion('planes');
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '11px 18px',
                    borderRadius: '10px',
                    border: seccion === 'planes' ? '2px solid #00ff66' : '1px solid rgba(255, 255, 255, 0.2)',
                    backgroundColor: seccion === 'planes' ? '#00ff66' : 'rgba(255, 255, 255, 0.08)',
                    color: seccion === 'planes' ? '#1b173a' : '#ffffff',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <span>📡</span>
                  <span>Planes</span>
                </button>

                <button
                  onClick={() => setSeccion('pagar')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '11px 18px',
                    borderRadius: '10px',
                    border: seccion === 'pagar' ? '2px solid #00ff66' : '1px solid rgba(255, 255, 255, 0.2)',
                    backgroundColor: seccion === 'pagar' ? '#00ff66' : 'rgba(255, 255, 255, 0.08)',
                    color: seccion === 'pagar' ? '#1b173a' : '#ffffff',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <span>💳</span>
                  <span>Pagar (Código QR Nequi)</span>
                </button>

                <button
                  onClick={() => setSeccion('usuario')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '11px 18px',
                    borderRadius: '10px',
                    border: seccion === 'usuario' ? '2px solid #00ff66' : '1px solid rgba(255, 255, 255, 0.2)',
                    backgroundColor: seccion === 'usuario' ? '#00ff66' : 'rgba(255, 255, 255, 0.08)',
                    color: seccion === 'usuario' ? '#1b173a' : '#ffffff',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <span>👤</span>
                  <span>Datos de mi Cuenta</span>
                </button>
              </div>
            )}
          </section>

          {/* ===================================================================
              VISTA EXCLUSIVA VISITANTE: SERVICIOS BÁSICOS (REQUERIMIENTO 3)
              =================================================================== */}
          {seccion === 'servicios_basicos' && (
            <div
              style={{
                backgroundColor: '#322b64',
                borderRadius: '16px',
                padding: '24px 28px',
                border: '1px solid rgba(0, 255, 102, 0.25)',
              }}
            >
              <div style={{ marginBottom: '20px' }}>
                <span style={{ fontSize: '12px', color: '#f59e0b', fontWeight: 'bold', textTransform: 'uppercase' }}>
                  Portal de Servicios Básicos para Visitantes
                </span>
                <h3 style={{ margin: '4px 0 6px', fontSize: '22px', color: '#00ff66' }}>
                  🛠️ Solicitar Servicios Básicos y Trámite de Admisión
                </h3>
                <p style={{ margin: 0, fontSize: '13px', color: '#cbd5e1', lineHeight: '1.4' }}>
                  Como usuario general o visitante, puedes radicar solicitudes de servicios básicos directamente
                  a nuestro equipo administrativo. Todas las peticiones son evaluadas en la pestaña de Admisiones del Administrador.
                </p>
              </div>

              {solicitudExito && (
                <div style={{ backgroundColor: 'rgba(0, 255, 102, 0.15)', border: '1px solid #00ff66', color: '#00ff66', padding: '14px', borderRadius: '10px', marginBottom: '20px', fontSize: '14px' }}>
                  <strong>✅ Solicitud Registrada:</strong> {solicitudExito}
                </div>
              )}

              {/* Tarjetas de Selección Rápida */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginBottom: '24px' }}>
                <div
                  onClick={() => {
                    setSolicitudTipo('admision_cliente');
                    setSolicitudAsunto('Solicitud de Admisión como Cliente Titular');
                  }}
                  style={{
                    backgroundColor: solicitudTipo === 'admision_cliente' ? 'rgba(0, 255, 102, 0.12)' : 'rgba(0, 0, 0, 0.25)',
                    border: solicitudTipo === 'admision_cliente' ? '2px solid #00ff66' : '1px solid rgba(255, 255, 255, 0.15)',
                    padding: '18px',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <div style={{ fontSize: '24px', marginBottom: '8px' }}>📋</div>
                  <strong style={{ color: '#ffffff', fontSize: '15px', display: 'block', marginBottom: '4px' }}>
                    Admisión como Cliente Titular
                  </strong>
                  <span style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: '1.3', display: 'block' }}>
                    Postúlate para elevar tu rango a Cliente. Esto activará tu acceso a facturación y pagos Nequi.
                  </span>
                </div>

                <div
                  onClick={() => {
                    setSolicitudTipo('estudio_cobertura');
                    setSolicitudAsunto('Estudio de Cobertura y Factibilidad de Fibra Óptica');
                  }}
                  style={{
                    backgroundColor: solicitudTipo === 'estudio_cobertura' ? 'rgba(0, 255, 102, 0.12)' : 'rgba(0, 0, 0, 0.25)',
                    border: solicitudTipo === 'estudio_cobertura' ? '2px solid #00ff66' : '1px solid rgba(255, 255, 255, 0.15)',
                    padding: '18px',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <div style={{ fontSize: '24px', marginBottom: '8px' }}>📡</div>
                  <strong style={{ color: '#ffffff', fontSize: '15px', display: 'block', marginBottom: '4px' }}>
                    Estudio de Cobertura y Factibilidad
                  </strong>
                  <span style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: '1.3', display: 'block' }}>
                    Solicita una validación técnica del nodo de fibra óptica en la dirección de tu inmueble.
                  </span>
                </div>

                <div
                  onClick={() => {
                    setSolicitudTipo('visita_tecnica');
                    setSolicitudAsunto('Solicitud de Visita Técnica Básica');
                  }}
                  style={{
                    backgroundColor: solicitudTipo === 'visita_tecnica' ? 'rgba(0, 255, 102, 0.12)' : 'rgba(0, 0, 0, 0.25)',
                    border: solicitudTipo === 'visita_tecnica' ? '2px solid #00ff66' : '1px solid rgba(255, 255, 255, 0.15)',
                    padding: '18px',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <div style={{ fontSize: '24px', marginBottom: '8px' }}>🔧</div>
                  <strong style={{ color: '#ffffff', fontSize: '15px', display: 'block', marginBottom: '4px' }}>
                    Visita Técnica Básica
                  </strong>
                  <span style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: '1.3', display: 'block' }}>
                    Diagnóstico, inspección de cableado o asesoría sobre equipos de telecomunicaciones.
                  </span>
                </div>
              </div>

              {/* Formulario de Radicación */}
              <form onSubmit={handleCrearSolicitudBasica} style={{ backgroundColor: 'rgba(0, 0, 0, 0.2)', padding: '20px', borderRadius: '12px' }}>
                <h4 style={{ margin: '0 0 14px', color: '#00ff66', fontSize: '16px' }}>
                  Radicar Petición: {solicitudAsunto}
                </h4>

                <div style={{ marginBottom: '14px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', color: '#cbd5e1', marginBottom: '6px' }}>
                    Asunto de la Solicitud
                  </label>
                  <input
                    type="text"
                    required
                    value={solicitudAsunto}
                    onChange={(e) => setSolicitudAsunto(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      border: '1px solid rgba(255, 255, 255, 0.3)',
                      backgroundColor: '#1b173a',
                      color: '#ffffff',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', color: '#cbd5e1', marginBottom: '6px' }}>
                    Detalle o Mensaje para el Administrador *
                  </label>
                  <textarea
                    required
                    rows="4"
                    placeholder="Explica detalladamente tu solicitud, características de tu inmueble o el plan que te interesa adquirir..."
                    value={solicitudMensaje}
                    onChange={(e) => setSolicitudMensaje(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: '8px',
                      border: '1px solid rgba(255, 255, 255, 0.3)',
                      backgroundColor: '#1b173a',
                      color: '#ffffff',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box',
                      resize: 'vertical',
                    }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={enviandoSolicitud}
                  style={{
                    padding: '12px 24px',
                    backgroundColor: '#00ff66',
                    color: '#1b173a',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: 'bold',
                    fontSize: '14px',
                    cursor: enviandoSolicitud ? 'not-allowed' : 'pointer',
                    boxShadow: '0 4px 15px rgba(0, 255, 102, 0.35)',
                  }}
                >
                  {enviandoSolicitud ? 'Enviando Solicitud...' : '🚀 Enviar Solicitud a la Administración'}
                </button>
              </form>
            </div>
          )}

          {/* ===================================================================
              VISTA EXCLUSIVA VISITANTE: CONTACTAR CON LA EMPRESA (REQUERIMIENTO 3)
              =================================================================== */}
          {seccion === 'contacto' && (
            <div
              style={{
                backgroundColor: '#322b64',
                borderRadius: '16px',
                padding: '24px 28px',
                border: '1px solid rgba(0, 255, 102, 0.25)',
              }}
            >
              <div style={{ marginBottom: '20px' }}>
                <span style={{ fontSize: '12px', color: '#00ff66', fontWeight: 'bold', textTransform: 'uppercase' }}>
                  Canales Oficiales de Atención
                </span>
                <h3 style={{ margin: '4px 0 6px', fontSize: '22px', color: '#ffffff' }}>
                  📞 Contactar con INTER-SONIC TELECOMUNICACIONES
                </h3>
                <p style={{ margin: 0, fontSize: '13px', color: '#cbd5e1' }}>
                  Ponte en contacto con nuestro equipo comercial o de soporte técnico a través de nuestros canales directos.
                </p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
                {/* Canal Directo WhatsApp */}
                <div style={{ backgroundColor: 'rgba(0, 0, 0, 0.25)', padding: '22px', borderRadius: '12px', border: '1px solid rgba(34, 197, 94, 0.3)' }}>
                  <div style={{ fontSize: '30px', marginBottom: '8px' }}>💬</div>
                  <h4 style={{ margin: '0 0 8px', color: '#22c55e', fontSize: '18px' }}>
                    Atención por WhatsApp
                  </h4>
                  <p style={{ fontSize: '13px', color: '#cbd5e1', lineHeight: '1.4', marginBottom: '16px' }}>
                    Chatea en tiempo real con uno de nuestros asesores para recibir cotizaciones, soporte o información general.
                  </p>
                  <a
                    href="https://wa.me/573001234567?text=Hola,%20soy%20visitante%20en%20el%20portal%20IN-SONIC%20y%20deseo%20información%20sobre%20sus%20servicios"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '11px 18px',
                      backgroundColor: '#22c55e',
                      color: '#ffffff',
                      textDecoration: 'none',
                      borderRadius: '8px',
                      fontWeight: 'bold',
                      fontSize: '13px',
                    }}
                  >
                    <span>Abrir Chat de WhatsApp</span>
                    <span>➔</span>
                  </a>
                </div>

                {/* Información Corporativa Oficial */}
                <div style={{ backgroundColor: 'rgba(0, 0, 0, 0.25)', padding: '22px', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.15)' }}>
                  <div style={{ fontSize: '30px', marginBottom: '8px' }}>🏢</div>
                  <h4 style={{ margin: '0 0 10px', color: '#00ff66', fontSize: '18px' }}>
                    Información Institucional
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px', color: '#cbd5e1' }}>
                    <div>
                      <strong style={{ color: '#ffffff' }}>Horario de Atención:</strong>
                      <div>Lunes a viernes de 8:00 a. m. a 9:00 p. m. (Horario oficial SENA / Empresa)</div>
                    </div>
                    <div>
                      <strong style={{ color: '#ffffff' }}>Línea de Soporte Telefónico:</strong>
                      <div>+57 (605) 555-0199 / Móvil: 300 123 4567</div>
                    </div>
                    <div>
                      <strong style={{ color: '#ffffff' }}>Correo Electrónico de Contacto:</strong>
                      <div>contacto@inter-sonic.com</div>
                    </div>
                    <div>
                      <strong style={{ color: '#ffffff' }}>Sede Administrativa:</strong>
                      <div>Valledupar, Cesar - Colombia</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================
              VISTA 1: MIS FACTURAS (PÁGINA COMPLETA)
              =================================================================== */}
          {seccion === 'facturas' && (
            (usuarioActivo?.rango || 'visitante') === 'visitante' ? (
              <div style={{ backgroundColor: '#322b64', borderRadius: '16px', padding: '40px 20px', textAlign: 'center', border: '1px solid #f59e0b' }}>
                <div style={{ fontSize: '42px', marginBottom: '12px' }}>🔒</div>
                <h3 style={{ color: '#f59e0b', margin: '0 0 10px', fontSize: '20px' }}>Módulo Restringido a Clientes Titulares</h3>
                <p style={{ color: '#cbd5e1', maxWidth: '520px', margin: '0 auto 18px', fontSize: '14px', lineHeight: '1.4' }}>
                  Tu cuenta actualmente tiene rango de <strong>Visitante</strong>. El módulo de facturación y cobros se activa automáticamente una vez que el Administrador aprueba tu solicitud de admisión.
                </p>
                <button
                  onClick={() => setSeccion('servicios_basicos')}
                  style={{ padding: '11px 22px', backgroundColor: '#00ff66', color: '#1b173a', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}
                >
                  Ir a Solicitar Admisión como Cliente
                </button>
              </div>
            ) : (
            <div
              style={{
                backgroundColor: '#322b64',
                borderRadius: '16px',
                padding: '24px 28px',
                border: '1px solid rgba(255, 255, 255, 0.15)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '20px', color: '#00ff66' }}>🧾 Mis Facturas por Computador</h3>
                  <span style={{ fontSize: '12px', color: '#cbd5e1' }}>
                    Historial de facturación asociado a tu número de cédula: <strong>{usuarioActivo.documento || usuarioActivo.numero_documento}</strong>
                  </span>
                </div>
                <button
                  onClick={() => cargarFacturas(usuarioActivo.documento || usuarioActivo.numero_documento)}
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    border: '1px solid rgba(255, 255, 255, 0.25)',
                    color: '#ffffff',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  🔄 Actualizar Facturas
                </button>
              </div>

              {loadingFacturas ? (
                <div style={{ textAlign: 'center', padding: '50px 0', color: '#cbd5e1' }}>
                  Consultando facturas en la base de datos...
                </div>
              ) : facturasUsuario.length === 0 ? (
                <div
                  style={{
                    backgroundColor: 'rgba(0, 0, 0, 0.2)',
                    borderRadius: '12px',
                    padding: '30px',
                    textAlign: 'center',
                    color: '#cbd5e1',
                  }}
                >
                  <p style={{ fontSize: '16px', margin: '0 0 6px' }}>No tienes facturas emitidas a tu cédula por el momento.</p>
                  <span style={{ fontSize: '13px', color: '#94a3b8' }}>El administrador generará tu factura mensual en el ciclo correspondiente.</span>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                    <thead>
                      <tr style={{ backgroundColor: 'rgba(0,0,0,0.25)', borderBottom: '2px solid rgba(0, 255, 102, 0.3)', textAlign: 'left' }}>
                        <th style={{ padding: '12px 14px', color: '#00ff66' }}>Consecutivo</th>
                        <th style={{ padding: '12px 14px', color: '#00ff66' }}>Emisión</th>
                        <th style={{ padding: '12px 14px', color: '#00ff66' }}>Vencimiento</th>
                        <th style={{ padding: '12px 14px', color: '#00ff66' }}>Total Facturado</th>
                        <th style={{ padding: '12px 14px', color: '#00ff66' }}>Estado</th>
                        <th style={{ padding: '12px 14px', color: '#00ff66', textAlign: 'center' }}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {facturasUsuario.map((f) => {
                        const est = f.estado_calculado || f.estado;
                        const esPagada = est === 'pagada';
                        const esAnulada = est === 'anulada';
                        return (
                          <tr key={f.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}>
                            <td style={{ padding: '14px', fontWeight: 'bold', color: '#ffffff' }}>{f.numero_completo}</td>
                            <td style={{ padding: '14px', color: '#cbd5e1' }}>
                              {f.fecha_emision ? new Date(f.fecha_emision).toLocaleDateString('es-CO') : '-'}
                            </td>
                            <td style={{ padding: '14px', color: '#cbd5e1' }}>
                              {f.fecha_vencimiento ? new Date(f.fecha_vencimiento).toLocaleDateString('es-CO') : '-'}
                            </td>
                            <td style={{ padding: '14px', fontWeight: 'bold', color: '#00ff66', fontSize: '15px' }}>
                              ${Number(f.total).toLocaleString('es-CO')} COP
                            </td>
                            <td style={{ padding: '14px' }}>
                              <span
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 'bold',
                                  padding: '4px 10px',
                                  borderRadius: '12px',
                                  backgroundColor: esPagada ? '#dcfce7' : esAnulada ? '#fee2e2' : '#fef3c7',
                                  color: esPagada ? '#15803d' : esAnulada ? '#b91c1c' : '#b45309',
                                }}
                              >
                                {esPagada ? '✓ Pagada' : esAnulada ? '✕ Anulada' : '⏳ Pendiente'}
                              </span>
                            </td>
                            <td style={{ padding: '14px', textAlign: 'center' }}>
                              <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                                <button
                                  onClick={() => apiService.descargarFacturaPdf(f.id, f.numero_completo)}
                                  title="Descargar factura directamente en formato .PDF"
                                  style={{
                                    backgroundColor: '#0284c7',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: '6px',
                                    padding: '6px 12px',
                                    fontSize: '12px',
                                    cursor: 'pointer',
                                    fontWeight: 'bold',
                                  }}
                                >
                                  📥 Descargar PDF
                                </button>
                                <button
                                  onClick={() => setFacturaSeleccionada(f)}
                                  title="Ver detalle del comprobante"
                                  style={{
                                    backgroundColor: 'rgba(255, 255, 255, 0.15)',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: '6px',
                                    padding: '6px 12px',
                                    fontSize: '12px',
                                    cursor: 'pointer',
                                    fontWeight: 'bold',
                                  }}
                                >
                                  👁️ Ver
                                </button>
                                {!esPagada && !esAnulada && (
                                  <button
                                    onClick={() => {
                                      setFacturaAPagar(f.id);
                                      setSeccion('pagar');
                                    }}
                                    style={{
                                      backgroundColor: '#00ff66',
                                      color: '#1b173a',
                                      border: 'none',
                                      borderRadius: '6px',
                                      padding: '6px 12px',
                                      fontSize: '12px',
                                      fontWeight: 'bold',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    💳 Pagar con Nequi
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            )
          )}

          {/* ===================================================================
              VISTA 2: MIS PLANES (CATÁLOGO Y SERVICIOS DE LA EMPRESA)
              =================================================================== */}
          {seccion === 'planes' && (
            <div
              style={{
                backgroundColor: '#322b64',
                borderRadius: '16px',
                padding: '24px 28px',
                border: '1px solid rgba(255, 255, 255, 0.15)',
              }}
            >
              <div style={{ marginBottom: '20px' }}>
                <h3 style={{ margin: 0, fontSize: '20px', color: '#00ff66' }}>📡 Planes, Ofertas y Servicios INTER-SONIC</h3>
                <p style={{ fontSize: '13px', color: '#cbd5e1', margin: '4px 0 0' }}>
                  Consulta las ofertas y paquetes de fibra óptica disponibles. Puedes solicitar mejoras o soporte técnico directamente desde aquí.
                </p>
              </div>

              {loadingPlanes ? (
                <div style={{ textAlign: 'center', padding: '50px 0', color: '#cbd5e1' }}>Cargando catálogo...</div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
                  {planesEmpresa.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        backgroundColor: 'rgba(0, 0, 0, 0.25)',
                        borderRadius: '14px',
                        padding: '20px',
                        border: '1px solid rgba(0, 255, 102, 0.3)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <h4 style={{ margin: 0, fontSize: '18px', color: '#ffffff' }}>{p.nombre}</h4>
                          <span
                            style={{
                              backgroundColor: '#00ff66',
                              color: '#1b173a',
                              padding: '3px 10px',
                              borderRadius: '12px',
                              fontSize: '11px',
                              fontWeight: 'bold',
                            }}
                          >
                            {p.velocidad_mbps > 0 ? `${p.velocidad_mbps} Megas` : 'Servicio Especial'}
                          </span>
                        </div>
                        <p style={{ fontSize: '13px', color: '#cbd5e1', margin: '0 0 14px', lineHeight: '1.4' }}>
                          {p.descripcion}
                        </p>

                        {/* Información adicional destacada para el Plan de 600 Megas Oferta Especial */}
                        {(p.codigo === 'OFERTA-600M' || p.nombre?.includes('600')) && (
                          <div
                            style={{
                              backgroundColor: 'rgba(0, 255, 102, 0.06)',
                              border: '1px solid rgba(0, 255, 102, 0.28)',
                              borderRadius: '10px',
                              padding: '12px 14px',
                              margin: '10px 0 16px',
                              fontSize: '12px',
                              color: '#cbd5e1',
                              lineHeight: '1.5',
                            }}
                          >
                            <div
                              style={{
                                fontWeight: 'bold',
                                color: '#00ff66',
                                marginBottom: '8px',
                                fontSize: '11px',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                              }}
                            >
                              <span>✨</span>
                              <span>Información Adicional y Beneficios:</span>
                            </div>
                            <ul
                              style={{
                                margin: 0,
                                paddingLeft: '18px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '5px',
                              }}
                            >
                              <li>
                                <strong style={{ color: '#ffffff' }}>Equipamiento:</strong> Router WiFi 6 Gigabit Dual Band (2.4 GHz / 5 GHz) incluido en comodato.
                              </li>
                              <li>
                                <strong style={{ color: '#ffffff' }}>Tecnología:</strong> Fibra óptica 100% simétrica (600 Mbps subida y 600 Mbps bajada).
                              </li>
                              <li>
                                <strong style={{ color: '#ffffff' }}>Latencia:</strong> Ultra-baja (&lt;5 ms nacional), óptima para videollamadas 4K y gaming.
                              </li>
                              <li>
                                <strong style={{ color: '#ffffff' }}>Soporte Técnico:</strong> Atención prioritaria 24/7 y visitas de mantenimiento cubiertas.
                              </li>
                              <li>
                                <strong style={{ color: '#ffffff' }}>Condición:</strong> Sin cláusula de permanencia, flexibilidad total mes a mes.
                              </li>
                            </ul>
                          </div>
                        )}
                      </div>

                      <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.1)', paddingTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <span style={{ fontSize: '11px', color: '#a5b4fc', textTransform: 'uppercase', display: 'block' }}>Tarifa Mensual</span>
                          <span style={{ fontSize: '20px', fontWeight: 'bold', color: '#00ff66' }}>
                            ${Number(p.precio_unitario).toLocaleString('es-CO')}
                          </span>
                        </div>

                        <button
                          onClick={() => alert(`¡Solicitud enviada para ${p.nombre}! Un asesor de INTER-SONIC se comunicará al teléfono ${usuarioActivo.telefono || 'registrado en tu cuenta'}.`)}
                          style={{
                            backgroundColor: '#00ff66',
                            color: '#1b173a',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '9px 16px',
                            fontSize: '13px',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                          }}
                        >
                          Solicitar Plan
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ===================================================================
              VISTA 3: PAGAR (CÓDIGO QR NEQUI OFICIAL)
              =================================================================== */}
          {seccion === 'pagar' && (
            (usuarioActivo?.rango || 'visitante') === 'visitante' ? (
              <div style={{ backgroundColor: '#322b64', borderRadius: '16px', padding: '40px 20px', textAlign: 'center', border: '1px solid #f59e0b' }}>
                <div style={{ fontSize: '42px', marginBottom: '12px' }}>🔒</div>
                <h3 style={{ color: '#f59e0b', margin: '0 0 10px', fontSize: '20px' }}>Pasarela de Pago Restringida</h3>
                <p style={{ color: '#cbd5e1', maxWidth: '520px', margin: '0 auto 18px', fontSize: '14px', lineHeight: '1.4' }}>
                  Los pagos con QR Nequi aplican sobre facturas emitidas a <strong>Clientes Titulares</strong>. Tu cuenta de Visitante aún no cuenta con facturación activa.
                </p>
                <button
                  onClick={() => setSeccion('servicios_basicos')}
                  style={{ padding: '11px 22px', backgroundColor: '#00ff66', color: '#1b173a', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}
                >
                  Solicitar Admisión como Cliente
                </button>
              </div>
            ) : (
            <div
              style={{
                backgroundColor: '#322b64',
                borderRadius: '16px',
                padding: '24px 28px',
                border: '1px solid rgba(255, 255, 255, 0.15)',
              }}
            >
              <div style={{ marginBottom: '20px' }}>
                <h3 style={{ margin: 0, fontSize: '20px', color: '#00ff66' }}>📱 Pasarela de Pago Oficial - Nequi QR</h3>
                <p style={{ fontSize: '13px', color: '#cbd5e1', margin: '4px 0 0' }}>
                  Escanea el código QR oficial de la empresa desde tu aplicación móvil Nequi y registra tu número de comprobante para aplicar el pago al instante.
                </p>
              </div>

              {pagoExitosoMsg && (
                <div
                  style={{
                    backgroundColor: 'rgba(34, 197, 94, 0.2)',
                    border: '1px solid #22c55e',
                    color: '#86efac',
                    padding: '14px',
                    borderRadius: '10px',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    marginBottom: '20px',
                  }}
                >
                  ✓ {pagoExitosoMsg}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '28px', alignItems: 'start' }}>
                {/* Tarjeta del Código QR Nequi */}
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '16px',
                    padding: '24px',
                    textAlign: 'center',
                    color: '#1e293b',
                    boxShadow: '0 8px 30px rgba(0,0,0,0.3)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '10px' }}>
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        backgroundColor: '#200020',
                        borderRadius: '8px',
                        color: '#ff007f',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 'bold',
                        fontSize: '18px',
                      }}
                    >
                      N
                    </div>
                    <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#200020' }}>Nequi Colombia</span>
                  </div>

                  {/* Gráfico Vectorial de Código QR Nequi */}
                  <div
                    style={{
                      margin: '12px auto',
                      padding: '12px',
                      backgroundColor: '#ffffff',
                      border: '3px solid #200020',
                      borderRadius: '14px',
                      width: '210px',
                      height: '210px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <svg viewBox="0 0 100 100" width="190" height="190">
                      <rect x="0" y="0" width="100" height="100" fill="#ffffff" />
                      <rect x="5" y="5" width="25" height="25" fill="#200020" />
                      <rect x="9" y="9" width="17" height="17" fill="#ffffff" />
                      <rect x="13" y="13" width="9" height="9" fill="#ff007f" />

                      <rect x="70" y="5" width="25" height="25" fill="#200020" />
                      <rect x="74" y="9" width="17" height="17" fill="#ffffff" />
                      <rect x="78" y="13" width="9" height="9" fill="#ff007f" />

                      <rect x="5" y="70" width="25" height="25" fill="#200020" />
                      <rect x="9" y="74" width="17" height="17" fill="#ffffff" />
                      <rect x="13" y="78" width="9" height="9" fill="#ff007f" />

                      <rect x="35" y="10" width="6" height="6" fill="#200020" />
                      <rect x="45" y="10" width="8" height="6" fill="#200020" />
                      <rect x="57" y="10" width="6" height="6" fill="#200020" />

                      <rect x="35" y="20" width="10" height="6" fill="#ff007f" />
                      <rect x="50" y="20" width="12" height="6" fill="#200020" />

                      <rect x="10" y="35" width="6" height="10" fill="#200020" />
                      <rect x="20" y="40" width="8" height="8" fill="#ff007f" />
                      <rect x="35" y="35" width="30" height="30" fill="#200020" />
                      <rect x="40" y="40" width="20" height="20" fill="#ffffff" />
                      <text x="44" y="55" fontSize="14" fontWeight="bold" fill="#ff007f">N</text>

                      <rect x="70" y="35" width="8" height="6" fill="#200020" />
                      <rect x="82" y="35" width="10" height="6" fill="#ff007f" />
                      <rect x="75" y="45" width="15" height="10" fill="#200020" />

                      <rect x="35" y="70" width="12" height="8" fill="#200020" />
                      <rect x="52" y="70" width="8" height="12" fill="#ff007f" />
                      <rect x="65" y="75" width="25" height="6" fill="#200020" />
                      <rect x="40" y="85" width="15" height="8" fill="#200020" />
                      <rect x="60" y="85" width="20" height="8" fill="#ff007f" />
                    </svg>
                  </div>

                  <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#1e3a5f' }}>
                    INTER-SONIC TELECOMUNICACIONES S.A.S.
                  </div>
                  <div style={{ fontSize: '17px', fontWeight: 'bold', color: '#ff007f', margin: '4px 0' }}>
                    📲 Número Nequi: 312 456 7890
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>
                    NIT: 901.876.543-1 • Validación Inmediata
                  </div>
                </div>

                {/* Formulario de Confirmación del Pago */}
                <form
                  onSubmit={handleConfirmarPagoNequi}
                  style={{
                    backgroundColor: 'rgba(0, 0, 0, 0.25)',
                    padding: '24px',
                    borderRadius: '16px',
                    border: '1px solid rgba(0, 255, 102, 0.3)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                  }}
                >
                  <h4 style={{ margin: 0, fontSize: '16px', color: '#00ff66' }}>
                    Registrar Comprobante de Pago
                  </h4>

                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold', color: '#cbd5e1', marginBottom: '6px' }}>
                      Selecciona la Factura que Deseas Pagar:
                    </label>
                    <select
                      value={facturaAPagar}
                      onChange={(e) => setFacturaAPagar(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '11px',
                        borderRadius: '8px',
                        border: '1px solid rgba(255, 255, 255, 0.3)',
                        backgroundColor: '#1b173a',
                        color: '#ffffff',
                        fontSize: '14px',
                        outline: 'none',
                      }}
                      required
                    >
                      <option value="">-- Elige la factura pendiente --</option>
                      {facturasUsuario
                        .filter((f) => f.estado === 'pendiente_por_pagar')
                        .map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.numero_completo} - Total: ${Number(f.total).toLocaleString('es-CO')} COP
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold', color: '#cbd5e1', marginBottom: '6px' }}>
                      Número de Comprobante / Referencia Nequi:
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="ej: M1234567 o 987654"
                      value={referenciaNequi}
                      onChange={(e) => setReferenciaNequi(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: '8px',
                        border: '1px solid rgba(255, 255, 255, 0.3)',
                        backgroundColor: '#1b173a',
                        color: '#ffffff',
                        fontSize: '14px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                    <span style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px', display: 'block' }}>
                      Ingresa el código que aparece en tu comprobante de transferencia Nequi.
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={procesandoPagoNequi}
                    style={{
                      padding: '13px',
                      backgroundColor: '#00ff66',
                      color: '#1b173a',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: 'bold',
                      fontSize: '14px',
                      cursor: procesandoPagoNequi ? 'not-allowed' : 'pointer',
                      marginTop: '6px',
                      boxShadow: '0 4px 15px rgba(0, 255, 102, 0.35)',
                    }}
                  >
                    {procesandoPagoNequi ? 'Registrando en Base de Datos...' : '✓ Confirmar y Registrar Pago Nequi'}
                  </button>
                </form>
              </div>
            </div>
            )
          )}

          {/* ===================================================================
              VISTA 4: DATOS DE MI CUENTA (PERFIL DEL SUSCRIPTOR)
              =================================================================== */}
          {seccion === 'usuario' && (
            <div
              style={{
                backgroundColor: '#322b64',
                borderRadius: '16px',
                padding: '24px 28px',
                border: '1px solid rgba(255, 255, 255, 0.15)',
              }}
            >
              <h3 style={{ margin: '0 0 18px', fontSize: '20px', color: '#00ff66' }}>👤 Datos de mi Cuenta</h3>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
                <div style={{ backgroundColor: 'rgba(0, 0, 0, 0.25)', padding: '16px', borderRadius: '10px' }}>
                  <span style={{ fontSize: '11px', color: '#a5b4fc', textTransform: 'uppercase', fontWeight: 'bold' }}>Nombre Completo</span>
                  <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#ffffff', marginTop: '4px' }}>
                    {usuarioActivo.nombres} {usuarioActivo.apellidos}
                  </div>
                </div>

                <div style={{ backgroundColor: 'rgba(0, 0, 0, 0.25)', padding: '16px', borderRadius: '10px' }}>
                  <span style={{ fontSize: '11px', color: '#a5b4fc', textTransform: 'uppercase', fontWeight: 'bold' }}>Cédula / Documento</span>
                  <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#ffffff', marginTop: '4px' }}>
                    {usuarioActivo.documento || usuarioActivo.numero_documento}
                  </div>
                </div>

                <div style={{ backgroundColor: 'rgba(0, 0, 0, 0.25)', padding: '16px', borderRadius: '10px' }}>
                  <span style={{ fontSize: '11px', color: '#a5b4fc', textTransform: 'uppercase', fontWeight: 'bold' }}>Correo Electrónico</span>
                  <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#ffffff', marginTop: '4px' }}>
                    {usuarioActivo.correo}
                  </div>
                </div>

                <div style={{ backgroundColor: 'rgba(0, 0, 0, 0.25)', padding: '16px', borderRadius: '10px' }}>
                  <span style={{ fontSize: '11px', color: '#a5b4fc', textTransform: 'uppercase', fontWeight: 'bold' }}>Teléfono Móvil</span>
                  <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#ffffff', marginTop: '4px' }}>
                    {usuarioActivo.telefono || 'No registrado'}
                  </div>
                </div>

                <div style={{ backgroundColor: 'rgba(0, 0, 0, 0.25)', padding: '16px', borderRadius: '10px' }}>
                  <span style={{ fontSize: '11px', color: '#a5b4fc', textTransform: 'uppercase', fontWeight: 'bold' }}>Dirección de Instalación</span>
                  <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#ffffff', marginTop: '4px' }}>
                    {usuarioActivo.direccion || 'Calle 10 # 5-20'}
                  </div>
                </div>

                <div style={{ backgroundColor: 'rgba(0, 0, 0, 0.25)', padding: '16px', borderRadius: '10px' }}>
                  <span style={{ fontSize: '11px', color: '#a5b4fc', textTransform: 'uppercase', fontWeight: 'bold' }}>Estrato Socioeconómico</span>
                  <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#00ff66', marginTop: '4px' }}>
                    Estrato {usuarioActivo.estrato || 3}
                  </div>
                </div>

                <div style={{ backgroundColor: 'rgba(0, 0, 0, 0.25)', padding: '16px', borderRadius: '10px' }}>
                  <span style={{ fontSize: '11px', color: '#a5b4fc', textTransform: 'uppercase', fontWeight: 'bold' }}>Rango y Nivel de Acceso</span>
                  <div style={{ fontSize: '16px', fontWeight: 'bold', color: (usuarioActivo?.rango || 'visitante') === 'visitante' ? '#f59e0b' : '#00ff66', marginTop: '4px', textTransform: 'uppercase' }}>
                    {usuarioActivo?.rango || 'visitante'}
                    {(usuarioActivo?.rango || 'visitante') === 'visitante' && (
                      <span style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: 'normal', display: 'block', textTransform: 'none' }}>
                        (En trámite de admisión ante la administración)
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* Modal para ver / imprimir factura oficial en PDF */}
      {facturaSeleccionada && (
        <DetalleFacturaModal
          factura={facturaSeleccionada}
          onClose={() => setFacturaSeleccionada(null)}
        />
      )}
    </div>
  );
}
