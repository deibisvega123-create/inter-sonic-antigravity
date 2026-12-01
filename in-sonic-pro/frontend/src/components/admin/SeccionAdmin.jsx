import React, { useState, useEffect } from 'react';
import { authService } from '../../services/auth.service';
import { apiService } from '../../services/api.service';
import DetalleFacturaModal from '../facturacion/DetalleFacturaModal';

/**
 * =============================================================================
 * MÓDULO: PANEL DE ADMINISTRACIÓN GENERAL INTER-SONIC
 * =============================================================================
 * Implementa control de acceso, operaciones CRUD completas y ciclo contable:
 * - Autenticación con separación estricta de 'administradores' y 'usuarios'
 * - CRUD de Usuarios / Clientes (RF-01, RF-05, RF-06, RNF-16)
 * - CRUD de Administradores (RF-01, RF-05, RF-06)
 * - Facturación Electrónica con consecutivos atómicos (RF-08 a RF-17)
 * - Monitoreo y diagnóstico del motor relacional activo en tiempo real
 * =============================================================================
 */
export default function SeccionAdmin({ onClose }) {
  // Estado de Sesión
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loadingLogin, setLoadingLogin] = useState(false);
  const [loginError, setLoginError] = useState('');

  // 2FA y Seguridad (Regla 13)
  const [paso2fa, setPaso2fa] = useState(false);
  const [codigo2fa, setCodigo2fa] = useState('');
  const [devCodigo2fa, setDevCodigo2fa] = useState('');

  // Solicitudes de Visitantes y Bloqueos (Flujo A y Regla 5)
  const [solicitudesVisitantes, setSolicitudesVisitantes] = useState([]);
  const [bloqueosSeguridad, setBloqueosSeguridad] = useState([]);
  const [filtroSolicitudesVisitantes, setFiltroSolicitudesVisitantes] = useState('todas');
  const [modalRechazo, setModalRechazo] = useState(null);
  const [motivoRechazo, setMotivoRechazo] = useState('');
  const [mensajeAdmin, setMensajeAdmin] = useState('');

  // Sub-tabs principales del Panel
  const [adminTab, setAdminTab] = useState('facturas'); // 'facturas' | 'usuarios' | 'admins' | 'sistema'

  // Estados de Datos Reales de la BD
  const [usuarios, setUsuarios] = useState([]);
  const [busquedaUsuario, setBusquedaUsuario] = useState('');
  const [filtroEstadoUsuario, setFiltroEstadoUsuario] = useState('');

  const [administradores, setAdministradores] = useState([]);
  const [busquedaAdmin, setBusquedaAdmin] = useState('');

  const [facturas, setFacturas] = useState([]);
  const [filtroEstadoFactura, setFiltroEstadoFactura] = useState('');
  const [busquedaFactura, setBusquedaFactura] = useState('');

  // Cartera y Pagos por Cliente
  const [carteraClientes, setCarteraClientes] = useState({ clientes: [], totales_empresa: {} });
  const [busquedaCartera, setBusquedaCartera] = useState('');
  const [mensajeFacturaExito, setMensajeFacturaExito] = useState('');

  const [planesCatalogo, setPlanesCatalogo] = useState([]);
  const [systemStats, setSystemStats] = useState(null);
  const [loadingData, setLoadingData] = useState(false);

  // Modales y formularios
  const [facturaSeleccionada, setFacturaSeleccionada] = useState(null);
  const [modalPagoFactura, setModalPagoFactura] = useState(null);
  const [modalAnularFactura, setModalAnularFactura] = useState(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState('');

  // Modal de edición de usuario y seguridad
  const [usuarioEditando, setUsuarioEditando] = useState(null);
  const [motivoEdicionUsuario, setMotivoEdicionUsuario] = useState('');
  const [usuarioResetClave, setUsuarioResetClave] = useState(null);
  const [nuevaClaveInput, setNuevaClaveInput] = useState('');
  const [motivoResetInput, setMotivoResetInput] = useState('');
  const [mostrarClaveNueva, setMostrarClaveNueva] = useState(false);
  const [mostrarClaveCrear, setMostrarClaveCrear] = useState(false);
  const [modalExitoClave, setModalExitoClave] = useState(null);
  const [adminEditando, setAdminEditando] = useState(null);

  // Pestaña de Bitácora de Auditoría
  const [auditoriaLogs, setAuditoriaLogs] = useState([]);
  const [busquedaAuditoria, setBusquedaAuditoria] = useState('');
  const [filtroAccionAuditoria, setFiltroAccionAuditoria] = useState('');

  // Pestaña de Admisiones y Solicitudes
  const [solicitudes, setSolicitudes] = useState([]);
  const [filtroEstadoSolicitud, setFiltroEstadoSolicitud] = useState('todas');
  const [procesandoRango, setProcesandoRango] = useState(false);

  // Formulario de emisión de factura, ciclo, masiva y parametrización
  const hoyISO = new Date().toISOString().split('T')[0];
  const primerDiaMesISO = `${hoyISO.slice(0, 8)}01`;
  const ultimoDiaMesISO = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0];
  const sumarDiasISO = (baseISO, dias) => {
    const d = new Date(`${baseISO}T12:00:00`);
    d.setDate(d.getDate() + (Number(dias) || 0));
    return d.toISOString().split('T')[0];
  };

  const [modoFacturacion, setModoFacturacion] = useState('individual'); // 'individual' | 'masiva' | 'parametrizacion'
  const [nuevaFacturaClienteId, setNuevaFacturaClienteId] = useState('');
  const [nuevaFacturaPlanId, setNuevaFacturaPlanId] = useState(3); // Por defecto Plan 600 Megas (item id 3)
  const [nuevaFacturaDias, setNuevaFacturaDias] = useState(15);
  const [nuevaFacturaCantidad, setNuevaFacturaCantidad] = useState(1);
  const [nuevaFacturaDescuento, setNuevaFacturaDescuento] = useState(0);
  const [nuevaFacturaNota, setNuevaFacturaNota] = useState('');
  const [nuevaFacturaPeriodoInicio, setNuevaFacturaPeriodoInicio] = useState(primerDiaMesISO);
  const [nuevaFacturaPeriodoFin, setNuevaFacturaPeriodoFin] = useState(ultimoDiaMesISO);
  const [nuevaFacturaFechaCorte, setNuevaFacturaFechaCorte] = useState(ultimoDiaMesISO);
  const [nuevaFacturaFechaEmision, setNuevaFacturaFechaEmision] = useState(hoyISO);
  const [nuevaFacturaFechaVencimiento, setNuevaFacturaFechaVencimiento] = useState(sumarDiasISO(hoyISO, 15));
  const [nuevaFacturaFechaAvisoSuspension, setNuevaFacturaFechaAvisoSuspension] = useState(sumarDiasISO(hoyISO, 20));
  const [nuevaFacturaIncluirInstalacion, setNuevaFacturaIncluirInstalacion] = useState(false);
  const [nuevaFacturaValorInstalacion, setNuevaFacturaValorInstalacion] = useState(50000);
  const [masivaSoloClientes, setMasivaSoloClientes] = useState(false);
  const [emitiendoFactura, setEmitiendoFactura] = useState(false);
  const [resultadoMasiva, setResultadoMasiva] = useState(null);
  const [guardandoParam, setGuardandoParam] = useState(false);
  const [paramFacturacion, setParamFacturacion] = useState({
    dia_corte_estandar: 1,
    dias_vencimiento: 15,
    dias_aviso_suspension: 5,
    valor_instalacion_estandar: 50000,
    porcentaje_iva_estandar: 19,
    prefijo: 'INS',
  });

  // Formulario de nuevo cliente
  const [nuevoCliente, setNuevoCliente] = useState({
    nombres: '',
    apellidos: '',
    numero_documento: '',
    correo: '',
    password: 'Cliente2026*',
    telefono: '',
    direccion: '',
    estrato: 3,
    tipo_documento_id: 1,
    autoriza_datos: true,
  });

  // Formulario de nuevo administrador
  const [nuevoAdmin, setNuevoAdmin] = useState({
    nombres: '',
    apellidos: '',
    numero_documento: '',
    correo: '',
    cargo: 'Coordinador de Soporte TI',
    password: 'password123',
    tipo_documento_id: 1,
  });

  // Verificar si ya hay sesión almacenada al abrir
  useEffect(() => {
    const checkSession = async () => {
      const s = await authService.getSession();
      if (s.success && s.profile?.rol === 'administrador') {
        setSession(s.session);
        setProfile(s.profile);
      }
    };
    checkSession();
  }, []);

  // Cargar datos cuando se abre sesión o cambia la pestaña
  useEffect(() => {
    if (session) {
      cargarDatosPestaña();
    }
  }, [session, adminTab]);

  const cargarDatosPestaña = async () => {
    setLoadingData(true);
    try {
      if (adminTab === 'usuarios') {
        const res = await apiService.listarUsuarios(busquedaUsuario, filtroEstadoUsuario);
        if (res.success) setUsuarios(res.data);
      } else if (adminTab === 'admins') {
        const res = await apiService.listarAdministradores(busquedaAdmin);
        if (res.success) setAdministradores(res.data);
      } else if (adminTab === 'crear_factura') {
        // Cargar clientes activos y catálogo de planes para el formulario de emisión
        const resU = await apiService.listarUsuarios('', 1);
        if (resU.success) {
          setUsuarios(resU.data);
          if (resU.data.length > 0 && !nuevaFacturaClienteId) {
            setNuevaFacturaClienteId(resU.data[0].id);
          }
        }
        const planes = await apiService.getPlanes();
        setPlanesCatalogo(planes);
        const resParam = await apiService.obtenerParametrizacionFacturacion();
        if (resParam.success && resParam.data) {
          setParamFacturacion(resParam.data);
          setNuevaFacturaDias(resParam.data.dias_vencimiento || 15);
          setNuevaFacturaValorInstalacion(resParam.data.valor_instalacion_estandar ?? 50000);
          const vencCalc = sumarDiasISO(nuevaFacturaFechaEmision, resParam.data.dias_vencimiento || 15);
          setNuevaFacturaFechaVencimiento(vencCalc);
          setNuevaFacturaFechaAvisoSuspension(sumarDiasISO(vencCalc, resParam.data.dias_aviso_suspension || 5));
        }
      } else if (adminTab === 'facturas') {
        const resF = await apiService.listarFacturas({ estado: filtroEstadoFactura, busqueda: busquedaFactura });
        if (resF.success) setFacturas(resF.data);

        // Cargar estado de cartera y pagos por cliente
        const resCartera = await apiService.obtenerCarteraClientes();
        if (resCartera.success) setCarteraClientes(resCartera.data);

        // También cargar clientes y planes en segundo plano
        const resU = await apiService.listarUsuarios('', 1);
        if (resU.success) {
          setUsuarios(resU.data);
          if (resU.data.length > 0 && !nuevaFacturaClienteId) {
            setNuevaFacturaClienteId(resU.data[0].id);
          }
        }
        const planes = await apiService.getPlanes();
        setPlanesCatalogo(planes);
        const resParam = await apiService.obtenerParametrizacionFacturacion();
        if (resParam.success && resParam.data) {
          setParamFacturacion(resParam.data);
          setNuevaFacturaDias(resParam.data.dias_vencimiento || 15);
          setNuevaFacturaValorInstalacion(resParam.data.valor_instalacion_estandar ?? 50000);
          const vencCalc = sumarDiasISO(nuevaFacturaFechaEmision, resParam.data.dias_vencimiento || 15);
          setNuevaFacturaFechaVencimiento(vencCalc);
          setNuevaFacturaFechaAvisoSuspension(sumarDiasISO(vencCalc, resParam.data.dias_aviso_suspension || 5));
        }
      } else if (adminTab === 'admisiones') {
        const resVisitantes = await apiService.getSolicitudesRegistroAdmin();
        if (resVisitantes.success) setSolicitudesVisitantes(resVisitantes.data || []);
        const resBloqueos = await apiService.getBloqueosAdmin();
        if (resBloqueos.success) setBloqueosSeguridad(resBloqueos.data || []);
        const resSol = await apiService.listarSolicitudes();
        if (resSol.success) setSolicitudes(resSol.data || []);
        const resU = await apiService.listarUsuarios('', '');
        if (resU.success) setUsuarios(resU.data || []);
      } else if (adminTab === 'auditoria') {
        const resAud = await apiService.listarAuditoria(busquedaAuditoria, filtroAccionAuditoria);
        if (resAud.success) setAuditoriaLogs(resAud.data || []);
      } else if (adminTab === 'sistema') {
        const resHealth = await fetch('http://127.0.0.1:5000/api/health').then((r) => r.json());
        setSystemStats(resHealth);
      }
    } catch (e) {
      console.error('Error al cargar datos del panel:', e);
    } finally {
      setLoadingData(false);
    }
  };

  const cargarDatos = cargarDatosPestaña;

  // Autenticación de Administrador con 2FA Obligatorio (Regla 13)
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoadingLogin(true);
    setLoginError('');

    try {
      const res = await authService.login(email, password);
      setLoadingLogin(false);

      if (res.requiere_2fa) {
        setPaso2fa(true);
        // En entorno local de pruebas, pre-cargar el código generado
        const devRes = await apiService.getDevCodigo(email);
        if (devRes?.codigo) setDevCodigo2fa(devRes.codigo);
        return;
      }

      if (res.success) {
        if (res.data.role !== 'administrador') {
          setLoginError('Acceso denegado: Esta cuenta no posee permisos de Administrador.');
          return;
        }
        setSession(res.data.session);
        setProfile(res.data.profile);
      } else {
        setLoginError(res.error || 'Credenciales inválidas en la base de datos.');
      }
    } catch (err) {
      setLoadingLogin(false);
      setLoginError('Error de red: ' + err.message);
    }
  };

  // Verificación del Segundo Paso (2FA)
  const handleVerificar2fa = async (e) => {
    e.preventDefault();
    setLoadingLogin(true);
    setLoginError('');

    try {
      const res = await authService.verificar2fa(email, codigo2fa);
      setLoadingLogin(false);

      if (res.success) {
        setSession(res.data.session);
        setProfile(res.data.profile);
        setPaso2fa(false);
        setCodigo2fa('');
      } else {
        setLoginError(res.error || 'Código de seguridad incorrecto.');
      }
    } catch (err) {
      setLoadingLogin(false);
      setLoginError('Error de red: ' + err.message);
    }
  };

  // Reenviar un nuevo código 2FA fresco si el anterior expiró
  const handleReenviar2fa = async () => {
    setLoadingLogin(true);
    setLoginError('');
    try {
      const res = await authService.login(email, password);
      setLoadingLogin(false);
      if (res.requiere_2fa) {
        const devRes = await apiService.getDevCodigo(email);
        if (devRes?.codigo) {
          setDevCodigo2fa(devRes.codigo);
          setCodigo2fa(devRes.codigo);
        }
        alert('¡Se ha generado un nuevo código de seguridad válido por otros 5 minutos!');
      } else if (!res.success) {
        setLoginError(res.error || 'No se pudo generar un nuevo código.');
      }
    } catch (err) {
      setLoadingLogin(false);
      setLoginError('Error de conexión: ' + err.message);
    }
  };

  // Acciones de Gestión de Solicitudes de Visitantes (Flujo A)
  const handleAprobarVisitante = async (id) => {
    if (!window.confirm('¿Confirmas que deseas APROBAR esta solicitud y crear la cuenta de visitante?')) return;
    setProcesandoRango(true);
    const res = await apiService.aprobarSolicitudAdmin(id);
    setProcesandoRango(false);
    if (!res.success) {
      alert('Error: ' + res.error);
      return;
    }
    setMensajeAdmin(res.message);
    setTimeout(() => setMensajeAdmin(''), 5000);
    cargarDatos();
  };

  const handleConfirmarRechazoVisitante = async (e) => {
    e.preventDefault();
    if (!motivoRechazo || motivoRechazo.trim().length < 5) {
      alert('El motivo de rechazo es obligatorio y debe tener al menos 5 caracteres.');
      return;
    }
    setProcesandoRango(true);
    const res = await apiService.rechazarSolicitudAdmin(modalRechazo.id, motivoRechazo.trim());
    setProcesandoRango(false);
    if (!res.success) {
      alert('Error: ' + res.error);
      return;
    }
    setModalRechazo(null);
    setMotivoRechazo('');
    setMensajeAdmin('Solicitud rechazada correctamente y notificación enviada.');
    setTimeout(() => setMensajeAdmin(''), 5000);
    cargarDatos();
  };

  const handleDesbloquear = async (id) => {
    const res = await apiService.desbloquearAdmin(id);
    if (!res.success) {
      alert('Error: ' + res.error);
      return;
    }
    setMensajeAdmin(res.message);
    setTimeout(() => setMensajeAdmin(''), 5000);
    cargarDatos();
  };

  const handleLogout = async () => {
    await authService.logout();
    setSession(null);
    setProfile(null);
    setEmail('');
    setPassword('');
    setPaso2fa(false);
    setCodigo2fa('');
  };

  // ===========================================================================
  // OPERACIONES DE ADMISIONES, SOLICITUDES Y GESTIÓN DE RANGOS
  // ===========================================================================
  const handleCambiarRango = async (usuarioId, nuevoRango, nombre) => {
    const accionTexto = nuevoRango === 'administrador'
      ? 'ELEVAR a ADMINISTRADOR'
      : nuevoRango === 'cliente'
        ? 'ELEVAR / AJUSTAR a CLIENTE'
        : 'DEGRADAR a VISITANTE';

    if (!window.confirm(`¿Confirmas que deseas ${accionTexto} al usuario ${nombre}?`)) return;

    setProcesandoRango(true);
    try {
      const res = await apiService.cambiarRangoUsuario(usuarioId, nuevoRango, profile?.id || 'adm-001');
      if (res.success) {
        alert(`¡Rango actualizado con éxito! El usuario ahora tiene rango de ${nuevoRango.toUpperCase()}.`);
        const resSol = await apiService.listarSolicitudes();
        if (resSol.success) setSolicitudes(resSol.data || []);
        const resU = await apiService.listarUsuarios(busquedaUsuario, filtroEstadoUsuario);
        if (resU.success) setUsuarios(resU.data || []);
      } else {
        alert('Error al modificar rango: ' + res.error);
      }
    } catch (e) {
      alert('Error de conexión: ' + e.message);
    } finally {
      setProcesandoRango(false);
    }
  };

  const handleResponderSolicitud = async (solicitudId, nuevoEstado, usuarioId, elevar = false) => {
    try {
      const defaultMsg = elevar
        ? 'Solicitud aprobada con éxito. Usuario promovido a Cliente Titular con acceso al módulo de facturas y pagos.'
        : 'Solicitud atendida por el equipo administrativo.';
      const resp = prompt('Ingresa la respuesta o nota administrativa para el solicitante:', defaultMsg);
      if (resp === null) return;

      const res = await apiService.actualizarSolicitud(solicitudId, {
        estado: nuevoEstado,
        respuesta_admin: resp,
      });

      if (res.success) {
        if (elevar && usuarioId) {
          await apiService.cambiarRangoUsuario(usuarioId, 'cliente', profile?.id || 'adm-001');
        }
        alert('Solicitud actualizada correctamente.');
        const resSol = await apiService.listarSolicitudes();
        if (resSol.success) setSolicitudes(resSol.data || []);
        const resU = await apiService.listarUsuarios('', '');
        if (resU.success) setUsuarios(resU.data || []);
      } else {
        alert('Error: ' + res.error);
      }
    } catch (e) {
      alert('Error de conexión: ' + e.message);
    }
  };

  // ===========================================================================
  // OPERACIONES CRUD DE USUARIOS (CLIENTES)
  // ===========================================================================
  const handleCrearUsuario = async (e) => {
    e.preventDefault();
    try {
      const claveAsignada = nuevoCliente.password || 'Cliente2026*';
      const res = await apiService.crearUsuario({
        ...nuevoCliente,
        admin_ejecutor_id: profile?.id || 'adm-001',
      });
      if (res.success) {
        setModalExitoClave({
          tipo: 'creacion',
          titulo: '¡Usuario Suscriptor Creado Exitosamente!',
          usuario: `${nuevoCliente.nombres} ${nuevoCliente.apellidos}`,
          documento: nuevoCliente.numero_documento,
          correo: nuevoCliente.correo,
          clave: claveAsignada,
          mensaje: 'Se ha registrado la cuenta en la base de datos relacional y se enviaron las credenciales automáticamente al correo del usuario.',
        });
        setNuevoCliente({
          nombres: '',
          apellidos: '',
          numero_documento: '',
          correo: '',
          password: 'Cliente2026*',
          telefono: '',
          direccion: '',
          estrato: 3,
          tipo_documento_id: 1,
          autoriza_datos: true,
        });
        const resList = await apiService.listarUsuarios(busquedaUsuario, filtroEstadoUsuario);
        if (resList.success) setUsuarios(resList.data);
      } else {
        alert('Error al crear cliente: ' + res.error);
      }
    } catch (err) {
      alert('Error de conexión: ' + err.message);
    }
  };

  const handleToggleEstadoUsuario = async (usuario) => {
    const nuevoEstado = usuario.activo ? 0 : 1;
    const confirm = window.confirm(
      `¿Está seguro de ${nuevoEstado ? 'activar' : 'desactivar'} al cliente ${usuario.nombres} ${usuario.apellidos}?`
    );
    if (!confirm) return;

    try {
      const res = await apiService.cambiarEstadoUsuario(usuario.id, nuevoEstado);
      if (res.success) {
        setUsuarios(usuarios.map((u) => (u.id === usuario.id ? { ...u, activo: nuevoEstado } : u)));
      } else {
        alert('Error al cambiar estado: ' + res.error);
      }
    } catch (e) {
      alert('Error de conexión: ' + e.message);
    }
  };

  const handleGuardarEdicionUsuario = async (e) => {
    e.preventDefault();
    if (!usuarioEditando) return;
    if (!motivoEdicionUsuario || motivoEdicionUsuario.trim().length < 8) {
      alert('🔒 Regulamiento de Seguridad: Debe ingresar una justificación o motivo formal para modificar los datos del usuario (mínimo 8 caracteres).');
      return;
    }
    try {
      const res = await apiService.actualizarUsuario(usuarioEditando.id, {
        nombres: usuarioEditando.nombres,
        apellidos: usuarioEditando.apellidos,
        correo: usuarioEditando.correo,
        telefono: usuarioEditando.telefono,
        direccion: usuarioEditando.direccion,
        estrato: usuarioEditando.estrato,
        motivo_modificacion: motivoEdicionUsuario.trim(),
        admin_id: profile?.id || 'adm-001',
      });
      if (res.success) {
        alert('✅ Datos del cliente actualizados y registrados formalmente en la bitácora de auditoría inmutable.');
        setUsuarios(usuarios.map((u) => (u.id === usuarioEditando.id ? { ...u, ...usuarioEditando } : u)));
        setUsuarioEditando(null);
        setMotivoEdicionUsuario('');
      } else {
        alert('❌ Error al actualizar: ' + res.error);
      }
    } catch (err) {
      alert('Error de conexión: ' + err.message);
    }
  };

  const handleRestablecerPasswordUsuario = async (e) => {
    e.preventDefault();
    if (!usuarioResetClave) return;
    if (!nuevaClaveInput || nuevaClaveInput.trim().length < 6) {
      alert('La contraseña debe tener mínimo 6 caracteres.');
      return;
    }
    if (!motivoResetInput || motivoResetInput.trim().length < 8) {
      alert('🔒 Regulamiento de Seguridad: Ingrese el motivo formal del restablecimiento (mínimo 8 caracteres).');
      return;
    }

    try {
      const res = await apiService.restablecerPasswordUsuario(usuarioResetClave.id, {
        nueva_password: nuevaClaveInput.trim(),
        motivo: motivoResetInput.trim(),
        admin_id: profile?.id || 'adm-001',
      });

      if (res.success) {
        const uActual = usuarioResetClave;
        const claveAsignada = nuevaClaveInput.trim();
        setUsuarioResetClave(null);
        setModalExitoClave({
          tipo: 'restablecimiento',
          titulo: '¡Contraseña Restablecida con Éxito!',
          usuario: `${uActual.nombres} ${uActual.apellidos}`,
          documento: uActual.numero_documento,
          correo: uActual.correo,
          clave: claveAsignada,
          mensaje: 'La contraseña ha sido actualizada criptográficamente (Bcrypt), se eliminaron bloqueos de intentos fallidos, se registró en la bitácora de auditoría inmutable y se envió notificación al correo del usuario.',
        });
      } else {
        alert('Error al restablecer contraseña: ' + res.error);
      }
    } catch (err) {
      alert('Error de conexión: ' + err.message);
    }
  };

  // ===========================================================================
  // OPERACIONES CRUD DE ADMINISTRADORES
  // ===========================================================================
  const handleCrearAdmin = async (e) => {
    e.preventDefault();
    try {
      const res = await apiService.crearAdministrador({
        ...nuevoAdmin,
        admin_ejecutor_id: profile?.id || 'adm-001',
      });
      if (res.success) {
        alert('¡Nuevo Administrador creado exitosamente en la tabla `administradores`!');
        setNuevoAdmin({
          nombres: '',
          apellidos: '',
          numero_documento: '',
          correo: '',
          cargo: 'Coordinador de Soporte TI',
          password: 'password123',
          tipo_documento_id: 1,
        });
        const resA = await apiService.listarAdministradores(busquedaAdmin);
        if (resA.success) setAdministradores(resA.data);
      } else {
        alert('Error al crear administrador: ' + res.error);
      }
    } catch (err) {
      alert('Error de conexión: ' + err.message);
    }
  };

  const handleToggleEstadoAdmin = async (admin) => {
    if (admin.id === profile?.id) {
      alert('No puedes desactivar tu propia cuenta de administrador en sesión.');
      return;
    }
    const nuevoEstado = admin.activo ? 0 : 1;
    const confirm = window.confirm(
      `¿Está seguro de ${nuevoEstado ? 'activar' : 'desactivar'} el acceso para ${admin.nombres} ${admin.apellidos}?`
    );
    if (!confirm) return;

    try {
      const res = await apiService.cambiarEstadoAdministrador(admin.id, nuevoEstado);
      if (res.success) {
        setAdministradores(administradores.map((a) => (a.id === admin.id ? { ...a, activo: nuevoEstado } : a)));
      } else {
        alert('Error al cambiar estado: ' + res.error);
      }
    } catch (e) {
      alert('Error de conexión: ' + e.message);
    }
  };

  const handleGuardarEdicionAdmin = async (e) => {
    e.preventDefault();
    if (!adminEditando) return;
    try {
      const res = await apiService.actualizarAdministrador(adminEditando.id, {
        cargo: adminEditando.cargo,
      });
      if (res.success) {
        alert('Administrador actualizado correctamente.');
        setAdministradores(administradores.map((a) => (a.id === adminEditando.id ? { ...a, ...adminEditando } : a)));
        setAdminEditando(null);
      } else {
        alert('Error al actualizar: ' + res.error);
      }
    } catch (err) {
      alert('Error de conexión: ' + err.message);
    }
  };

  // ===========================================================================
  // OPERACIONES DE FACTURACIÓN ELECTRÓNICA (RF-08 A RF-17)
  // ===========================================================================
  const handleEmitirFactura = async (e) => {
    e.preventDefault();
    if (!nuevaFacturaClienteId) {
      alert('Debe seleccionar un cliente suscriptor.');
      return;
    }
    setEmitiendoFactura(true);
    setMensajeFacturaExito('');

    try {
      const res = await apiService.generarFactura({
        usuario_id: nuevaFacturaClienteId,
        generada_por: profile?.id || 'adm-001',
        dias_vencimiento: Number(nuevaFacturaDias) || 15,
        descuento_porcentaje: Number(nuevaFacturaDescuento) || 0,
        fecha_emision: nuevaFacturaFechaEmision,
        fecha_vencimiento: nuevaFacturaFechaVencimiento,
        periodo_inicio: nuevaFacturaPeriodoInicio,
        periodo_fin: nuevaFacturaPeriodoFin,
        fecha_corte: nuevaFacturaFechaCorte,
        fecha_aviso_suspension: nuevaFacturaFechaAvisoSuspension,
        valor_instalacion: nuevaFacturaIncluirInstalacion ? Number(nuevaFacturaValorInstalacion) || 0 : 0,
        observaciones: nuevaFacturaNota || null,
        items: [
          {
            item_id: Number(nuevaFacturaPlanId),
            cantidad: Number(nuevaFacturaCantidad) || 1,
            descuento: Number(nuevaFacturaDescuento) || 0,
            descripcion: nuevaFacturaNota || undefined,
          },
        ],
      });
      setEmitiendoFactura(false);

      if (res.success) {
        const clienteObj = usuarios.find((u) => u.id === nuevaFacturaClienteId);
        const nombreCliente = clienteObj ? `${clienteObj.nombres} ${clienteObj.apellidos}` : 'Cliente';
        const correoCliente = clienteObj ? clienteObj.correo : 'su correo registrado';

        const mensajeAlerta = `¡Factura generada exitosamente!\n\n` +
          `• Consecutivo Oficial: ${res.data.numero_completo}\n` +
          `• Cliente: ${nombreCliente}\n` +
          `• Período: ${res.data.periodo_inicio} a ${res.data.periodo_fin}\n` +
          `• Corte: ${res.data.fecha_corte} | Vencimiento: ${res.data.fecha_vencimiento}\n` +
          `• Aviso Suspensión: ${res.data.fecha_aviso_suspension}\n` +
          `• Estado Inicial: PENDIENTE POR PAGAR\n` +
          `• Total: $${Number(res.data.total).toLocaleString('es-CO')}\n` +
          `• Correo de Notificación: Enviado a ${correoCliente}`;
        alert(mensajeAlerta);

        setMensajeFacturaExito(`Factura ${res.data.numero_completo} generada con éxito en estado "Pendiente por pagar" y notificada a ${correoCliente}.`);

        // Recargar facturas y cartera
        const resF = await apiService.listarFacturas({ estado: filtroEstadoFactura, busqueda: busquedaFactura });
        if (resF.success) setFacturas(resF.data);
        const resCartera = await apiService.obtenerCarteraClientes();
        if (resCartera.success) setCarteraClientes(resCartera.data);

        // Cambiar a la pestaña de facturas y cartera para verla reflejada de inmediato
        setAdminTab('facturas');
      } else {
        alert('Error al emitir factura: ' + res.error);
      }
    } catch (err) {
      setEmitiendoFactura(false);
      alert('Error de conexión: ' + err.message);
    }
  };

  const handleEmitirFacturasMasivas = async (e) => {
    e.preventDefault();
    const totalElegibles = masivaSoloClientes
      ? usuarios.filter((u) => (u.rango || 'visitante') === 'cliente').length
      : usuarios.length;

    if (totalElegibles === 0) {
      alert('No hay usuarios activos elegibles para facturación masiva.');
      return;
    }

    const confirmar = window.confirm(
      `⚡ CONFIRMACIÓN DE FACTURACIÓN MASIVA\n\n` +
      `Se generarán ${totalElegibles} facturas oficiales consecutivas en un solo proceso.\n` +
      `• Período: ${nuevaFacturaPeriodoInicio} al ${nuevaFacturaPeriodoFin}\n` +
      `• Fecha Corte: ${nuevaFacturaFechaCorte}\n` +
      `• Vencimiento: ${nuevaFacturaFechaVencimiento}\n` +
      `• Aviso Suspensión: ${nuevaFacturaFechaAvisoSuspension}\n\n` +
      `¿Desea continuar y notificar por correo a todos los usuarios?`
    );
    if (!confirmar) return;

    setEmitiendoFactura(true);
    setResultadoMasiva(null);
    try {
      const res = await apiService.generarFacturasMasivas({
        item_id: Number(nuevaFacturaPlanId),
        cantidad: Number(nuevaFacturaCantidad) || 1,
        descuento_porcentaje: Number(nuevaFacturaDescuento) || 0,
        dias_vencimiento: Number(nuevaFacturaDias) || 15,
        fecha_emision: nuevaFacturaFechaEmision,
        fecha_vencimiento: nuevaFacturaFechaVencimiento,
        periodo_inicio: nuevaFacturaPeriodoInicio,
        periodo_fin: nuevaFacturaPeriodoFin,
        fecha_corte: nuevaFacturaFechaCorte,
        fecha_aviso_suspension: nuevaFacturaFechaAvisoSuspension,
        valor_instalacion: nuevaFacturaIncluirInstalacion ? Number(nuevaFacturaValorInstalacion) || 0 : 0,
        observaciones: nuevaFacturaNota || 'Facturación mensual masiva de servicio Fibra Óptica',
        generada_por: profile?.id || 'adm-001',
        solo_clientes: masivaSoloClientes,
      });
      setEmitiendoFactura(false);
      if (res.success) {
        setResultadoMasiva(res.data);
        alert(
          `✅ ¡Facturación Masiva Completada!\n\n` +
          `• Facturas emitidas: ${res.data.total_emitidas}\n` +
          `• Rango de consecutivos: ${res.data.primer_consecutivo} al ${res.data.ultimo_consecutivo}\n` +
          `• Total facturado: $${Number(res.data.total_facturado).toLocaleString('es-CO')} COP`
        );
        const resF = await apiService.listarFacturas({ estado: filtroEstadoFactura, busqueda: busquedaFactura });
        if (resF.success) setFacturas(resF.data);
      } else {
        alert('Error en facturación masiva: ' + res.error);
      }
    } catch (err) {
      setEmitiendoFactura(false);
      alert('Error de conexión: ' + err.message);
    }
  };

  const handleGuardarParametrizacion = async (e) => {
    e.preventDefault();
    setGuardandoParam(true);
    try {
      const res = await apiService.actualizarParametrizacionFacturacion({
        ...paramFacturacion,
        admin_id: profile?.id || 'adm-001',
      });
      setGuardandoParam(false);
      if (res.success) {
        setParamFacturacion(res.data);
        setNuevaFacturaDias(res.data.dias_vencimiento);
        setNuevaFacturaValorInstalacion(res.data.valor_instalacion_estandar);
        const vencCalc = sumarDiasISO(nuevaFacturaFechaEmision, res.data.dias_vencimiento);
        setNuevaFacturaFechaVencimiento(vencCalc);
        setNuevaFacturaFechaAvisoSuspension(sumarDiasISO(vencCalc, res.data.dias_aviso_suspension));
        alert('✅ Parametrización general guardada y aplicada al ciclo de facturación.');
      } else {
        alert('Error al guardar parametrización: ' + res.error);
      }
    } catch (err) {
      setGuardandoParam(false);
      alert('Error de conexión: ' + err.message);
    }
  };

  const handleConfirmarPagoManual = async (facturaId, total) => {
    const confirm = window.confirm(
      `¿Confirmar recepción de pago de $${Number(total).toLocaleString('es-CO')} para esta factura?\n\n` +
      `Al confirmar:\n` +
      `1. El estado pasará de "Pendiente por pagar" a "PAGADA".\n` +
      `2. Se guardará la fecha y hora oficial del pago en la base de datos.\n` +
      `3. El saldo pendiente de este cliente se actualizará en la cartera.`
    );
    if (!confirm) return;

    try {
      const res = await apiService.registrarPago(facturaId, {
        medio_pago_id: 1, // Pago directo / Empresa
        valor: total,
        referencia: 'PAGO-ADMIN-' + Date.now(),
        registrado_por: profile?.id || 'adm-001',
      });
      if (res.success) {
        alert('¡Pago registrado con éxito! El estado de la factura se actualizó a PAGADA y se guardó la fecha de pago.');
        setModalPagoFactura(null);
        const resF = await apiService.listarFacturas({ estado: filtroEstadoFactura, busqueda: busquedaFactura });
        if (resF.success) setFacturas(resF.data);
        const resCartera = await apiService.obtenerCarteraClientes();
        if (resCartera.success) setCarteraClientes(resCartera.data);
      } else {
        alert('Error al registrar pago: ' + res.error);
      }
    } catch (e) {
      alert('Error de conexión: ' + e.message);
    }
  };

  const handleAnularFactura = async (e) => {
    e.preventDefault();
    if (!modalAnularFactura) return;
    if (!motivoAnulacion || !motivoAnulacion.trim()) {
      alert('Debe indicar el motivo de anulación de la factura.');
      return;
    }

    try {
      const res = await apiService.anularFactura(modalAnularFactura.id, motivoAnulacion.trim(), profile?.id || 'adm-001');
      if (res.success) {
        alert(`Factura ${modalAnularFactura.numero_completo} anulada correctamente.`);
        setModalAnularFactura(null);
        setMotivoAnulacion('');
        const resF = await apiService.listarFacturas({ estado: filtroEstadoFactura, busqueda: busquedaFactura });
        if (resF.success) setFacturas(resF.data);
      } else {
        alert('Error al anular factura: ' + res.error);
      }
    } catch (e) {
      alert('Error de conexión: ' + e.message);
    }
  };

  const handleVerDetalleFactura = async (factura) => {
    try {
      const res = await apiService.obtenerFacturaDetalle(factura.id);
      if (res.success && res.data) {
        setFacturaSeleccionada(res.data);
      } else {
        setFacturaSeleccionada(factura);
      }
    } catch (e) {
      setFacturaSeleccionada(factura);
    }
  };

  const usuariosFiltrados = usuarios.filter((u) => {
    if (!busquedaUsuario.trim()) return true;
    const tokens = busquedaUsuario.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const campos = `${u.nombres || ''} ${u.apellidos || ''} ${u.numero_documento || ''} ${u.correo || ''} ${u.id || ''}`.toLowerCase();
    return tokens.every((token) => {
      const clean = token.replace(/^\d+/, '');
      const t = clean.length > 0 ? clean : token;
      return campos.includes(t);
    });
  });

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        backgroundColor: '#f1f5f9',
        zIndex: 99999,
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
        overflowX: 'hidden',
      }}
    >
      <div
        style={{
          width: '100%',
          minHeight: '100%',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#f1f5f9',
        }}
      >
        {/* Cabecera del Portal a Pantalla Completa */}
        <div
          style={{
            backgroundColor: '#1e3a5f',
            color: '#ffffff',
            padding: '14px 28px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            boxShadow: '0 2px 10px rgba(0,0,0,0.15)',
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
              <h3 style={{ margin: 0, fontSize: '18px', color: '#ffffff' }}>Portal de Administración INTER-SONIC</h3>
              <span style={{ fontSize: '11px', color: '#7ed957' }}>Motor Relacional SQL Activo & Persistente (Puerto 5000)</span>
            </div>
          </div>
          <button
            onClick={onClose}
            title="Cerrar y volver al sitio público"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.15)',
              color: '#ffffff',
              border: '1px solid rgba(255, 255, 255, 0.3)',
              borderRadius: '8px',
              padding: '7px 16px',
              fontSize: '13px',
              fontWeight: 'bold',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            ✕ Salir del Portal
          </button>
        </div>

        {/* Cuerpo del Modal */}
        <div style={{ padding: '24px', flex: '1 0 auto', backgroundColor: '#f8fafc' }}>
          {!session ? (
            /* ===============================================================
               VISTA DE INICIO DE SESIÓN ADMINISTRATIVO
               =============================================================== */
            <div style={{ maxWidth: '440px', margin: '40px auto', backgroundColor: '#ffffff', padding: '32px 28px', borderRadius: '14px', border: '1px solid #cbd5e1', boxShadow: '0 8px 30px rgba(0,0,0,0.08)' }}>
              <div style={{ textAlign: 'center', marginBottom: '22px' }}>
                <img
                  src="/logo.jpg"
                  alt="Logo INTER-SONIC"
                  style={{
                    height: '60px',
                    width: 'auto',
                    objectFit: 'contain',
                    borderRadius: '10px',
                    marginBottom: '10px',
                  }}
                />
                <h4 style={{ color: '#1e3a5f', margin: 0, fontSize: '20px' }}>Iniciar Sesión de Administrador</h4>
                <p style={{ color: '#64748b', fontSize: '13px', margin: '4px 0 0' }}>
                  Acceso exclusivo para personal técnico y directivo
                </p>
              </div>

              {loginError && (
                <div style={{ backgroundColor: '#fee2e2', border: '1px solid #f87171', color: '#b91c1c', padding: '12px', borderRadius: '8px', fontSize: '13px', marginBottom: '18px' }}>
                  ⚠️ {loginError}
                </div>
              )}

              {paso2fa ? (
                /* PASO 2: VERIFICACIÓN 2FA OBLIGATORIA (REGLA 13) */
                <form onSubmit={handleVerificar2fa}>
                  <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', padding: '14px', borderRadius: '8px', marginBottom: '18px' }}>
                    <div style={{ fontWeight: 'bold', color: '#1e40af', fontSize: '14px', marginBottom: '4px' }}>
                      🔐 Segundo Factor Obligatorio (2FA)
                    </div>
                    <p style={{ margin: 0, fontSize: '12px', color: '#3b82f6', lineHeight: '1.4' }}>
                      Hemos enviado un código de 6 dígitos a tu correo electrónico (<strong>{email}</strong>). Ingrésalo a continuación para continuar:
                    </p>
                  </div>

                  <div className="form-group" style={{ marginBottom: '16px' }}>
                    <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e3a5f' }}>Código de Seguridad (6 dígitos)</label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      className="form-input"
                      value={codigo2fa}
                      onChange={(e) => setCodigo2fa(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      style={{ fontSize: '22px', letterSpacing: '6px', textAlign: 'center', fontWeight: 'bold', padding: '10px' }}
                    />
                  </div>

                  {devCodigo2fa && (
                    <div style={{ marginBottom: '14px', padding: '8px', backgroundColor: '#f0fdf4', border: '1px dashed #22c55e', borderRadius: '6px', fontSize: '12px', color: '#15803d', textAlign: 'center' }}>
                      🧪 Código en pruebas: <strong>{devCodigo2fa}</strong>{' '}
                      <button
                        type="button"
                        onClick={() => setCodigo2fa(devCodigo2fa)}
                        style={{ border: 'none', background: 'none', color: '#15803d', textDecoration: 'underline', cursor: 'pointer', fontWeight: 'bold' }}
                      >
                        (Autocompletar)
                      </button>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loadingLogin || codigo2fa.length < 6}
                    className="btn-plan btn-comprar"
                    style={{ width: '100%', padding: '12px', fontSize: '15px', fontWeight: 'bold' }}
                  >
                    {loadingLogin ? 'Validando 2FA...' : 'Verificar y Acceder →'}
                  </button>

                  <button
                    type="button"
                    onClick={handleReenviar2fa}
                    style={{ width: '100%', background: 'none', border: 'none', color: '#0284c7', fontSize: '12px', marginTop: '10px', cursor: 'pointer', fontWeight: 'bold' }}
                  >
                    🔄 ¿El código se venció? Solicitar un nuevo código
                  </button>

                  <button
                    type="button"
                    onClick={() => { setPaso2fa(false); setCodigo2fa(''); setLoginError(''); }}
                    style={{ width: '100%', background: 'none', border: 'none', color: '#64748b', fontSize: '12px', marginTop: '8px', cursor: 'pointer' }}
                  >
                    ← Volver a ingresar contraseña
                  </button>
                </form>
              ) : (
                /* PASO 1: CORREO Y CONTRASEÑA */
                <form onSubmit={handleLogin}>
                  <div className="form-group" style={{ marginBottom: '14px' }}>
                    <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e3a5f' }}>Correo Electrónico</label>
                    <input
                      type="email"
                      required
                      className="form-input"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ejemplo@gmail.com"
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: '18px' }}>
                    <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e3a5f' }}>Contraseña</label>
                    <input
                      type="password"
                      required
                      className="form-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loadingLogin}
                    className="btn-plan btn-comprar"
                    style={{ width: '100%', padding: '12px', fontSize: '15px', fontWeight: 'bold' }}
                  >
                    {loadingLogin ? 'Validando en Base de Datos...' : 'Ingresar al Panel Administrativo'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            /* ===============================================================
               VISTA DEL PANEL ADMINISTRATIVO PRINCIPAL (LOGUEADO)
               =============================================================== */
            <div style={{ maxWidth: '1440px', width: '100%', margin: '0 auto' }}>
              {/* Barra de Perfil y Cierre de Sesión */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#ffffff', padding: '16px 20px', borderRadius: '10px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)', marginBottom: '20px', border: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <div style={{ fontSize: '17px', fontWeight: 'bold', color: '#1e3a5f' }}>
                    {profile?.nombres} {profile?.apellidos}
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>
                    {profile?.cargo || 'Administrador TI'} • {profile?.correo} • C.C. {profile?.documento || profile?.numero_documento}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ backgroundColor: '#dcfce7', color: '#15803d', padding: '4px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 'bold' }}>
                    ● Sesión Activa
                  </span>
                  <button
                    className="btn-plan btn-llamar"
                    style={{ width: 'auto', padding: '6px 14px', margin: 0, fontSize: '12px' }}
                    onClick={handleLogout}
                  >
                    Cerrar Sesión
                  </button>
                </div>
              </div>

              {/* Pestañas de Navegación del Panel */}
              {/* Pestañas de Navegación del Panel */}
              <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
                <button
                  className={`btn-plan ${adminTab === 'crear_factura' ? 'btn-comprar' : 'btn-llamar'}`}
                  style={{ width: 'auto', padding: '10px 18px', margin: 0, fontSize: '13px' }}
                  onClick={() => setAdminTab('crear_factura')}
                >
                  📝 Creación de Facturas
                </button>
                <button
                  className={`btn-plan ${adminTab === 'facturas' ? 'btn-comprar' : 'btn-llamar'}`}
                  style={{ width: 'auto', padding: '10px 18px', margin: 0, fontSize: '13px' }}
                  onClick={() => setAdminTab('facturas')}
                >
                  📄 Facturas y Cartera
                </button>
                <button
                  className={`btn-plan ${adminTab === 'admisiones' ? 'btn-comprar' : 'btn-llamar'}`}
                  style={{ width: 'auto', padding: '10px 18px', margin: 0, fontSize: '13px', position: 'relative' }}
                  onClick={() => setAdminTab('admisiones')}
                >
                  🏛️ Admisiones y Rangos
                  {solicitudes.filter(s => s.estado === 'pendiente').length > 0 && (
                    <span style={{ marginLeft: '6px', backgroundColor: '#ef4444', color: '#fff', borderRadius: '10px', padding: '1px 7px', fontSize: '11px', fontWeight: 'bold' }}>
                      {solicitudes.filter(s => s.estado === 'pendiente').length}
                    </span>
                  )}
                </button>
                <button
                  className={`btn-plan ${adminTab === 'usuarios' ? 'btn-comprar' : 'btn-llamar'}`}
                  style={{ width: 'auto', padding: '10px 18px', margin: 0, fontSize: '13px' }}
                  onClick={() => setAdminTab('usuarios')}
                >
                  👥 Usuarios ISP
                </button>
                <button
                  className={`btn-plan ${adminTab === 'admins' ? 'btn-comprar' : 'btn-llamar'}`}
                  style={{ width: 'auto', padding: '10px 18px', margin: 0, fontSize: '13px' }}
                  onClick={() => setAdminTab('admins')}
                >
                  🛡️ Administradores
                </button>
                <button
                  className={`btn-plan ${adminTab === 'reportes' ? 'btn-comprar' : 'btn-llamar'}`}
                  style={{ width: 'auto', padding: '10px 18px', margin: 0, fontSize: '13px' }}
                  onClick={() => setAdminTab('reportes')}
                >
                  📊 Creación de Reportes
                </button>
                <button
                  className={`btn-plan ${adminTab === 'auditoria' ? 'btn-comprar' : 'btn-llamar'}`}
                  style={{ width: 'auto', padding: '10px 18px', margin: 0, fontSize: '13px' }}
                  onClick={() => setAdminTab('auditoria')}
                >
                  📜 Bitácora y Auditoría
                </button>
              </div>

              {/* =============================================================
                  TAB: CREACIÓN DE FACTURAS (FORMULARIO ESPECÍFICO)
                  ============================================================= */}
              {adminTab === 'crear_factura' && (() => {
                const clienteFacturaSeleccionado = usuarios.find((u) => u.id === nuevaFacturaClienteId);
                const planFacturaSeleccionado = planesCatalogo.find((p) => p.id === Number(nuevaFacturaPlanId));
                const precioUnitarioPlan = planFacturaSeleccionado ? Number(planFacturaSeleccionado.precio_unitario) : 0;
                const cantidadFactura = Number(nuevaFacturaCantidad) || 1;
                const subtotalPlanFactura = precioUnitarioPlan * cantidadFactura;
                const instalacionMonto = nuevaFacturaIncluirInstalacion ? (Number(nuevaFacturaValorInstalacion) || 0) : 0;
                const subtotalBaseFactura = subtotalPlanFactura + instalacionMonto;
                const descuentoPctFactura = Number(nuevaFacturaDescuento) || 0;
                const valorDescuentoFactura = (subtotalPlanFactura * descuentoPctFactura) / 100;
                const subtotalNetoFactura = Math.max(0, subtotalBaseFactura - valorDescuentoFactura);
                const estratoFactura = modoFacturacion === 'individual' ? (clienteFacturaSeleccionado?.estrato || 3) : 3;
                const aplicaExencionIvaFactura = estratoFactura <= 2;
                const pctIvaAplicable = (Number(paramFacturacion.porcentaje_iva_estandar) || 19) / 100;
                const ivaFactura = aplicaExencionIvaFactura ? 0 : subtotalNetoFactura * pctIvaAplicable;
                const totalEstimadoFactura = subtotalNetoFactura + ivaFactura;

                const usuariosElegiblesMasiva = masivaSoloClientes
                  ? usuarios.filter((u) => (u.rango || 'visitante') === 'cliente')
                  : usuarios;

                const renderCamposCicloYFechas = () => (
                  <div style={{ backgroundColor: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid #cbd5e1', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#1e3a5f', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                      📅 Período de Facturación, Corte y Fechas de Ciclo
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                      <div>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#334155', display: 'block', marginBottom: '4px' }}>
                          Período Inicio *
                        </label>
                        <input
                          type="date"
                          required
                          className="form-input"
                          style={{ width: '100%', padding: '8px 10px', fontSize: '12px', borderRadius: '6px' }}
                          value={nuevaFacturaPeriodoInicio}
                          onChange={(e) => setNuevaFacturaPeriodoInicio(e.target.value)}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#334155', display: 'block', marginBottom: '4px' }}>
                          Período Final *
                        </label>
                        <input
                          type="date"
                          required
                          className="form-input"
                          style={{ width: '100%', padding: '8px 10px', fontSize: '12px', borderRadius: '6px' }}
                          value={nuevaFacturaPeriodoFin}
                          onChange={(e) => setNuevaFacturaPeriodoFin(e.target.value)}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#334155', display: 'block', marginBottom: '4px' }}>
                          Fecha Corte Estándar *
                        </label>
                        <input
                          type="date"
                          required
                          className="form-input"
                          style={{ width: '100%', padding: '8px 10px', fontSize: '12px', borderRadius: '6px' }}
                          value={nuevaFacturaFechaCorte}
                          onChange={(e) => setNuevaFacturaFechaCorte(e.target.value)}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                      <div>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#334155', display: 'block', marginBottom: '4px' }}>
                          Fecha de Emisión *
                        </label>
                        <input
                          type="date"
                          required
                          className="form-input"
                          style={{ width: '100%', padding: '8px 10px', fontSize: '12px', borderRadius: '6px' }}
                          value={nuevaFacturaFechaEmision}
                          onChange={(e) => {
                            const nuevaEmision = e.target.value;
                            setNuevaFacturaFechaEmision(nuevaEmision);
                            if (nuevaEmision) {
                              const venc = sumarDiasISO(nuevaEmision, nuevaFacturaDias);
                              setNuevaFacturaFechaVencimiento(venc);
                              setNuevaFacturaFechaAvisoSuspension(sumarDiasISO(venc, paramFacturacion.dias_aviso_suspension || 5));
                            }
                          }}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#334155', display: 'block', marginBottom: '4px' }}>
                          Fecha Vencimiento *
                        </label>
                        <input
                          type="date"
                          required
                          className="form-input"
                          style={{ width: '100%', padding: '8px 10px', fontSize: '12px', borderRadius: '6px' }}
                          value={nuevaFacturaFechaVencimiento}
                          onChange={(e) => {
                            const nuevaVenc = e.target.value;
                            setNuevaFacturaFechaVencimiento(nuevaVenc);
                            if (nuevaVenc) {
                              setNuevaFacturaFechaAvisoSuspension(sumarDiasISO(nuevaVenc, paramFacturacion.dias_aviso_suspension || 5));
                            }
                          }}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#b45309', display: 'block', marginBottom: '4px' }}>
                          Aviso Suspensión *
                        </label>
                        <input
                          type="date"
                          required
                          className="form-input"
                          style={{ width: '100%', padding: '8px 10px', fontSize: '12px', borderRadius: '6px', borderColor: '#fbbf24', backgroundColor: '#fffbeb' }}
                          value={nuevaFacturaFechaAvisoSuspension}
                          onChange={(e) => setNuevaFacturaFechaAvisoSuspension(e.target.value)}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', paddingTop: '6px', borderTop: '1px dashed #cbd5e1' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 'bold', color: '#1e3a5f', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={nuevaFacturaIncluirInstalacion}
                          onChange={(e) => setNuevaFacturaIncluirInstalacion(e.target.checked)}
                        />
                        🔧 Incluir Cargo de Instalación
                      </label>
                      {nuevaFacturaIncluirInstalacion && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: '12px', color: '#475569' }}>Valor (COP):</span>
                          <input
                            type="number"
                            min="0"
                            step="1000"
                            className="form-input"
                            style={{ width: '130px', padding: '6px 10px', fontSize: '13px' }}
                            value={nuevaFacturaValorInstalacion}
                            onChange={(e) => setNuevaFacturaValorInstalacion(Math.max(0, Number(e.target.value) || 0))}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );

                return (
                  <div style={{ backgroundColor: '#ffffff', padding: '28px', borderRadius: '12px', border: '1px solid #cbd5e1', boxShadow: '0 4px 16px rgba(0,0,0,0.05)', marginBottom: '30px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #e2e8f0', paddingBottom: '16px', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                      <div>
                        <h3 style={{ margin: 0, color: '#1e3a5f', fontSize: '20px', fontWeight: 'bold' }}>
                          📝 Gestión y Emisión de Facturación ISP
                        </h3>
                        <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '13px' }}>
                          Emisión individual, <strong>facturación masiva para todos los suscriptores</strong> y <strong>parametrización general</strong> de ciclos, cortes y suspensiones.
                        </p>
                      </div>

                      {/* Sub-navegación de Facturación */}
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => setModoFacturacion('individual')}
                          className={`btn-plan ${modoFacturacion === 'individual' ? 'btn-comprar' : 'btn-llamar'}`}
                          style={{ width: 'auto', padding: '8px 14px', margin: 0, fontSize: '12px' }}
                        >
                          📄 Factura Individual
                        </button>
                        <button
                          type="button"
                          onClick={() => { setModoFacturacion('masiva'); setResultadoMasiva(null); }}
                          style={{
                            padding: '8px 14px',
                            borderRadius: '8px',
                            fontSize: '12px',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            border: 'none',
                            backgroundColor: modoFacturacion === 'masiva' ? '#7c3aed' : '#f3e8ff',
                            color: modoFacturacion === 'masiva' ? '#ffffff' : '#6d28d9',
                          }}
                        >
                          ⚡ Facturación Masiva (Todos)
                        </button>
                        <button
                          type="button"
                          onClick={() => setModoFacturacion('parametrizacion')}
                          style={{
                            padding: '8px 14px',
                            borderRadius: '8px',
                            fontSize: '12px',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            border: '1px solid #cbd5e1',
                            backgroundColor: modoFacturacion === 'parametrizacion' ? '#1e3a5f' : '#f1f5f9',
                            color: modoFacturacion === 'parametrizacion' ? '#ffffff' : '#1e3a5f',
                          }}
                        >
                          ⚙️ Parametrización General
                        </button>
                      </div>
                    </div>

                    {/* MODO 3: PARAMETRIZACIÓN GENERAL */}
                    {modoFacturacion === 'parametrizacion' && (
                      <form onSubmit={handleGuardarParametrizacion} style={{ maxWidth: '780px' }}>
                        <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', padding: '12px 16px', marginBottom: '20px', fontSize: '13px', color: '#1e40af' }}>
                          ⚙️ <strong>Parametrización General del Ciclo de Facturación:</strong> Estos valores definen el comportamiento estándar de corte, vencimiento, aviso de suspensión, instalación e impuestos al emitir facturas individuales o masivas.
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '20px' }}>
                          <div>
                            <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#1e3a5f', display: 'block', marginBottom: '6px' }}>
                              Día de Corte Estándar (1 - 31)
                            </label>
                            <input
                              type="number"
                              min="1"
                              max="31"
                              required
                              className="form-input"
                              value={paramFacturacion.dia_corte_estandar}
                              onChange={(e) => setParamFacturacion({ ...paramFacturacion, dia_corte_estandar: Number(e.target.value) })}
                            />
                          </div>

                          <div>
                            <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#1e3a5f', display: 'block', marginBottom: '6px' }}>
                              Días de Plazo para Vencimiento
                            </label>
                            <input
                              type="number"
                              min="1"
                              max="90"
                              required
                              className="form-input"
                              value={paramFacturacion.dias_vencimiento}
                              onChange={(e) => setParamFacturacion({ ...paramFacturacion, dias_vencimiento: Number(e.target.value) })}
                            />
                          </div>

                          <div>
                            <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#b45309', display: 'block', marginBottom: '6px' }}>
                              Días para Aviso de Suspensión (tras vencer)
                            </label>
                            <input
                              type="number"
                              min="1"
                              max="60"
                              required
                              className="form-input"
                              value={paramFacturacion.dias_aviso_suspension}
                              onChange={(e) => setParamFacturacion({ ...paramFacturacion, dias_aviso_suspension: Number(e.target.value) })}
                            />
                          </div>

                          <div>
                            <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#1e3a5f', display: 'block', marginBottom: '6px' }}>
                              Valor Estándar Instalación (COP)
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="1000"
                              required
                              className="form-input"
                              value={paramFacturacion.valor_instalacion_estandar}
                              onChange={(e) => setParamFacturacion({ ...paramFacturacion, valor_instalacion_estandar: Number(e.target.value) })}
                            />
                          </div>

                          <div>
                            <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#1e3a5f', display: 'block', marginBottom: '6px' }}>
                              Porcentaje IVA Estándar (%)
                            </label>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.5"
                              required
                              className="form-input"
                              value={paramFacturacion.porcentaje_iva_estandar}
                              onChange={(e) => setParamFacturacion({ ...paramFacturacion, porcentaje_iva_estandar: Number(e.target.value) })}
                            />
                          </div>

                          <div>
                            <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#1e3a5f', display: 'block', marginBottom: '6px' }}>
                              Prefijo de Numeración Oficial
                            </label>
                            <input
                              type="text"
                              required
                              maxLength={6}
                              className="form-input"
                              value={paramFacturacion.prefijo}
                              onChange={(e) => setParamFacturacion({ ...paramFacturacion, prefijo: e.target.value.toUpperCase() })}
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={guardandoParam}
                          className="btn-plan btn-comprar"
                          style={{ width: 'auto', padding: '12px 24px', fontSize: '14px' }}
                        >
                          {guardandoParam ? 'Guardando...' : '💾 Guardar Parametrización General'}
                        </button>
                      </form>
                    )}

                    {/* MODO 1 Y 2: FACTURA INDIVIDUAL O FACTURACIÓN MASIVA */}
                    {modoFacturacion !== 'parametrizacion' && (
                      <form onSubmit={modoFacturacion === 'masiva' ? handleEmitirFacturasMasivas : handleEmitirFactura}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', marginBottom: '24px' }}>
                          {/* Columna Izquierda: Datos del Cliente / Masiva y Servicio */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {modoFacturacion === 'individual' ? (
                              <div>
                                <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e3a5f', display: 'block', marginBottom: '6px' }}>
                                  1. Cliente Suscriptor Titular *
                                </label>
                                <select
                                  className="form-select"
                                  style={{ width: '100%', padding: '10px 14px', fontSize: '13px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                                  value={nuevaFacturaClienteId}
                                  onChange={(e) => setNuevaFacturaClienteId(e.target.value)}
                                  required
                                >
                                  {usuarios.length === 0 ? (
                                    <option value="">No hay usuarios registrados</option>
                                  ) : (
                                    usuarios.map((u) => (
                                      <option key={u.id} value={u.id}>
                                        {u.nombres} {u.apellidos} — C.C. {u.numero_documento} ({u.correo || 'sin correo'})
                                      </option>
                                    ))
                                  )}
                                </select>
                                {clienteFacturaSeleccionado && (
                                  <div style={{ marginTop: '8px', padding: '10px 14px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px', color: '#334155', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                                    <div><strong>Documento:</strong> {clienteFacturaSeleccionado.numero_documento}</div>
                                    <div><strong>Estrato:</strong> {clienteFacturaSeleccionado.estrato} {aplicaExencionIvaFactura ? '(Exento IVA)' : '(IVA 19%)'}</div>
                                    <div><strong>Correo:</strong> {clienteFacturaSeleccionado.correo}</div>
                                    <div><strong>Teléfono:</strong> {clienteFacturaSeleccionado.telefono || 'No registrado'}</div>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div style={{ backgroundColor: '#f5f3ff', border: '1px solid #ddd6fe', padding: '14px', borderRadius: '10px' }}>
                                <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#5b21b6', marginBottom: '6px' }}>
                                  ⚡ Emisión Masiva para Todos los Usuarios Activos
                                </div>
                                <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#6d28d9' }}>
                                  Se emitirá una factura oficial con consecutivo atómico único para cada suscriptor activo y se le enviará su notificación automática por correo.
                                </p>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 'bold', color: '#4c1d95', cursor: 'pointer' }}>
                                  <input
                                    type="checkbox"
                                    checked={masivaSoloClientes}
                                    onChange={(e) => setMasivaSoloClientes(e.target.checked)}
                                  />
                                  Facturar únicamente a rango "CLIENTE" (excluir visitantes)
                                </label>
                                <div style={{ marginTop: '8px', fontSize: '13px', fontWeight: 'bold', color: '#5b21b6' }}>
                                  👥 Total de usuarios a facturar: <span style={{ fontSize: '16px' }}>{usuariosElegiblesMasiva.length}</span>
                                </div>
                              </div>
                            )}

                            <div>
                              <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e3a5f', display: 'block', marginBottom: '6px' }}>
                                2. Plan de Fibra Óptica Facturable *
                              </label>
                              <select
                                className="form-select"
                                style={{ width: '100%', padding: '10px 14px', fontSize: '13px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                                value={nuevaFacturaPlanId}
                                onChange={(e) => setNuevaFacturaPlanId(e.target.value)}
                                required
                              >
                                {planesCatalogo.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.nombre} — ${Number(p.precio_unitario).toLocaleString('es-CO')} COP / mes
                                  </option>
                                ))}
                              </select>
                            </div>

                            {renderCamposCicloYFechas()}

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                              <div>
                                <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#1e3a5f', display: 'block', marginBottom: '6px' }}>
                                  Períodos (Meses)
                                </label>
                                <input
                                  type="number"
                                  min="1"
                                  max="12"
                                  className="form-input"
                                  style={{ width: '100%', padding: '9px 12px', fontSize: '13px', borderRadius: '8px' }}
                                  value={nuevaFacturaCantidad}
                                  onChange={(e) => setNuevaFacturaCantidad(Math.max(1, parseInt(e.target.value) || 1))}
                                  required
                                />
                              </div>

                              <div>
                                <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#1e3a5f', display: 'block', marginBottom: '6px' }}>
                                  Plazo (Días)
                                </label>
                                <select
                                  className="form-select"
                                  style={{ width: '100%', padding: '9px 12px', fontSize: '13px', borderRadius: '8px' }}
                                  value={nuevaFacturaDias}
                                  onChange={(e) => {
                                    const d = Number(e.target.value);
                                    setNuevaFacturaDias(d);
                                    const venc = sumarDiasISO(nuevaFacturaFechaEmision, d);
                                    setNuevaFacturaFechaVencimiento(venc);
                                    setNuevaFacturaFechaAvisoSuspension(sumarDiasISO(venc, paramFacturacion.dias_aviso_suspension || 5));
                                  }}
                                >
                                  <option value={15}>15 Días (Estándar)</option>
                                  <option value={30}>30 Días (Mes)</option>
                                  <option value={8}>8 Días (Quincenal)</option>
                                  <option value={5}>5 Días (Prioritario)</option>
                                </select>
                              </div>

                              <div>
                                <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#1e3a5f', display: 'block', marginBottom: '6px' }}>
                                  Descuento (%)
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="1"
                                  className="form-input"
                                  style={{ width: '100%', padding: '9px 12px', fontSize: '13px', borderRadius: '8px' }}
                                  value={nuevaFacturaDescuento}
                                  onChange={(e) => setNuevaFacturaDescuento(Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)))}
                                />
                              </div>
                            </div>

                            <div>
                              <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e3a5f', display: 'block', marginBottom: '6px' }}>
                                Concepto / Observación Opcional
                              </label>
                              <input
                                type="text"
                                placeholder="Ej: Cobro de suscripción mensual de Internet"
                                className="form-input"
                                style={{ width: '100%', padding: '10px 14px', fontSize: '13px', borderRadius: '8px' }}
                                value={nuevaFacturaNota}
                                onChange={(e) => setNuevaFacturaNota(e.target.value)}
                              />
                            </div>
                          </div>

                          {/* Columna Derecha: Previsualización de Totales y Notificación */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div style={{ backgroundColor: '#1e3a5f', color: '#ffffff', padding: '20px', borderRadius: '10px', boxShadow: '0 4px 12px rgba(30,58,95,0.15)' }}>
                              <h4 style={{ margin: '0 0 14px', fontSize: '15px', color: '#00ff66', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                                📊 {modoFacturacion === 'masiva' ? 'Resumen Estimado Masivo' : 'Resumen Financiero de la Factura'}
                              </h4>

                              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: '12.5px' }}>
                                <span style={{ color: '#cbd5e1' }}>Período Facturado:</span>
                                <span style={{ fontWeight: '600' }}>{nuevaFacturaPeriodoInicio} al {nuevaFacturaPeriodoFin}</span>
                              </div>

                              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: '12.5px' }}>
                                <span style={{ color: '#cbd5e1' }}>Corte / Emisión / Vence:</span>
                                <span>{nuevaFacturaFechaCorte} | {nuevaFacturaFechaEmision} | {nuevaFacturaFechaVencimiento}</span>
                              </div>

                              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: '12.5px' }}>
                                <span style={{ color: '#fbbf24' }}>Aviso para Suspensión:</span>
                                <span style={{ color: '#fbbf24', fontWeight: 'bold' }}>{nuevaFacturaFechaAvisoSuspension}</span>
                              </div>

                              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: '13px' }}>
                                <span style={{ color: '#cbd5e1' }}>Plan Seleccionado:</span>
                                <span style={{ fontWeight: '600' }}>{planFacturaSeleccionado ? planFacturaSeleccionado.nombre : '—'}</span>
                              </div>

                              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: '13px' }}>
                                <span style={{ color: '#cbd5e1' }}>Plan ({cantidadFactura} mes/es):</span>
                                <span>${subtotalPlanFactura.toLocaleString('es-CO')} COP</span>
                              </div>

                              {instalacionMonto > 0 && (
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: '13px', color: '#93c5fd' }}>
                                  <span>Cargo de Instalación:</span>
                                  <span>+ ${instalacionMonto.toLocaleString('es-CO')} COP</span>
                                </div>
                              )}

                              {descuentoPctFactura > 0 && (
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: '13px', color: '#fca5a5' }}>
                                  <span>Descuento ({descuentoPctFactura}%):</span>
                                  <span>- ${valorDescuentoFactura.toLocaleString('es-CO')} COP</span>
                                </div>
                              )}

                              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: '13px' }}>
                                <span style={{ color: '#cbd5e1' }}>IVA {aplicaExencionIvaFactura ? '(Exento Estrato 1-2)' : `(${paramFacturacion.porcentaje_iva_estandar || 19}%)`}:</span>
                                <span>${ivaFactura.toLocaleString('es-CO')} COP</span>
                              </div>

                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 0 6px', marginTop: '6px' }}>
                                <span style={{ fontSize: '15px', fontWeight: 'bold', color: '#ffffff' }}>
                                  {modoFacturacion === 'masiva' ? 'VALOR POR FACTURA:' : 'TOTAL A FACTURAR:'}
                                </span>
                                <span style={{ fontSize: '22px', fontWeight: '900', color: '#00ff66' }}>
                                  ${totalEstimadoFactura.toLocaleString('es-CO')} COP
                                </span>
                              </div>

                              {modoFacturacion === 'masiva' && (
                                <div style={{ marginTop: '8px', padding: '8px 12px', backgroundColor: 'rgba(0,255,102,0.12)', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                                  <span style={{ color: '#cbd5e1' }}>Total Proyectado ({usuariosElegiblesMasiva.length} usuarios):</span>
                                  <strong style={{ color: '#00ff66' }}>~ ${(totalEstimadoFactura * usuariosElegiblesMasiva.length).toLocaleString('es-CO')} COP</strong>
                                </div>
                              )}
                            </div>

                            {/* Resultado de Facturación Masiva */}
                            {resultadoMasiva && modoFacturacion === 'masiva' && (
                              <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #86efac', padding: '14px', borderRadius: '10px', fontSize: '13px', color: '#166534' }}>
                                <strong>✅ Facturación Masiva Exitosa:</strong> {resultadoMasiva.total_emitidas} facturas emitidas ({resultadoMasiva.primer_consecutivo} a {resultadoMasiva.ultimo_consecutivo}). Total: <strong>${Number(resultadoMasiva.total_facturado).toLocaleString('es-CO')} COP</strong>.
                              </div>
                            )}

                            {/* Botón de Emisión */}
                            <button
                              type="submit"
                              disabled={emitiendoFactura || (modoFacturacion === 'individual' ? !nuevaFacturaClienteId : usuariosElegiblesMasiva.length === 0)}
                              className="btn-plan btn-comprar"
                              style={{
                                padding: '14px 20px',
                                fontSize: '15px',
                                fontWeight: 'bold',
                                borderRadius: '8px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '10px',
                                backgroundColor: modoFacturacion === 'masiva' ? '#7c3aed' : undefined,
                                cursor: emitiendoFactura ? 'not-allowed' : 'pointer',
                                opacity: emitiendoFactura ? 0.7 : 1,
                              }}
                            >
                              {emitiendoFactura
                                ? 'Procesando Emisión en Base de Datos...'
                                : modoFacturacion === 'masiva'
                                  ? `⚡ Emitir Facturación Masiva (${usuariosElegiblesMasiva.length} Facturas)`
                                  : '⚡ Generar Factura en BD y Notificar al Usuario'}
                            </button>
                          </div>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })()}

              {/* =============================================================
                  TAB: FACTURAS Y CARTERA (CONSULTA, PAGOS Y DESCARGA PDF)
                  ============================================================= */}
              {adminTab === 'facturas' && (
                <div>
                  {mensajeFacturaExito && (
                    <div style={{ backgroundColor: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '12px 18px', borderRadius: '8px', marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '13px', fontWeight: 'bold' }}>✓ {mensajeFacturaExito}</span>
                      <button onClick={() => setMensajeFacturaExito('')} style={{ background: 'none', border: 'none', color: '#166534', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }}>×</button>
                    </div>
                  )}

                  {/* Cabecera con Botón de Acceso Rápido a Crear Factura */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#ffffff', padding: '16px 20px', borderRadius: '10px', border: '1px solid #cbd5e1', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                      <h4 style={{ margin: 0, color: '#1e3a5f', fontSize: '17px', fontWeight: 'bold' }}>
                        📄 Historial de Facturas Emitidas (Base de Datos Oficial)
                      </h4>
                      <span style={{ fontSize: '12px', color: '#64748b' }}>
                        Cambia el estado de "Pendiente por pagar" a "Pagada" al recibir el pago, y descarga el comprobante oficial en formato PDF.
                      </span>
                    </div>

                    <button
                      className="btn-plan btn-comprar"
                      style={{ width: 'auto', padding: '10px 18px', margin: 0, fontSize: '13px', fontWeight: 'bold' }}
                      onClick={() => setAdminTab('crear_factura')}
                    >
                      ➕ Crear Nueva Factura
                    </button>
                  </div>

                  {/* Filtros de la Tabla de Facturas */}
                  <div style={{ backgroundColor: '#ffffff', padding: '16px 20px', borderRadius: '10px 10px 0 0', border: '1px solid #cbd5e1', borderBottom: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        placeholder="Buscar por factura o cliente..."
                        className="form-input"
                        style={{ width: '240px', padding: '8px 12px', fontSize: '13px' }}
                        value={busquedaFactura}
                        onChange={(e) => setBusquedaFactura(e.target.value)}
                      />
                      <select
                        className="form-select"
                        style={{ width: '180px', padding: '8px 12px', fontSize: '13px' }}
                        value={filtroEstadoFactura}
                        onChange={(e) => setFiltroEstadoFactura(e.target.value)}
                      >
                        <option value="">Todos los Estados</option>
                        <option value="pendiente_por_pagar">Pendientes por Pagar</option>
                        <option value="pagada">Pagadas</option>
                        <option value="vencida">Vencidas</option>
                        <option value="anulada">Anuladas</option>
                      </select>
                      <button
                        onClick={cargarDatosPestaña}
                        className="btn-plan btn-llamar"
                        style={{ width: 'auto', padding: '8px 14px', margin: 0, fontSize: '12px' }}
                      >
                        Filtrar
                      </button>
                    </div>

                    <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e3a5f' }}>
                      Total Facturas: {facturas.length}
                    </span>
                  </div>

                  {/* Tabla de Facturas */}
                  <div style={{ backgroundColor: '#ffffff', borderRadius: '0 0 10px 10px', overflowX: 'auto', border: '1px solid #cbd5e1', borderTop: 'none', marginBottom: '36px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#1e3a5f', color: '#ffffff' }}>
                          <th style={{ padding: '10px 14px' }}>Consecutivo</th>
                          <th style={{ padding: '10px 14px' }}>Cliente Titular</th>
                          <th style={{ padding: '10px 14px' }}>Cédula / NIT</th>
                          <th style={{ padding: '10px 14px' }}>Emisión</th>
                          <th style={{ padding: '10px 14px' }}>Vencimiento</th>
                          <th style={{ padding: '10px 14px', textAlign: 'right' }}>Total Facturado</th>
                          <th style={{ padding: '10px 14px', textAlign: 'center' }}>Estado y Pago</th>
                          <th style={{ padding: '10px 14px', textAlign: 'center' }}>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {facturas.length === 0 ? (
                          <tr>
                            <td colSpan="8" style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                              No hay facturas que coincidan con el filtro.
                            </td>
                          </tr>
                        ) : (
                          facturas.map((f) => {
                            const est = f.estado_calculado || f.estado;
                            const esPendiente = est === 'pendiente_por_pagar';
                            const esPagada = est === 'pagada';
                            const esAnulada = est === 'anulada';
                            const esVencida = est === 'vencida';

                            return (
                              <tr key={f.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                <td style={{ padding: '10px 14px', fontWeight: 'bold', color: '#1e3a5f' }}>
                                  {f.numero_completo}
                                </td>
                                <td style={{ padding: '10px 14px', fontWeight: '600' }}>{f.cliente_nombre}</td>
                                <td style={{ padding: '10px 14px' }}>{f.cliente_documento}</td>
                                <td style={{ padding: '10px 14px' }}>
                                  {f.fecha_emision ? new Date(f.fecha_emision).toLocaleDateString('es-CO') : '-'}
                                </td>
                                <td style={{ padding: '10px 14px', color: esVencida ? '#dc2626' : 'inherit' }}>
                                  {f.fecha_vencimiento ? new Date(f.fecha_vencimiento).toLocaleDateString('es-CO') : '-'}
                                </td>
                                <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 'bold' }}>
                                  ${Number(f.total).toLocaleString('es-CO', { minimumFractionDigits: 2 })}
                                </td>
                                <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                                  <span
                                    style={{
                                      display: 'inline-block',
                                      padding: '3px 8px',
                                      borderRadius: '10px',
                                      fontSize: '11px',
                                      fontWeight: 'bold',
                                      backgroundColor: esPagada ? '#dcfce7' : esAnulada ? '#fee2e2' : esVencida ? '#fef3c7' : '#e0f2fe',
                                      color: esPagada ? '#15803d' : esAnulada ? '#b91c1c' : esVencida ? '#b45309' : '#0369a1',
                                    }}
                                  >
                                    {esPagada ? '✓ Pagada' : esAnulada ? '✕ Anulada' : esVencida ? '⚠️ Vencida' : '⏳ Pendiente por pagar'}
                                  </span>
                                  {esPagada && f.fecha_pago && (
                                    <div style={{ fontSize: '10px', color: '#15803d', marginTop: '3px' }}>
                                      Pagada: {new Date(f.fecha_pago).toLocaleDateString('es-CO')}
                                    </div>
                                  )}
                                </td>
                                <td style={{ padding: '10px 14px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                  <button
                                    className="btn-plan btn-comprar"
                                    style={{ width: 'auto', padding: '5px 10px', fontSize: '11px', margin: '0 4px 0 0', backgroundColor: '#0284c7' }}
                                    onClick={() => apiService.descargarFacturaPdf(f.id, f.numero_completo)}
                                    title="Descargar directamente el archivo en formato .PDF"
                                  >
                                    📥 Descargar PDF
                                  </button>
                                  <button
                                    className="btn-plan btn-llamar"
                                    style={{ width: 'auto', padding: '5px 10px', fontSize: '11px', margin: '0 4px 0 0' }}
                                    onClick={() => handleVerDetalleFactura(f)}
                                    title="Ver comprobante en pantalla"
                                  >
                                    👁️ Ver
                                  </button>
                                  {(esPendiente || esVencida) && (
                                    <>
                                      <button
                                        className="btn-plan btn-comprar"
                                        style={{ width: 'auto', padding: '5px 10px', fontSize: '11px', margin: '0 4px 0 0', backgroundColor: '#16a34a' }}
                                        onClick={() => handleConfirmarPagoManual(f.id, f.total)}
                                        title="Registrar pago recibido y cambiar estado a Pagada"
                                      >
                                        ✓ Marcar como Pagada
                                      </button>
                                      <button
                                        style={{ backgroundColor: '#fee2e2', color: '#b91c1c', border: '1px solid #f87171', borderRadius: '4px', padding: '5px 8px', fontSize: '11px', cursor: 'pointer', fontWeight: 'bold' }}
                                        onClick={() => setModalAnularFactura(f)}
                                        title="Anular factura"
                                      >
                                        Anular
                                      </button>
                                    </>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* =============================================================
                      SECCIÓN 4: REGISTRO DE CARTERA Y PAGOS POR CLIENTE
                      ============================================================= */}
                  <div style={{ backgroundColor: '#ffffff', padding: '24px', borderRadius: '12px', border: '1px solid #cbd5e1', boxShadow: '0 2px 10px rgba(0,0,0,0.04)', marginBottom: '24px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                      <div>
                        <h4 style={{ margin: 0, color: '#1e3a5f', fontSize: '18px', fontWeight: 'bold' }}>
                          📊 Registro de Cartera y Pagos por Cliente
                        </h4>
                        <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '13px' }}>
                          Registro centralizado para el administrador: consulta quién ha pagado, cuánto ha pagado y cuánto debe cada persona en tiempo real.
                        </p>
                      </div>

                      <input
                        type="text"
                        placeholder="Buscar cliente en cartera..."
                        className="form-input"
                        style={{ width: '250px', padding: '8px 12px', fontSize: '13px' }}
                        value={busquedaCartera}
                        onChange={(e) => setBusquedaCartera(e.target.value)}
                      />
                    </div>

                    {/* Tarjetas KPI de Totales de la Empresa */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
                      <div style={{ backgroundColor: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                        <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 'bold', textTransform: 'uppercase' }}>
                          Total Facturado Acumulado
                        </div>
                        <div style={{ fontSize: '22px', fontWeight: '800', color: '#1e3a5f', marginTop: '6px' }}>
                          ${Number(carteraClientes.totales_empresa?.gran_total_facturado || 0).toLocaleString('es-CO')} COP
                        </div>
                        <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>Todas las facturas emitidas</div>
                      </div>

                      <div style={{ backgroundColor: '#f0fdf4', padding: '16px', borderRadius: '10px', border: '1px solid #bbf7d0', textAlign: 'center' }}>
                        <div style={{ fontSize: '12px', color: '#166534', fontWeight: 'bold', textTransform: 'uppercase' }}>
                          Total Pagado a la Empresa
                        </div>
                        <div style={{ fontSize: '22px', fontWeight: '800', color: '#15803d', marginTop: '6px' }}>
                          ${Number(carteraClientes.totales_empresa?.gran_total_pagado || 0).toLocaleString('es-CO')} COP
                        </div>
                        <div style={{ fontSize: '11px', color: '#166534', marginTop: '4px' }}>Recaudado exitosamente</div>
                      </div>

                      <div style={{ backgroundColor: '#fef2f2', padding: '16px', borderRadius: '10px', border: '1px solid #fecaca', textAlign: 'center' }}>
                        <div style={{ fontSize: '12px', color: '#991b1b', fontWeight: 'bold', textTransform: 'uppercase' }}>
                          Total Cartera por Cobrar (Deuda)
                        </div>
                        <div style={{ fontSize: '22px', fontWeight: '800', color: '#b91c1c', marginTop: '6px' }}>
                          ${Number(carteraClientes.totales_empresa?.gran_total_por_cobrar || 0).toLocaleString('es-CO')} COP
                        </div>
                        <div style={{ fontSize: '11px', color: '#991b1b', marginTop: '4px' }}>Pendiente por pagar a la empresa</div>
                      </div>
                    </div>

                    {/* Tabla de Cartera por Cliente */}
                    <div style={{ overflowX: 'auto', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#0f172a', color: '#ffffff' }}>
                            <th style={{ padding: '10px 14px' }}>Cliente Titular</th>
                            <th style={{ padding: '10px 14px' }}>Documento</th>
                            <th style={{ padding: '10px 14px' }}>Contacto</th>
                            <th style={{ padding: '10px 14px', textAlign: 'right' }}>Total Facturado</th>
                            <th style={{ padding: '10px 14px', textAlign: 'right' }}>Total Pagado</th>
                            <th style={{ padding: '10px 14px', textAlign: 'right' }}>Saldo que Debe</th>
                            <th style={{ padding: '10px 14px', textAlign: 'center' }}>Facturas (P/P)</th>
                            <th style={{ padding: '10px 14px', textAlign: 'center' }}>Último Pago</th>
                            <th style={{ padding: '10px 14px', textAlign: 'center' }}>Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(() => {
                            const clientesFiltrados = (carteraClientes.clientes || []).filter((c) => {
                              if (!busquedaCartera) return true;
                              const q = busquedaCartera.toLowerCase();
                              return (
                                (c.cliente_nombre && c.cliente_nombre.toLowerCase().includes(q)) ||
                                (c.cliente_documento && c.cliente_documento.toLowerCase().includes(q)) ||
                                (c.cliente_correo && c.cliente_correo.toLowerCase().includes(q))
                              );
                            });

                            if (clientesFiltrados.length === 0) {
                              return (
                                <tr>
                                  <td colSpan="9" style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                                    No se encontraron clientes registrados en la cartera.
                                  </td>
                                </tr>
                              );
                            }

                            return clientesFiltrados.map((c) => {
                              const debe = Number(c.total_debe) || 0;
                              const pagado = Number(c.total_pagado) || 0;
                              const facturado = Number(c.total_facturado) || 0;
                              const tieneDeuda = debe > 0;

                              return (
                                <tr key={c.usuario_id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: tieneDeuda ? '#fffbfb' : '#ffffff' }}>
                                  <td style={{ padding: '10px 14px', fontWeight: 'bold', color: '#1e3a5f' }}>
                                    {c.cliente_nombre}
                                  </td>
                                  <td style={{ padding: '10px 14px' }}>C.C. {c.cliente_documento}</td>
                                  <td style={{ padding: '10px 14px', fontSize: '12px', color: '#64748b' }}>
                                    <div>{c.cliente_correo}</div>
                                    <div>{c.cliente_telefono || '-'}</div>
                                  </td>
                                  <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: '600' }}>
                                    ${facturado.toLocaleString('es-CO')}
                                  </td>
                                  <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 'bold', color: '#15803d' }}>
                                    ${pagado.toLocaleString('es-CO')}
                                  </td>
                                  <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: '800', color: tieneDeuda ? '#dc2626' : '#15803d' }}>
                                    ${debe.toLocaleString('es-CO')}
                                  </td>
                                  <td style={{ padding: '10px 14px', textAlign: 'center', fontSize: '12px' }}>
                                    <span style={{ color: '#15803d', fontWeight: 'bold' }}>{c.cant_pagadas} pagadas</span> / <span style={{ color: tieneDeuda ? '#b91c1c' : '#64748b', fontWeight: tieneDeuda ? 'bold' : 'normal' }}>{c.cant_pendientes} pendientes</span>
                                  </td>
                                  <td style={{ padding: '10px 14px', textAlign: 'center', fontSize: '11px', color: '#64748b' }}>
                                    {c.ultimo_pago_fecha ? new Date(c.ultimo_pago_fecha).toLocaleDateString('es-CO') : 'Sin pagos'}
                                  </td>
                                  <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                                    <span
                                      style={{
                                        display: 'inline-block',
                                        padding: '3px 8px',
                                        borderRadius: '10px',
                                        fontSize: '11px',
                                        fontWeight: 'bold',
                                        backgroundColor: tieneDeuda ? '#fee2e2' : '#dcfce7',
                                        color: tieneDeuda ? '#b91c1c' : '#15803d',
                                      }}
                                    >
                                      {tieneDeuda ? '⚠️ Con Deuda' : '✓ Al Día'}
                                    </span>
                                  </td>
                                </tr>
                              );
                            });
                          })()}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================
                  TAB 2: CLIENTES / USUARIOS ISP (RF-01, RF-05, RF-06)
                  ============================================================= */}
              {adminTab === 'usuarios' && (
                <div>
                  {/* Formulario de Registro de Nuevo Cliente */}
                  <div style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '10px', border: '1px solid #cbd5e1', marginBottom: '24px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                    <h4 style={{ margin: '0 0 14px', color: '#1e3a5f', fontSize: '16px' }}>
                      👤 Registrar Nuevo Cliente Suscriptor (Tabla `usuarios` - RF-01, RNF-16)
                    </h4>
                    <form onSubmit={handleCrearUsuario} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                      <input
                        type="text"
                        required
                        className="form-input"
                        placeholder="Nombres"
                        value={nuevoCliente.nombres}
                        onChange={(e) => setNuevoCliente({ ...nuevoCliente, nombres: e.target.value })}
                      />
                      <input
                        type="text"
                        required
                        className="form-input"
                        placeholder="Apellidos"
                        value={nuevoCliente.apellidos}
                        onChange={(e) => setNuevoCliente({ ...nuevoCliente, apellidos: e.target.value })}
                      />
                      <input
                        type="text"
                        required
                        className="form-input"
                        placeholder="Cédula de Ciudadanía"
                        value={nuevoCliente.numero_documento}
                        onChange={(e) => setNuevoCliente({ ...nuevoCliente, numero_documento: e.target.value })}
                      />
                      <input
                        type="email"
                        required
                        className="form-input"
                        placeholder="Correo Electrónico (Usuario)"
                        value={nuevoCliente.correo}
                        onChange={(e) => setNuevoCliente({ ...nuevoCliente, correo: e.target.value })}
                      />
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                        <input
                          type={mostrarClaveCrear ? 'text' : 'password'}
                          required
                          className="form-input"
                          placeholder="Contraseña Inicial"
                          title="Contraseña inicial asignada al cliente para acceder al portal"
                          value={nuevoCliente.password}
                          onChange={(e) => setNuevoCliente({ ...nuevoCliente, password: e.target.value })}
                          style={{ width: '100%', paddingRight: '36px' }}
                        />
                        <button
                          type="button"
                          onClick={() => setMostrarClaveCrear(!mostrarClaveCrear)}
                          style={{
                            position: 'absolute',
                            right: '8px',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: '13px',
                          }}
                          title={mostrarClaveCrear ? 'Ocultar contraseña' : 'Ver contraseña'}
                        >
                          {mostrarClaveCrear ? '🙈' : '👁️'}
                        </button>
                      </div>
                      <input
                        type="tel"
                        required
                        className="form-input"
                        placeholder="Teléfono Móvil"
                        value={nuevoCliente.telefono}
                        onChange={(e) => setNuevoCliente({ ...nuevoCliente, telefono: e.target.value })}
                      />
                      <input
                        type="text"
                        required
                        className="form-input"
                        placeholder="Dirección de Instalación"
                        value={nuevoCliente.direccion}
                        onChange={(e) => setNuevoCliente({ ...nuevoCliente, direccion: e.target.value })}
                      />
                      <select
                        className="form-select"
                        value={nuevoCliente.estrato}
                        onChange={(e) => setNuevoCliente({ ...nuevoCliente, estrato: Number(e.target.value) })}
                      >
                        <option value={1}>Estrato 1</option>
                        <option value={2}>Estrato 2</option>
                        <option value={3}>Estrato 3 (Típico)</option>
                        <option value={4}>Estrato 4</option>
                        <option value={5}>Estrato 5</option>
                        <option value={6}>Estrato 6</option>
                      </select>

                      <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc', padding: '8px 12px', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '12px', color: '#475569' }}>
                        <span>💡 <strong>Acceso del Cliente:</strong> Usuario = Correo o Cédula | Contraseña asignada = <code>{nuevoCliente.password || 'Cliente2026*'}</code></span>
                        <span style={{ color: '#059669', fontWeight: 'bold' }}>✉️ Se despacha notificación automática al correo registrado</span>
                      </div>

                      <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#1e3a5f' }}>
                        <input
                          type="checkbox"
                          id="habeasDataCliente"
                          checked={nuevoCliente.autoriza_datos}
                          onChange={(e) => setNuevoCliente({ ...nuevoCliente, autoriza_datos: e.target.checked })}
                          required
                        />
                        <label htmlFor="habeasDataCliente">
                          RNF-16: Autorización expresa del titular para tratamiento de datos personales (Habeas Data Ley 1581)
                        </label>
                      </div>

                      <button type="submit" className="btn-plan btn-comprar" style={{ gridColumn: '1 / -1', margin: '4px 0 0', padding: '10px' }}>
                        + Registrar Usuario ISP en Base de Datos Relacional
                      </button>
                    </form>
                  </div>

                  {/* Barra de Búsqueda de Usuarios ISP */}
                  <div style={{ backgroundColor: '#ffffff', padding: '16px 20px', borderRadius: '10px 10px 0 0', border: '1px solid #cbd5e1', borderBottom: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        cargarDatosPestaña();
                      }}
                      style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}
                    >
                      <input
                        type="text"
                        placeholder="Buscar por nombres, apellidos, cédula o ID..."
                        className="form-input"
                        style={{ width: '320px', padding: '8px 12px', fontSize: '13px' }}
                        value={busquedaUsuario}
                        onChange={(e) => setBusquedaUsuario(e.target.value)}
                      />
                      <button
                        type="submit"
                        className="btn-plan btn-llamar"
                        style={{ width: 'auto', padding: '8px 14px', margin: 0, fontSize: '12px' }}
                      >
                        🔍 Buscar
                      </button>
                      {busquedaUsuario && (
                        <button
                          type="button"
                          onClick={() => {
                            setBusquedaUsuario('');
                            apiService.listarUsuarios('', filtroEstadoUsuario).then(res => {
                              if (res.success) setUsuarios(res.data);
                            });
                          }}
                          style={{
                            backgroundColor: '#f1f5f9',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            padding: '6px 10px',
                            fontSize: '11px',
                            cursor: 'pointer',
                            color: '#64748b'
                          }}
                        >
                          ✕ Limpiar
                        </button>
                      )}
                    </form>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <button
                        type="button"
                        onClick={() => setAdminTab('auditoria')}
                        style={{
                          backgroundColor: '#eff6ff',
                          color: '#1d4ed8',
                          border: '1px solid #bfdbfe',
                          borderRadius: '6px',
                          padding: '6px 14px',
                          fontSize: '12px',
                          fontWeight: 'bold',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                        title="Consultar historial legal e inmutable de auditoría y justificaciones"
                      >
                        📜 Ver Historial de Auditoría
                      </button>
                      <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e3a5f' }}>
                        Usuarios Registrados: {usuariosFiltrados.length}
                      </span>
                    </div>
                  </div>

                  {/* Tabla de Usuarios ISP */}
                  <div style={{ backgroundColor: '#ffffff', borderRadius: '0 0 10px 10px', overflowX: 'auto', border: '1px solid #cbd5e1', borderTop: 'none' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#1e3a5f', color: '#ffffff' }}>
                          <th style={{ padding: '10px 14px' }}>ID</th>
                          <th style={{ padding: '10px 14px' }}>Nombres y Apellidos</th>
                          <th style={{ padding: '10px 14px' }}>Documento</th>
                          <th style={{ padding: '10px 14px' }}>Correo</th>
                          <th style={{ padding: '10px 14px' }}>Teléfono</th>
                          <th style={{ padding: '10px 14px' }}>Dirección</th>
                          <th style={{ padding: '10px 14px' }}>Estrato</th>
                          <th style={{ padding: '10px 14px', textAlign: 'center' }}>Rango</th>
                          <th style={{ padding: '10px 14px', textAlign: 'center' }}>Estado</th>
                          <th style={{ padding: '10px 14px', textAlign: 'center' }}>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {usuariosFiltrados.length === 0 ? (
                          <tr>
                            <td colSpan={10} style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>
                              No se encontraron usuarios con el término "{busquedaUsuario}". Intenta buscar por nombre, apellido, cédula o ID.
                            </td>
                          </tr>
                        ) : (
                          usuariosFiltrados.map((u) => {
                            const rangoActual = u.rango || 'visitante';
                            return (
                              <tr key={u.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                <td style={{ padding: '10px 14px', fontWeight: 'bold', fontFamily: 'monospace', color: '#4f46e5', fontSize: '12px' }}>
                                  {u.id}
                                </td>
                                <td style={{ padding: '10px 14px', fontWeight: 'bold', color: '#1e3a5f' }}>
                                  {u.nombres} {u.apellidos}
                                </td>
                                <td style={{ padding: '10px 14px' }}>{u.numero_documento}</td>
                                <td style={{ padding: '10px 14px', color: '#475569' }}>{u.correo}</td>
                                <td style={{ padding: '10px 14px' }}>{u.telefono || '-'}</td>
                                <td style={{ padding: '10px 14px' }}>{u.direccion || '-'}</td>
                                <td style={{ padding: '10px 14px' }}>Estrato {u.estrato}</td>
                                <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                                  <span
                                    style={{
                                      display: 'inline-block',
                                      padding: '3px 8px',
                                      borderRadius: '10px',
                                      fontSize: '11px',
                                      fontWeight: 'bold',
                                      textTransform: 'uppercase',
                                      backgroundColor:
                                        rangoActual === 'administrador'
                                          ? '#ede9fe'
                                          : rangoActual === 'cliente'
                                            ? '#dcfce7'
                                            : '#fef3c7',
                                      color:
                                        rangoActual === 'administrador'
                                          ? '#6d28d9'
                                          : rangoActual === 'cliente'
                                            ? '#15803d'
                                            : '#b45309',
                                    }}
                                  >
                                    {rangoActual}
                                  </span>
                                </td>
                                <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                                  <span
                                    style={{
                                      display: 'inline-block',
                                      padding: '3px 8px',
                                      borderRadius: '10px',
                                      fontSize: '11px',
                                      fontWeight: 'bold',
                                      backgroundColor: u.activo ? '#dcfce7' : '#fee2e2',
                                      color: u.activo ? '#15803d' : '#b91c1c',
                                    }}
                                  >
                                    {u.activo ? 'Activo' : 'Inactivo'}
                                  </span>
                                </td>
                                <td style={{ padding: '10px 14px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                  <button
                                    className="btn-plan btn-llamar"
                                    style={{ width: 'auto', padding: '4px 10px', fontSize: '11px', margin: '0 4px 0 0' }}
                                    onClick={() => {
                                      setUsuarioEditando({ ...u });
                                      setMotivoEdicionUsuario('');
                                    }}
                                    title="Modificar datos del cliente (requiere motivo de seguridad)"
                                  >
                                    Editar
                                  </button>
                                  <button
                                    style={{
                                      backgroundColor: '#eff6ff',
                                      color: '#2563eb',
                                      border: '1px solid #93c5fd',
                                      borderRadius: '4px',
                                      padding: '4px 8px',
                                      fontSize: '11px',
                                      cursor: 'pointer',
                                      fontWeight: 'bold',
                                      margin: '0 4px 0 0',
                                    }}
                                    title="Restablecer contraseña por olvido del usuario"
                                    onClick={() => {
                                      setUsuarioResetClave(u);
                                      setNuevaClaveInput(`Sonic${Math.floor(1000 + Math.random() * 9000)}*`);
                                      setMotivoResetInput('Solicitud formal de recuperación de contraseña por olvido');
                                    }}
                                  >
                                    🔑 Clave
                                  </button>
                                  <button
                                    style={{
                                      backgroundColor: u.activo ? '#fef2f2' : '#f0fdf4',
                                      color: u.activo ? '#b91c1c' : '#15803d',
                                      border: `1px solid ${u.activo ? '#f87171' : '#86efac'}`,
                                      borderRadius: '4px',
                                      padding: '4px 8px',
                                      fontSize: '11px',
                                      cursor: 'pointer',
                                      fontWeight: 'bold',
                                    }}
                                    onClick={() => handleToggleEstadoUsuario(u)}
                                  >
                                    {u.activo ? 'Desactivar' : 'Activar'}
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* =============================================================
                  TAB 3: ADMINISTRADORES DEL SISTEMA (RF-01, RF-05, RF-06)
                  ============================================================= */}
              {adminTab === 'admins' && (
                <div>
                  {/* Formulario de Nuevo Administrador */}
                  <div style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '10px', border: '1px solid #cbd5e1', marginBottom: '24px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                    <h4 style={{ margin: '0 0 14px', color: '#1e3a5f', fontSize: '16px' }}>
                      🛡️ Registrar Nuevo Administrador (Tabla `administradores`)
                    </h4>
                    <form onSubmit={handleCrearAdmin} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                      <input
                        type="text"
                        required
                        className="form-input"
                        placeholder="Nombres"
                        value={nuevoAdmin.nombres}
                        onChange={(e) => setNuevoAdmin({ ...nuevoAdmin, nombres: e.target.value })}
                      />
                      <input
                        type="text"
                        required
                        className="form-input"
                        placeholder="Apellidos"
                        value={nuevoAdmin.apellidos}
                        onChange={(e) => setNuevoAdmin({ ...nuevoAdmin, apellidos: e.target.value })}
                      />
                      <input
                        type="text"
                        required
                        className="form-input"
                        placeholder="Cédula de Identidad"
                        value={nuevoAdmin.numero_documento}
                        onChange={(e) => setNuevoAdmin({ ...nuevoAdmin, numero_documento: e.target.value })}
                      />
                      <input
                        type="email"
                        required
                        className="form-input"
                        placeholder="Correo Electrónico (ej. admin@gmail.com)"
                        value={nuevoAdmin.correo}
                        onChange={(e) => setNuevoAdmin({ ...nuevoAdmin, correo: e.target.value })}
                      />
                      <input
                        type="text"
                        required
                        className="form-input"
                        placeholder="Cargo Institucional"
                        value={nuevoAdmin.cargo}
                        onChange={(e) => setNuevoAdmin({ ...nuevoAdmin, cargo: e.target.value })}
                      />
                      <input
                        type="password"
                        required
                        className="form-input"
                        placeholder="Contraseña Inicial (mínimo 6)"
                        value={nuevoAdmin.password}
                        onChange={(e) => setNuevoAdmin({ ...nuevoAdmin, password: e.target.value })}
                      />
                      <button type="submit" className="btn-plan btn-comprar" style={{ gridColumn: '1 / -1', margin: '4px 0 0', padding: '10px' }}>
                        + Registrar Administrador en Base de Datos
                      </button>
                    </form>
                  </div>

                  {/* Tabla de Administradores */}
                  <div style={{ backgroundColor: '#ffffff', borderRadius: '10px', overflowX: 'auto', border: '1px solid #cbd5e1' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#1e3a5f', color: '#ffffff' }}>
                          <th style={{ padding: '10px 14px' }}>Administrador</th>
                          <th style={{ padding: '10px 14px' }}>Cédula</th>
                          <th style={{ padding: '10px 14px' }}>Correo Electrónico</th>
                          <th style={{ padding: '10px 14px' }}>Cargo</th>
                          <th style={{ padding: '10px 14px', textAlign: 'center' }}>Estado</th>
                          <th style={{ padding: '10px 14px', textAlign: 'center' }}>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {administradores.map((a) => (
                          <tr key={a.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                            <td style={{ padding: '10px 14px', fontWeight: 'bold' }}>{a.nombres} {a.apellidos}</td>
                            <td style={{ padding: '10px 14px' }}>{a.numero_documento}</td>
                            <td style={{ padding: '10px 14px' }}>{a.correo}</td>
                            <td style={{ padding: '10px 14px', color: '#1e3a5f', fontWeight: '600' }}>{a.cargo}</td>
                            <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                              <span
                                style={{
                                  display: 'inline-block',
                                  padding: '3px 8px',
                                  borderRadius: '10px',
                                  fontSize: '11px',
                                  fontWeight: 'bold',
                                  backgroundColor: a.activo ? '#dcfce7' : '#fee2e2',
                                  color: a.activo ? '#15803d' : '#b91c1c',
                                }}
                              >
                                {a.activo ? 'Activo' : 'Inactivo'}
                              </span>
                            </td>
                            <td style={{ padding: '10px 14px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              <button
                                className="btn-plan btn-llamar"
                                style={{ width: 'auto', padding: '4px 10px', fontSize: '11px', margin: '0 4px 0 0' }}
                                onClick={() => setAdminEditando(a)}
                              >
                                Editar
                              </button>
                              <button
                                style={{
                                  backgroundColor: a.activo ? '#fef2f2' : '#f0fdf4',
                                  color: a.activo ? '#b91c1c' : '#15803d',
                                  border: `1px solid ${a.activo ? '#f87171' : '#86efac'}`,
                                  borderRadius: '4px',
                                  padding: '4px 8px',
                                  fontSize: '11px',
                                  cursor: 'pointer',
                                  fontWeight: 'bold',
                                }}
                                onClick={() => handleToggleEstadoAdmin(a)}
                              >
                                {a.activo ? 'Desactivar' : 'Activar'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* =============================================================
                  TAB 4: CREACIÓN Y GENERACIÓN DE REPORTES EMPRESARIALES
                  ============================================================= */}
              {adminTab === 'reportes' && (() => {
                const totalFacturado = facturas.reduce((acc, f) => acc + (Number(f.total) || 0), 0);
                const totalPagado = facturas.filter(f => f.estado === 'pagada').reduce((acc, f) => acc + (Number(f.total) || 0), 0);
                const totalPendiente = facturas.filter(f => f.estado === 'pendiente_por_pagar').reduce((acc, f) => acc + (Number(f.total) || 0), 0);
                const facturasAnuladas = facturas.filter(f => f.estado === 'anulada').length;

                const exportarCSV = () => {
                  let csv = 'ID,Consecutivo,Cliente,Documento,Fecha_Emision,Fecha_Vencimiento,Total_COP,Estado\n';
                  facturas.forEach(f => {
                    csv += `"${f.id}","${f.numero_completo}","${f.cliente_nombre || ''}","${f.cliente_documento || ''}","${f.fecha_emision}","${f.fecha_vencimiento}","${f.total}","${f.estado}"\n`;
                  });
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `Reporte_Facturacion_INTER_SONIC_${new Date().toISOString().slice(0, 10)}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                };

                return (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
                      <div>
                        <h4 style={{ margin: 0, color: '#1e3a5f', fontSize: '18px' }}>
                          📊 Centro de Generación de Reportes Financieros y de Suscriptores
                        </h4>
                        <span style={{ fontSize: '12px', color: '#64748b' }}>
                          Consolidado contable y financiero en tiempo real INTER-SONIC S.A.S.
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '10px' }}>
                        <button
                          onClick={exportarCSV}
                          style={{
                            backgroundColor: '#10b981',
                            color: '#ffffff',
                            border: 'none',
                            padding: '10px 16px',
                            borderRadius: '8px',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '13px',
                          }}
                        >
                          📥 Exportar Reporte a Excel / CSV
                        </button>
                        <button
                          onClick={() => window.print()}
                          style={{
                            backgroundColor: '#1e3a5f',
                            color: '#ffffff',
                            border: 'none',
                            padding: '10px 16px',
                            borderRadius: '8px',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '13px',
                          }}
                        >
                          🖨️ Imprimir Informe
                        </button>
                      </div>
                    </div>

                    {/* Tarjetas de Indicadores */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
                      <div style={{ backgroundColor: '#ffffff', padding: '18px', borderRadius: '10px', border: '1px solid #cbd5e1', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
                        <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold', textTransform: 'uppercase' }}>Total Facturado Emitido</span>
                        <div style={{ fontSize: '22px', fontWeight: 'bold', color: '#1e3a5f', marginTop: '6px' }}>
                          ${totalFacturado.toLocaleString('es-CO')} COP
                        </div>
                        <span style={{ fontSize: '11px', color: '#64748b' }}>{facturas.length} Facturas registradas</span>
                      </div>

                      <div style={{ backgroundColor: '#ffffff', padding: '18px', borderRadius: '10px', border: '1px solid #cbd5e1', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
                        <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 'bold', textTransform: 'uppercase' }}>Total Recaudado (Pagadas)</span>
                        <div style={{ fontSize: '22px', fontWeight: 'bold', color: '#15803d', marginTop: '6px' }}>
                          ${totalPagado.toLocaleString('es-CO')} COP
                        </div>
                        <span style={{ fontSize: '11px', color: '#15803d' }}>
                          {facturas.filter(f => f.estado === 'pagada').length} Pagos procesados
                        </span>
                      </div>

                      <div style={{ backgroundColor: '#ffffff', padding: '18px', borderRadius: '10px', border: '1px solid #cbd5e1', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
                        <span style={{ fontSize: '11px', color: '#b45309', fontWeight: 'bold', textTransform: 'uppercase' }}>Cartera Pendiente de Pago</span>
                        <div style={{ fontSize: '22px', fontWeight: 'bold', color: '#f59e0b', marginTop: '6px' }}>
                          ${totalPendiente.toLocaleString('es-CO')} COP
                        </div>
                        <span style={{ fontSize: '11px', color: '#b45309' }}>
                          {facturas.filter(f => f.estado === 'pendiente_por_pagar').length} Facturas por cobrar
                        </span>
                      </div>

                      <div style={{ backgroundColor: '#ffffff', padding: '18px', borderRadius: '10px', border: '1px solid #cbd5e1', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
                        <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold', textTransform: 'uppercase' }}>Suscriptores ISP Totales</span>
                        <div style={{ fontSize: '22px', fontWeight: 'bold', color: '#4caf50', marginTop: '6px' }}>
                          {usuarios.length} Clientes
                        </div>
                        <span style={{ fontSize: '11px', color: '#64748b' }}>
                          {facturasAnuladas} facturas anuladas
                        </span>
                      </div>
                    </div>

                    {/* Tabla Resumen de Facturación para Auditoría */}
                    <div style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '10px', border: '1px solid #cbd5e1', marginBottom: '20px' }}>
                      <h5 style={{ margin: '0 0 14px', color: '#1e3a5f', fontSize: '15px' }}>
                        📋 Detalle Consolidado de Facturas para Informe Contable
                      </h5>
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>
                              <th style={{ padding: '10px' }}>Consecutivo</th>
                              <th style={{ padding: '10px' }}>Titular Suscriptor</th>
                              <th style={{ padding: '10px' }}>Documento</th>
                              <th style={{ padding: '10px' }}>Emisión</th>
                              <th style={{ padding: '10px' }}>Vencimiento</th>
                              <th style={{ padding: '10px' }}>Total Facturado</th>
                              <th style={{ padding: '10px' }}>Estado Contable</th>
                            </tr>
                          </thead>
                          <tbody>
                            {facturas.map(f => (
                              <tr key={f.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                <td style={{ padding: '10px', fontWeight: 'bold', color: '#1e3a5f' }}>{f.numero_completo}</td>
                                <td style={{ padding: '10px' }}>{f.cliente_nombre || 'Suscriptor'}</td>
                                <td style={{ padding: '10px' }}>{f.cliente_documento || '-'}</td>
                                <td style={{ padding: '10px' }}>{f.fecha_emision ? new Date(f.fecha_emision).toLocaleDateString('es-CO') : '-'}</td>
                                <td style={{ padding: '10px' }}>{f.fecha_vencimiento ? new Date(f.fecha_vencimiento).toLocaleDateString('es-CO') : '-'}</td>
                                <td style={{ padding: '10px', fontWeight: 'bold', color: '#1e3a5f' }}>${Number(f.total).toLocaleString('es-CO')}</td>
                                <td style={{ padding: '10px' }}>
                                  <span style={{
                                    fontSize: '11px',
                                    fontWeight: 'bold',
                                    padding: '3px 8px',
                                    borderRadius: '10px',
                                    backgroundColor: f.estado === 'pagada' ? '#dcfce7' : f.estado === 'anulada' ? '#fee2e2' : '#fef3c7',
                                    color: f.estado === 'pagada' ? '#15803d' : f.estado === 'anulada' ? '#b91c1c' : '#b45309',
                                  }}>
                                    {f.estado === 'pagada' ? '✓ Pagada' : f.estado === 'anulada' ? '✕ Anulada' : '⏳ Pendiente'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* =============================================================
                  TAB 5: ADMISIONES, SOLICITUDES Y GESTIÓN DE RANGOS
                  ============================================================= */}
              {adminTab === 'admisiones' && (
                <div>
                  {/* Tarjetas de Indicadores de Admisiones */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
                    <div style={{ backgroundColor: '#ffffff', padding: '18px', borderRadius: '10px', border: '1px solid #cbd5e1', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
                      <span style={{ fontSize: '11px', color: '#f59e0b', fontWeight: 'bold', textTransform: 'uppercase' }}>Visitantes Registrados</span>
                      <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#b45309', marginTop: '6px' }}>
                        {usuarios.filter(u => (u.rango || 'visitante') === 'visitante').length}
                      </div>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>En proceso de evaluación</span>
                    </div>

                    <div style={{ backgroundColor: '#ffffff', padding: '18px', borderRadius: '10px', border: '1px solid #cbd5e1', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
                      <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 'bold', textTransform: 'uppercase' }}>Clientes Titulares</span>
                      <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#15803d', marginTop: '6px' }}>
                        {usuarios.filter(u => u.rango === 'cliente').length}
                      </div>
                      <span style={{ fontSize: '11px', color: '#15803d' }}>Con acceso a facturación y pagos</span>
                    </div>

                    <div style={{ backgroundColor: '#ffffff', padding: '18px', borderRadius: '10px', border: '1px solid #cbd5e1', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
                      <span style={{ fontSize: '11px', color: '#6366f1', fontWeight: 'bold', textTransform: 'uppercase' }}>Administradores Activos</span>
                      <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#4338ca', marginTop: '6px' }}>
                        {administradores.length}
                      </div>
                      <span style={{ fontSize: '11px', color: '#6366f1' }}>Privilegios de gestión global</span>
                    </div>

                    <div style={{ backgroundColor: '#ffffff', padding: '18px', borderRadius: '10px', border: '1px solid #cbd5e1', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
                      <span style={{ fontSize: '11px', color: '#dc2626', fontWeight: 'bold', textTransform: 'uppercase' }}>Solicitudes Pendientes</span>
                      <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#dc2626', marginTop: '6px' }}>
                        {solicitudes.filter(s => s.estado === 'pendiente').length}
                      </div>
                      <span style={{ fontSize: '11px', color: '#dc2626' }}>Por admitir o responder</span>
                    </div>
                  </div>

                  {/* Mensaje de Éxito Administrativo */}
                  {mensajeAdmin && (
                    <div style={{ backgroundColor: '#dcfce7', border: '1px solid #22c55e', color: '#15803d', padding: '14px 18px', borderRadius: '8px', fontSize: '14px', fontWeight: 'bold', marginBottom: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span>✅ {mensajeAdmin}</span>
                      <button onClick={() => setMensajeAdmin('')} style={{ background: 'none', border: 'none', color: '#15803d', cursor: 'pointer', fontWeight: 'bold', fontSize: '16px' }}>×</button>
                    </div>
                  )}

                  {/* SECCIÓN PRINCIPAL: BANDEJA DE SOLICITUDES DE VISITANTES (FLUJO A) */}
                  <div style={{ backgroundColor: '#ffffff', padding: '22px', borderRadius: '12px', border: '1px solid #cbd5e1', marginBottom: '24px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                      <div>
                        <h4 style={{ margin: 0, color: '#1e3a5f', fontSize: '17px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          🛡️ Solicitudes de Registro de Visitantes (Flujo A)
                          <span style={{ fontSize: '12px', padding: '2px 8px', borderRadius: '12px', backgroundColor: '#eff6ff', color: '#2563eb', fontWeight: 'bold' }}>
                            {solicitudesVisitantes.filter(s => s.estado === 'PENDIENTE_APROBACION').length} por aprobar
                          </span>
                        </h4>
                        <span style={{ fontSize: '12px', color: '#64748b' }}>
                          Revisión obligatoria de seguridad antes de autorizar el acceso al portal institucional
                        </span>
                      </div>

                      {/* Filtros de Solicitudes */}
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {[
                          { id: 'todas', label: 'Todas' },
                          { id: 'PENDIENTE_APROBACION', label: '⏳ Por Aprobar' },
                          { id: 'PENDIENTE_CORREO', label: '✉️ Pendiente Correo' },
                          { id: 'ACTIVO', label: '✅ Aprobadas' },
                          { id: 'RECHAZADO', label: '❌ Rechazadas' },
                          { id: 'VENCIDO', label: '⏰ Vencidas' },
                        ].map((filtro) => (
                          <button
                            key={filtro.id}
                            onClick={() => setFiltroSolicitudesVisitantes(filtro.id)}
                            style={{
                              padding: '5px 12px',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              fontSize: '11px',
                              fontWeight: 'bold',
                              backgroundColor: filtroSolicitudesVisitantes === filtro.id ? '#1e3a5f' : '#ffffff',
                              color: filtroSolicitudesVisitantes === filtro.id ? '#ffffff' : '#475569',
                              cursor: 'pointer',
                            }}
                          >
                            {filtro.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>
                            <th style={{ padding: '10px' }}>Fecha / IP</th>
                            <th style={{ padding: '10px' }}>Solicitante</th>
                            <th style={{ padding: '10px' }}>Documento / Celular</th>
                            <th style={{ padding: '10px' }}>Correo Electrónico</th>
                            <th style={{ padding: '10px' }}>Alertas de Seguridad</th>
                            <th style={{ padding: '10px' }}>Estado</th>
                            <th style={{ padding: '10px', textAlign: 'center' }}>Decisión del Administrador</th>
                          </tr>
                        </thead>
                        <tbody>
                          {solicitudesVisitantes.length === 0 ? (
                            <tr>
                              <td colSpan={7} style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                                No hay solicitudes de visitantes registradas en esta vista.
                              </td>
                            </tr>
                          ) : (
                            solicitudesVisitantes
                              .filter(s => filtroSolicitudesVisitantes === 'todas' || s.estado === filtroSolicitudesVisitantes)
                              .map(s => (
                                <tr key={s.id} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: s.alertas_seguridad?.length > 0 ? '#fffbeb' : 'transparent' }}>
                                  <td style={{ padding: '10px', color: '#64748b', fontSize: '11px' }}>
                                    <div>{s.creado_en ? new Date(s.creado_en).toLocaleString('es-CO') : '-'}</div>
                                    <div style={{ color: '#94a3b8' }}>IP: {s.ip_origen || '127.0.0.1'}</div>
                                  </td>
                                  <td style={{ padding: '10px', fontWeight: 'bold', color: '#1e3a5f' }}>
                                    {s.nombres} {s.apellidos}
                                    <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 'normal' }}>
                                      {s.direccion} (Estrato {s.estrato})
                                    </div>
                                  </td>
                                  <td style={{ padding: '10px', fontSize: '12px' }}>
                                    <div><strong>{s.tipo_doc_codigo || 'CC'}:</strong> {s.numero_documento}</div>
                                    <div style={{ color: '#059669' }}>📱 {s.telefono}</div>
                                  </td>
                                  <td style={{ padding: '10px', color: '#475569', fontSize: '12px' }}>
                                    {s.correo}
                                  </td>
                                  <td style={{ padding: '10px', maxWidth: '240px' }}>
                                    {s.alertas_seguridad && s.alertas_seguridad.length > 0 ? (
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                        {s.alertas_seguridad.map((alerta, idx) => (
                                          <span
                                            key={idx}
                                            style={{
                                              backgroundColor: '#fee2e2',
                                              border: '1px solid #f87171',
                                              color: '#b91c1c',
                                              padding: '3px 8px',
                                              borderRadius: '6px',
                                              fontSize: '11px',
                                              fontWeight: 'bold',
                                              display: 'inline-block',
                                            }}
                                          >
                                            ⚠️ {alerta}
                                          </span>
                                        ))}
                                      </div>
                                    ) : (
                                      <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 'bold' }}>
                                        ✓ Sin alertas de riesgo
                                      </span>
                                    )}
                                  </td>
                                  <td style={{ padding: '10px' }}>
                                    <span style={{
                                      fontSize: '11px',
                                      fontWeight: 'bold',
                                      padding: '4px 10px',
                                      borderRadius: '12px',
                                      backgroundColor:
                                        s.estado === 'ACTIVO' ? '#dcfce7' :
                                        s.estado === 'PENDIENTE_APROBACION' ? '#fef3c7' :
                                        s.estado === 'PENDIENTE_CORREO' ? '#eff6ff' :
                                        s.estado === 'RECHAZADO' ? '#fee2e2' : '#f1f5f9',
                                      color:
                                        s.estado === 'ACTIVO' ? '#15803d' :
                                        s.estado === 'PENDIENTE_APROBACION' ? '#b45309' :
                                        s.estado === 'PENDIENTE_CORREO' ? '#2563eb' :
                                        s.estado === 'RECHAZADO' ? '#b91c1c' : '#64748b',
                                      border: `1px solid ${
                                        s.estado === 'ACTIVO' ? '#86efac' :
                                        s.estado === 'PENDIENTE_APROBACION' ? '#fde68a' :
                                        s.estado === 'PENDIENTE_CORREO' ? '#bfdbfe' :
                                        s.estado === 'RECHAZADO' ? '#fca5a5' : '#cbd5e1'
                                      }`,
                                      display: 'inline-block',
                                    }}>
                                      {s.estado === 'ACTIVO' && '✓ Aprobado'}
                                      {s.estado === 'PENDIENTE_APROBACION' && '⏳ Por Aprobar'}
                                      {s.estado === 'PENDIENTE_CORREO' && '✉️ Pendiente Correo'}
                                      {s.estado === 'RECHAZADO' && '❌ Rechazado'}
                                      {s.estado === 'VENCIDO' && '⏰ Vencido'}
                                    </span>
                                    {s.motivo_rechazo && (
                                      <div style={{ fontSize: '11px', color: '#b91c1c', marginTop: '4px', fontStyle: 'italic' }}>
                                        Motivo: {s.motivo_rechazo}
                                      </div>
                                    )}
                                  </td>
                                  <td style={{ padding: '10px', textAlign: 'center' }}>
                                    {s.estado === 'PENDIENTE_APROBACION' ? (
                                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                                        <button
                                          onClick={() => handleAprobarVisitante(s.id)}
                                          disabled={procesandoRango}
                                          style={{
                                            backgroundColor: '#10b981',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '6px',
                                            padding: '6px 12px',
                                            fontSize: '11px',
                                            fontWeight: 'bold',
                                            cursor: 'pointer',
                                          }}
                                          title="Aprobar solicitud y habilitar cuenta"
                                        >
                                          ✅ Aprobar
                                        </button>
                                        <button
                                          onClick={() => setModalRechazo(s)}
                                          disabled={procesandoRango}
                                          style={{
                                            backgroundColor: '#ef4444',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '6px',
                                            padding: '6px 12px',
                                            fontSize: '11px',
                                            fontWeight: 'bold',
                                            cursor: 'pointer',
                                          }}
                                          title="Rechazar solicitud indicando motivo obligatorio"
                                        >
                                          ❌ Rechazar
                                        </button>
                                      </div>
                                    ) : (
                                      <span style={{ fontSize: '11px', color: '#64748b' }}>
                                        {s.estado === 'ACTIVO' ? 'Cuenta Activa' : 'Sin acción'}
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* SECCIÓN: BLOQUEOS DE SEGURIDAD (REGLA 5) */}
                  <div style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '12px', border: '1px solid #cbd5e1', marginBottom: '24px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                    <div style={{ marginBottom: '14px' }}>
                      <h4 style={{ margin: 0, color: '#1e3a5f', fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        🔒 Control de Bloqueos por IP y Documento (Regla de Seguridad 5)
                      </h4>
                      <span style={{ fontSize: '12px', color: '#64748b' }}>
                        Registros bloqueados temporalmente por exceder intentos fallidos. El administrador puede desbloquearlos manualmente.
                      </span>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>
                            <th style={{ padding: '8px' }}>Tipo</th>
                            <th style={{ padding: '8px' }}>Valor Bloqueado</th>
                            <th style={{ padding: '8px' }}>Intentos Fallidos</th>
                            <th style={{ padding: '8px' }}>Bloqueado Hasta</th>
                            <th style={{ padding: '8px' }}>Motivo</th>
                            <th style={{ padding: '8px', textAlign: 'center' }}>Acción</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bloqueosSeguridad.length === 0 ? (
                            <tr>
                              <td colSpan={6} style={{ padding: '18px', textAlign: 'center', color: '#15803d', fontWeight: 'bold' }}>
                                ✓ No hay bloqueos activos de seguridad en este momento.
                              </td>
                            </tr>
                          ) : (
                            bloqueosSeguridad.map((b) => (
                              <tr key={b.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                <td style={{ padding: '8px', fontWeight: 'bold' }}>{b.tipo_bloqueo}</td>
                                <td style={{ padding: '8px', color: '#b91c1c', fontWeight: 'bold' }}>{b.valor}</td>
                                <td style={{ padding: '8px' }}>{b.intentos_fallidos}</td>
                                <td style={{ padding: '8px', fontSize: '12px', color: '#64748b' }}>
                                  {b.bloqueado_hasta ? new Date(b.bloqueado_hasta).toLocaleString('es-CO') : 'Permanente'}
                                </td>
                                <td style={{ padding: '8px', fontSize: '12px' }}>{b.motivo || 'Exceso de fallos'}</td>
                                <td style={{ padding: '8px', textAlign: 'center' }}>
                                  <button
                                    onClick={() => handleDesbloquear(b.id)}
                                    style={{
                                      backgroundColor: '#3b82f6',
                                      color: '#ffffff',
                                      border: 'none',
                                      borderRadius: '6px',
                                      padding: '4px 10px',
                                      fontSize: '11px',
                                      fontWeight: 'bold',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    🔓 Desbloquear
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* SECCIÓN 1: SOLICITUDES DE ADMISIÓN Y SERVICIOS BÁSICOS */}
                  <div style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '10px', border: '1px solid #cbd5e1', marginBottom: '24px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                      <div>
                        <h4 style={{ margin: 0, color: '#1e3a5f', fontSize: '16px' }}>
                          📬 Solicitudes de Admisión, Contacto y Servicios Básicos
                        </h4>
                        <span style={{ fontSize: '12px', color: '#64748b' }}>
                          Peticiones radicadas por visitantes y usuarios generales desde el portal
                        </span>
                      </div>

                      {/* Filtro de Solicitudes */}
                      <div style={{ display: 'flex', gap: '8px' }}>
                        {['todas', 'pendiente', 'aprobada', 'atendida'].map((est) => (
                          <button
                            key={est}
                            onClick={() => setFiltroEstadoSolicitud(est)}
                            style={{
                              padding: '5px 12px',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              fontSize: '11px',
                              fontWeight: 'bold',
                              textTransform: 'capitalize',
                              backgroundColor: filtroEstadoSolicitud === est ? '#1e3a5f' : '#ffffff',
                              color: filtroEstadoSolicitud === est ? '#ffffff' : '#475569',
                              cursor: 'pointer',
                            }}
                          >
                            {est}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>
                            <th style={{ padding: '10px' }}>Fecha</th>
                            <th style={{ padding: '10px' }}>Solicitante</th>
                            <th style={{ padding: '10px' }}>Documento / Contacto</th>
                            <th style={{ padding: '10px' }}>Tipo</th>
                            <th style={{ padding: '10px' }}>Asunto / Mensaje</th>
                            <th style={{ padding: '10px' }}>Estado</th>
                            <th style={{ padding: '10px', textAlign: 'center' }}>Acciones Administrativas</th>
                          </tr>
                        </thead>
                        <tbody>
                          {solicitudes.length === 0 ? (
                            <tr>
                              <td colSpan={7} style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                                No hay solicitudes de admisión radicadas hasta el momento.
                              </td>
                            </tr>
                          ) : (
                            solicitudes
                              .filter(s => filtroEstadoSolicitud === 'todas' || s.estado === filtroEstadoSolicitud)
                              .map(s => (
                                <tr key={s.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                  <td style={{ padding: '10px', color: '#64748b', fontSize: '12px' }}>
                                    {s.creado_en ? new Date(s.creado_en).toLocaleString('es-CO') : '-'}
                                  </td>
                                  <td style={{ padding: '10px', fontWeight: 'bold', color: '#1e3a5f' }}>
                                    {s.nombres} {s.apellidos}
                                    <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 'normal' }}>
                                      Rango: <span style={{ textTransform: 'capitalize', fontWeight: 'bold' }}>{s.rango || 'visitante'}</span>
                                    </div>
                                  </td>
                                  <td style={{ padding: '10px', fontSize: '12px' }}>
                                    <div>Doc: {s.numero_documento}</div>
                                    <div>Tel: {s.telefono || 'Sin tel'}</div>
                                    <div style={{ color: '#64748b' }}>{s.correo}</div>
                                  </td>
                                  <td style={{ padding: '10px' }}>
                                    <span style={{
                                      fontSize: '11px',
                                      fontWeight: 'bold',
                                      padding: '3px 8px',
                                      borderRadius: '12px',
                                      backgroundColor: s.tipo_solicitud === 'admision_cliente' ? '#eff6ff' : '#f0fdf4',
                                      color: s.tipo_solicitud === 'admision_cliente' ? '#2563eb' : '#15803d',
                                    }}>
                                      {s.tipo_solicitud === 'admision_cliente' ? 'Admisión Cliente' : 'Servicio Básico'}
                                    </span>
                                  </td>
                                  <td style={{ padding: '10px', maxWidth: '300px' }}>
                                    <strong style={{ color: '#1e3a5f', display: 'block' }}>{s.asunto}</strong>
                                    <span style={{ color: '#475569', fontSize: '12px', lineHeight: '1.3' }}>{s.mensaje}</span>
                                    {s.respuesta_admin && (
                                      <div style={{ marginTop: '4px', fontSize: '11px', color: '#15803d', fontStyle: 'italic', backgroundColor: '#f0fdf4', padding: '3px 6px', borderRadius: '4px' }}>
                                        ↳ Respuesta Admin: {s.respuesta_admin}
                                      </div>
                                    )}
                                  </td>
                                  <td style={{ padding: '10px' }}>
                                    <span style={{
                                      fontSize: '11px',
                                      fontWeight: 'bold',
                                      padding: '3px 8px',
                                      borderRadius: '12px',
                                      backgroundColor: s.estado === 'aprobada' ? '#dcfce7' : s.estado === 'atendida' ? '#e0e7ff' : '#fef3c7',
                                      color: s.estado === 'aprobada' ? '#15803d' : s.estado === 'atendida' ? '#4338ca' : '#b45309',
                                    }}>
                                      {s.estado === 'aprobada' ? '✓ Aprobada' : s.estado === 'atendida' ? '● Atendida' : '⏳ Pendiente'}
                                    </span>
                                  </td>
                                  <td style={{ padding: '10px', textAlign: 'center' }}>
                                    {s.estado === 'pendiente' ? (
                                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                                        <button
                                          onClick={() => handleResponderSolicitud(s.id, 'aprobada', s.usuario_id, true)}
                                          style={{
                                            backgroundColor: '#10b981',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '6px',
                                            padding: '5px 10px',
                                            fontSize: '11px',
                                            fontWeight: 'bold',
                                            cursor: 'pointer',
                                          }}
                                          title="Aprobar solicitud y elevar al usuario a Cliente Titular"
                                        >
                                          ⬆️ Aprobar y Elevar a Cliente
                                        </button>
                                        <button
                                          onClick={() => handleResponderSolicitud(s.id, 'atendida', s.usuario_id, false)}
                                          style={{
                                            backgroundColor: '#64748b',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '6px',
                                            padding: '5px 10px',
                                            fontSize: '11px',
                                            fontWeight: 'bold',
                                            cursor: 'pointer',
                                          }}
                                        >
                                          Responder
                                        </button>
                                      </div>
                                    ) : (
                                      <span style={{ fontSize: '11px', color: '#64748b' }}>Tramitada</span>
                                    )}
                                  </td>
                                </tr>
                              ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* SECCIÓN 2: CONTROL Y GESTIÓN DE RANGOS DE USUARIOS */}
                  <div style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '10px', border: '1px solid #cbd5e1', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                    <div style={{ marginBottom: '16px' }}>
                      <h4 style={{ margin: 0, color: '#1e3a5f', fontSize: '16px' }}>
                        👑 Gestión Directa de Rangos de Usuarios
                      </h4>
                      <span style={{ fontSize: '12px', color: '#64748b' }}>
                        Eleva o degrada el rango de cualquier usuario registrado en tiempo real (Visitante ⇄ Cliente ⇄ Administrador)
                      </span>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>
                            <th style={{ padding: '10px' }}>ID</th>
                            <th style={{ padding: '10px' }}>Nombre Completo</th>
                            <th style={{ padding: '10px' }}>Documento</th>
                            <th style={{ padding: '10px' }}>Correo Electrónico</th>
                            <th style={{ padding: '10px' }}>Teléfono</th>
                            <th style={{ padding: '10px' }}>Rango Actual</th>
                            <th style={{ padding: '10px', textAlign: 'center' }}>Acciones de Rango</th>
                          </tr>
                        </thead>
                        <tbody>
                          {usuarios.map(u => {
                            const rangoActual = u.rango || 'visitante';
                            return (
                              <tr key={u.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                <td style={{ padding: '10px', color: '#64748b', fontSize: '11px' }}>{u.id}</td>
                                <td style={{ padding: '10px', fontWeight: 'bold', color: '#1e3a5f' }}>
                                  {u.nombres} {u.apellidos}
                                </td>
                                <td style={{ padding: '10px' }}>{u.numero_documento}</td>
                                <td style={{ padding: '10px', color: '#475569' }}>{u.correo}</td>
                                <td style={{ padding: '10px' }}>{u.telefono || '-'}</td>
                                <td style={{ padding: '10px' }}>
                                  <span style={{
                                    fontSize: '11px',
                                    fontWeight: 'bold',
                                    padding: '4px 10px',
                                    borderRadius: '12px',
                                    backgroundColor:
                                      rangoActual === 'administrador'
                                        ? '#ede9fe'
                                        : rangoActual === 'cliente'
                                          ? '#dcfce7'
                                          : '#fef3c7',
                                    color:
                                      rangoActual === 'administrador'
                                        ? '#6d28d9'
                                        : rangoActual === 'cliente'
                                          ? '#15803d'
                                          : '#b45309',
                                    border: `1px solid ${rangoActual === 'administrador'
                                        ? '#c4b5fd'
                                        : rangoActual === 'cliente'
                                          ? '#86efac'
                                          : '#fde68a'
                                      }`,
                                    textTransform: 'uppercase',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}>
                                    {rangoActual === 'administrador' && '👑 '}
                                    {rangoActual === 'cliente' && '👤 '}
                                    {rangoActual === 'visitante' && '👁️ '}
                                    {rangoActual}
                                  </span>
                                </td>
                                <td style={{ padding: '10px', textAlign: 'center' }}>
                                  <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                                    {/* Si es visitante: puede elevar a cliente o a admin */}
                                    {rangoActual === 'visitante' && (
                                      <>
                                        <button
                                          onClick={() => handleCambiarRango(u.id, 'cliente', `${u.nombres} ${u.apellidos}`)}
                                          disabled={procesandoRango}
                                          style={{
                                            backgroundColor: '#10b981',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '6px',
                                            padding: '5px 10px',
                                            fontSize: '11px',
                                            fontWeight: 'bold',
                                            cursor: 'pointer',
                                          }}
                                          title="Elevar a Cliente: habilita módulo de facturas y pago con Nequi"
                                        >
                                          ⬆️ Elevar a Cliente
                                        </button>
                                        <button
                                          onClick={() => handleCambiarRango(u.id, 'administrador', `${u.nombres} ${u.apellidos}`)}
                                          disabled={procesandoRango}
                                          style={{
                                            backgroundColor: '#8b5cf6',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '6px',
                                            padding: '5px 10px',
                                            fontSize: '11px',
                                            fontWeight: 'bold',
                                            cursor: 'pointer',
                                          }}
                                          title="Elevar a Administrador: habilita acceso al panel administrativo"
                                        >
                                          👑 Elevar a Admin
                                        </button>
                                      </>
                                    )}

                                    {/* Si es cliente: puede degradar a visitante o elevar a admin */}
                                    {rangoActual === 'cliente' && (
                                      <>
                                        <button
                                          onClick={() => handleCambiarRango(u.id, 'visitante', `${u.nombres} ${u.apellidos}`)}
                                          disabled={procesandoRango}
                                          style={{
                                            backgroundColor: '#f59e0b',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '6px',
                                            padding: '5px 10px',
                                            fontSize: '11px',
                                            fontWeight: 'bold',
                                            cursor: 'pointer',
                                          }}
                                          title="Degradar a Visitante: restringe acceso a solo contacto y servicios básicos"
                                        >
                                          ⬇️ Degradar a Visitante
                                        </button>
                                        <button
                                          onClick={() => handleCambiarRango(u.id, 'administrador', `${u.nombres} ${u.apellidos}`)}
                                          disabled={procesandoRango}
                                          style={{
                                            backgroundColor: '#8b5cf6',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '6px',
                                            padding: '5px 10px',
                                            fontSize: '11px',
                                            fontWeight: 'bold',
                                            cursor: 'pointer',
                                          }}
                                          title="Elevar a Administrador"
                                        >
                                          👑 Elevar a Admin
                                        </button>
                                      </>
                                    )}

                                    {/* Si es administrador: puede degradar a cliente o a visitante */}
                                    {rangoActual === 'administrador' && (
                                      <>
                                        <button
                                          onClick={() => handleCambiarRango(u.id, 'cliente', `${u.nombres} ${u.apellidos}`)}
                                          disabled={procesandoRango}
                                          style={{
                                            backgroundColor: '#10b981',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '6px',
                                            padding: '5px 10px',
                                            fontSize: '11px',
                                            fontWeight: 'bold',
                                            cursor: 'pointer',
                                          }}
                                          title="Degradar a Cliente"
                                        >
                                          ⬇️ Degradar a Cliente
                                        </button>
                                        <button
                                          onClick={() => handleCambiarRango(u.id, 'visitante', `${u.nombres} ${u.apellidos}`)}
                                          disabled={procesandoRango}
                                          style={{
                                            backgroundColor: '#f59e0b',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '6px',
                                            padding: '5px 10px',
                                            fontSize: '11px',
                                            fontWeight: 'bold',
                                            cursor: 'pointer',
                                          }}
                                          title="Degradar a Visitante"
                                        >
                                          ⬇️ Degradar a Visitante
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================
                  TAB: BITÁCORA Y AUDITORÍA DE SEGURIDAD (HISTORIAL OFICIAL)
                  ============================================================= */}
              {adminTab === 'auditoria' && (
                <div>
                  {/* Encabezado y Explicación */}
                  <div style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '10px 10px 0 0', border: '1px solid #cbd5e1', borderBottom: 'none' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
                      <div>
                        <h3 style={{ margin: '0 0 4px', color: '#1e3a5f', fontSize: '18px' }}>
                          📜 Bitácora Inmutable y Auditoría de Seguridad
                        </h3>
                        <p style={{ margin: 0, color: '#64748b', fontSize: '13px' }}>
                          Historial legal y permanente de modificaciones, justificaciones obligatorias, restablecimiento de contraseñas y accesos.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const resAud = await apiService.listarAuditoria(busquedaAuditoria, filtroAccionAuditoria);
                          if (resAud.success) setAuditoriaLogs(resAud.data || []);
                        }}
                        style={{
                          backgroundColor: '#f1f5f9',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          padding: '8px 14px',
                          fontSize: '12px',
                          fontWeight: 'bold',
                          cursor: 'pointer',
                          color: '#1e3a5f'
                        }}
                      >
                        🔄 Actualizar Historial
                      </button>
                    </div>

                    {/* Filtros */}
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <input
                        type="text"
                        placeholder="Buscar en justificaciones, detalles, ID o usuario..."
                        className="form-input"
                        style={{ flex: 1, minWidth: '260px', padding: '8px 12px', fontSize: '13px' }}
                        value={busquedaAuditoria}
                        onChange={(e) => setBusquedaAuditoria(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            apiService.listarAuditoria(busquedaAuditoria, filtroAccionAuditoria).then(r => {
                              if (r.success) setAuditoriaLogs(r.data || []);
                            });
                          }
                        }}
                      />
                      <select
                        className="form-select"
                        style={{ width: 'auto', padding: '8px 12px', fontSize: '13px' }}
                        value={filtroAccionAuditoria}
                        onChange={(e) => {
                          setFiltroAccionAuditoria(e.target.value);
                          apiService.listarAuditoria(busquedaAuditoria, e.target.value).then(r => {
                            if (r.success) setAuditoriaLogs(r.data || []);
                          });
                        }}
                      >
                        <option value="">Todas las Acciones</option>
                        <option value="RESTABLECIMIENTO_PASSWORD_USUARIO">🔑 Restablecimiento de Contraseñas</option>
                        <option value="MODIFICACION_USUARIO_AUDITADA">✏️ Modificación de Datos de Usuario</option>
                        <option value="CREACION_USUARIO">👤 Creación de Cuentas</option>
                        <option value="LOGIN_EXITOSO">🔓 Inicios de Sesión</option>
                        <option value="BLOQUEO_SEGURIDAD">⛔ Bloqueos por Seguridad</option>
                      </select>
                      <button
                        type="button"
                        className="btn-plan btn-llamar"
                        style={{ width: 'auto', padding: '8px 14px', margin: 0, fontSize: '12px' }}
                        onClick={() => {
                          apiService.listarAuditoria(busquedaAuditoria, filtroAccionAuditoria).then(r => {
                            if (r.success) setAuditoriaLogs(r.data || []);
                          });
                        }}
                      >
                        🔍 Filtrar
                      </button>
                    </div>
                  </div>

                  {/* Tabla de Registros */}
                  <div style={{ backgroundColor: '#ffffff', borderRadius: '0 0 10px 10px', overflowX: 'auto', border: '1px solid #cbd5e1' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#1e3a5f', color: '#ffffff' }}>
                          <th style={{ padding: '10px 14px', width: '60px' }}>ID</th>
                          <th style={{ padding: '10px 14px', width: '150px' }}>Fecha y Hora</th>
                          <th style={{ padding: '10px 14px', width: '180px' }}>Autor / Responsable</th>
                          <th style={{ padding: '10px 14px', width: '160px' }}>Acción</th>
                          <th style={{ padding: '10px 14px' }}>Detalles y Justificación Registrada</th>
                          <th style={{ padding: '10px 14px', width: '110px' }}>IP Origen</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditoriaLogs.length === 0 ? (
                          <tr>
                            <td colSpan={6} style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>
                              No se encontraron registros de auditoría con los filtros aplicados.
                            </td>
                          </tr>
                        ) : (
                          auditoriaLogs.map((log) => {
                            const esClave = log.accion.includes('PASSWORD');
                            const esMod = log.accion.includes('MODIFICACION');
                            const esCreacion = log.accion.includes('CREACION');
                            return (
                              <tr key={log.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontWeight: 'bold', color: '#64748b' }}>
                                  #{log.id}
                                </td>
                                <td style={{ padding: '10px 14px', color: '#334155', whiteSpace: 'nowrap', fontSize: '12px' }}>
                                  {log.creado_en}
                                </td>
                                <td style={{ padding: '10px 14px' }}>
                                  <div style={{ fontWeight: 'bold', color: '#1e3a5f' }}>
                                    {log.autor_nombre}
                                  </div>
                                  <span style={{ fontSize: '11px', color: '#64748b' }}>
                                    {log.usuario_o_admin_id} ({log.rol})
                                  </span>
                                </td>
                                <td style={{ padding: '10px 14px' }}>
                                  <span
                                    style={{
                                      display: 'inline-block',
                                      padding: '3px 8px',
                                      borderRadius: '12px',
                                      fontSize: '11px',
                                      fontWeight: 'bold',
                                      backgroundColor: esClave ? '#eff6ff' : esMod ? '#fef3c7' : esCreacion ? '#dcfce7' : '#f1f5f9',
                                      color: esClave ? '#2563eb' : esMod ? '#b45309' : esCreacion ? '#15803d' : '#475569',
                                      border: `1px solid ${esClave ? '#bfdbfe' : esMod ? '#fde68a' : esCreacion ? '#bbf7d0' : '#e2e8f0'}`,
                                    }}
                                  >
                                    {log.accion}
                                  </span>
                                </td>
                                <td style={{ padding: '10px 14px', color: '#1e293b', lineHeight: '1.4' }}>
                                  <div style={{ fontSize: '13px' }}>
                                    {log.detalles}
                                  </div>
                                  {log.entidad && (
                                    <span style={{ fontSize: '11px', color: '#64748b' }}>
                                      Afecta: <code>{log.entidad}</code> (ID: {log.entidad_id || 'N/A'})
                                    </span>
                                  )}
                                </td>
                                <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontSize: '11px', color: '#64748b' }}>
                                  {log.ip || '127.0.0.1'}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* MODAL: EDICIÓN DE CLIENTE CON REGULAMIENTO DE SEGURIDAD */}
      {usuarioEditando && (
        <div className="modal-overlay" onClick={() => setUsuarioEditando(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>✏️ Modificar Cliente: {usuarioEditando.nombres} {usuarioEditando.apellidos}</h3>
              <button className="modal-close-btn" onClick={() => setUsuarioEditando(null)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', padding: '10px 14px', marginBottom: '14px', fontSize: '12px', color: '#1e40af' }}>
                🔒 <strong>Regulamiento de Seguridad y Auditoría Institucional:</strong> Para evitar modificaciones arbitrarias, es obligatorio documentar la justificación formal. Los cambios quedarán registrados de forma inmutable en la bitácora de auditoría.
              </div>

              <form onSubmit={handleGuardarEdicionUsuario}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label>Nombres</label>
                    <input
                      type="text"
                      required
                      className="form-input"
                      value={usuarioEditando.nombres || ''}
                      onChange={(e) => setUsuarioEditando({ ...usuarioEditando, nombres: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Apellidos</label>
                    <input
                      type="text"
                      required
                      className="form-input"
                      value={usuarioEditando.apellidos || ''}
                      onChange={(e) => setUsuarioEditando({ ...usuarioEditando, apellidos: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Correo Electrónico (Identificador de Acceso)</label>
                  <input
                    type="email"
                    required
                    className="form-input"
                    value={usuarioEditando.correo || ''}
                    onChange={(e) => setUsuarioEditando({ ...usuarioEditando, correo: e.target.value })}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label>Teléfono Móvil</label>
                    <input
                      type="tel"
                      required
                      className="form-input"
                      value={usuarioEditando.telefono || ''}
                      onChange={(e) => setUsuarioEditando({ ...usuarioEditando, telefono: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Estrato Socioeconómico</label>
                    <select
                      className="form-select"
                      value={usuarioEditando.estrato}
                      onChange={(e) => setUsuarioEditando({ ...usuarioEditando, estrato: Number(e.target.value) })}
                    >
                      <option value={1}>Estrato 1</option>
                      <option value={2}>Estrato 2</option>
                      <option value={3}>Estrato 3</option>
                      <option value={4}>Estrato 4</option>
                      <option value={5}>Estrato 5</option>
                      <option value={6}>Estrato 6</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label>Dirección de Instalación</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={usuarioEditando.direccion || ''}
                    onChange={(e) => setUsuarioEditando({ ...usuarioEditando, direccion: e.target.value })}
                  />
                </div>

                <div className="form-group" style={{ backgroundColor: '#fffbeb', padding: '10px', borderRadius: '6px', border: '1px solid #fde68a' }}>
                  <label style={{ color: '#b45309', fontWeight: 'bold' }}>
                    * Motivo / Justificación Formal del Cambio (Mínimo 8 caracteres):
                  </label>
                  <textarea
                    required
                    rows="2"
                    className="form-input"
                    placeholder="Ej. Solicitud formal de corrección de dirección por traslado del cliente..."
                    value={motivoEdicionUsuario}
                    onChange={(e) => setMotivoEdicionUsuario(e.target.value)}
                    style={{ resize: 'vertical' }}
                  />
                  <span style={{ fontSize: '11px', color: '#92400e' }}>
                    Se auditará junto con su usuario administrativo e IP de conexión.
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
                  <button
                    type="button"
                    onClick={() => setUsuarioEditando(null)}
                    style={{ flex: 1, padding: '10px', backgroundColor: '#e2e8f0', color: '#334155', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn-plan btn-comprar"
                    style={{ flex: 2, padding: '10px', margin: 0 }}
                  >
                    Guardar Cambios Auditados
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: RESTABLECER CONTRASEÑA DE CLIENTE POR OLVIDO */}
      {usuarioResetClave && (
        <div className="modal-overlay" onClick={() => setUsuarioResetClave(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>🔑 Restablecer Contraseña</h3>
              <button className="modal-close-btn" onClick={() => setUsuarioResetClave(null)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ backgroundColor: '#f1f5f9', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '14px', fontSize: '13px' }}>
                <p style={{ margin: '0 0 4px', color: '#1e3a5f' }}>
                  <strong>Cliente:</strong> {usuarioResetClave.nombres} {usuarioResetClave.apellidos}
                </p>
                <p style={{ margin: '0 0 4px', color: '#475569' }}>
                  <strong>Documento / Cédula:</strong> {usuarioResetClave.numero_documento}
                </p>
                <p style={{ margin: 0, color: '#475569' }}>
                  <strong>Correo (Usuario de Acceso):</strong> {usuarioResetClave.correo}
                </p>
              </div>

              <div style={{ backgroundColor: '#fef3c7', padding: '10px 14px', borderRadius: '8px', border: '1px solid #fde68a', fontSize: '12px', color: '#92400e', marginBottom: '16px' }}>
                🛡️ <strong>¿Por qué no se puede ver la contraseña anterior?</strong><br />
                Por normativas de ciberseguridad y la Ley de Habeas Data, las contraseñas se almacenan con cifrado irreversible <strong>Bcrypt (salt rounds 10)</strong>. Nadie puede verlas en texto plano. Asigne una nueva contraseña temporal y el sistema desbloqueará la cuenta y notificará al cliente por correo.
              </div>

              <form onSubmit={handleRestablecerPasswordUsuario}>
                <div className="form-group">
                  <label style={{ fontWeight: 'bold', color: '#1e3a5f' }}>Nueva Contraseña Temporal:</label>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <div style={{ position: 'relative', flex: 1 }}>
                      <input
                        type={mostrarClaveNueva ? 'text' : 'password'}
                        required
                        className="form-input"
                        placeholder="Mínimo 6 caracteres"
                        value={nuevaClaveInput}
                        onChange={(e) => setNuevaClaveInput(e.target.value)}
                        style={{ width: '100%', paddingRight: '36px' }}
                      />
                      <button
                        type="button"
                        onClick={() => setMostrarClaveNueva(!mostrarClaveNueva)}
                        style={{
                          position: 'absolute',
                          right: '8px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '13px',
                        }}
                        title={mostrarClaveNueva ? 'Ocultar' : 'Ver contraseña'}
                      >
                        {mostrarClaveNueva ? '🙈' : '👁️'}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNuevaClaveInput(`Sonic${Math.floor(1000 + Math.random() * 9000)}*`)}
                      style={{
                        backgroundColor: '#e0e7ff',
                        color: '#4338ca',
                        border: '1px solid #c7d2fe',
                        borderRadius: '6px',
                        padding: '8px 12px',
                        fontSize: '12px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                      title="Generar contraseña segura automática"
                    >
                      ⚡ Aleatoria
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label style={{ fontWeight: 'bold', color: '#1e3a5f' }}>
                    * Justificación / Motivo del Restablecimiento (Auditoría):
                  </label>
                  <textarea
                    required
                    rows="2"
                    className="form-input"
                    placeholder="Ej. Solicitud telefónica del cliente por olvido de contraseña..."
                    value={motivoResetInput}
                    onChange={(e) => setMotivoResetInput(e.target.value)}
                    style={{ resize: 'vertical' }}
                  />
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Mínimo 8 caracteres requeridos por auditoría.</span>
                </div>

                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                  <button
                    type="button"
                    onClick={() => setUsuarioResetClave(null)}
                    style={{ flex: 1, padding: '10px', backgroundColor: '#e2e8f0', color: '#334155', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    style={{ flex: 2, padding: '10px', backgroundColor: '#2563eb', color: '#ffffff', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    Confirmar y Desbloquear
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: RESUMEN DE CREDENCIALES (ÉXITO) */}
      {modalExitoClave && (
        <div className="modal-overlay" onClick={() => setModalExitoClave(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '460px' }}>
            <div className="modal-header" style={{ borderBottom: '2px solid #22c55e' }}>
              <h3 style={{ color: '#15803d' }}>✅ {modalExitoClave.titulo}</h3>
              <button className="modal-close-btn" onClick={() => setModalExitoClave(null)}>×</button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '13px', color: '#475569', marginBottom: '14px' }}>
                {modalExitoClave.mensaje}
              </p>

              <div style={{ backgroundColor: '#f8fafc', border: '2px dashed #86efac', borderRadius: '8px', padding: '14px', marginBottom: '16px' }}>
                <p style={{ margin: '0 0 6px', fontSize: '13px', color: '#1e3a5f' }}>
                  <strong>Titular:</strong> {modalExitoClave.usuario}
                </p>
                <p style={{ margin: '0 0 6px', fontSize: '13px', color: '#1e3a5f' }}>
                  <strong>Cédula:</strong> {modalExitoClave.documento}
                </p>
                <p style={{ margin: '0 0 8px', fontSize: '13px', color: '#1e3a5f' }}>
                  <strong>Usuario / Correo:</strong> <code>{modalExitoClave.correo}</code>
                </p>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#ffffff', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
                  <div>
                    <span style={{ fontSize: '11px', color: '#64748b', display: 'block' }}>Contraseña Asignada:</span>
                    <strong style={{ fontSize: '16px', color: '#059669', letterSpacing: '1px' }}>{modalExitoClave.clave}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`Usuario: ${modalExitoClave.correo}\nCédula: ${modalExitoClave.documento}\nContraseña: ${modalExitoClave.clave}`);
                      alert('¡Credenciales copiadas al portapapeles!');
                    }}
                    style={{
                      backgroundColor: '#f1f5f9',
                      border: '1px solid #cbd5e1',
                      borderRadius: '6px',
                      padding: '6px 10px',
                      fontSize: '12px',
                      cursor: 'pointer',
                      fontWeight: 'bold',
                      color: '#1e3a5f',
                    }}
                  >
                    📋 Copiar
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setModalExitoClave(null)}
                  className="btn-plan btn-comprar"
                  style={{ width: '100%', margin: 0, padding: '10px' }}
                >
                  Entendido y Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EDICIÓN DE ADMINISTRADOR */}
      {adminEditando && (
        <div className="modal-overlay" onClick={() => setAdminEditando(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <h3>✏️ Modificar Administrador: {adminEditando.nombres} {adminEditando.apellidos}</h3>
              <button className="modal-close-btn" onClick={() => setAdminEditando(null)}>×</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleGuardarEdicionAdmin}>
                <div className="form-group">
                  <label>Cargo Institucional</label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    value={adminEditando.cargo}
                    onChange={(e) => setAdminEditando({ ...adminEditando, cargo: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn-plan btn-comprar" style={{ width: '100%', marginTop: '10px' }}>
                  Guardar Cambios
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ANULAR FACTURA (RF-14) */}
      {modalAnularFactura && (
        <div className="modal-overlay" onClick={() => setModalAnularFactura(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <h3 style={{ color: '#b91c1c' }}>⚠️ Anular Factura {modalAnularFactura.numero_completo}</h3>
              <button className="modal-close-btn" onClick={() => setModalAnularFactura(null)}>×</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleAnularFactura}>
                <div className="form-group">
                  <label style={{ color: '#b91c1c', fontWeight: 'bold' }}>Motivo de Anulación (RF-14 Obligatorio):</label>
                  <textarea
                    required
                    className="form-input"
                    rows="3"
                    placeholder="Ej. Error en tarifa seleccionada, cancelación de servicio por parte del suscriptor..."
                    value={motivoAnulacion}
                    onChange={(e) => setMotivoAnulacion(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  style={{ width: '100%', padding: '10px', backgroundColor: '#dc2626', color: '#ffffff', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
                >
                  Confirmar Anulación Fiscal
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: RECHAZAR SOLICITUD DE VISITANTE (MOTIVO OBLIGATORIO) */}
      {modalRechazo && (
        <div className="modal-overlay" onClick={() => setModalRechazo(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3 style={{ color: '#b91c1c' }}>❌ Rechazar Solicitud de Visitante</h3>
              <button className="modal-close-btn" onClick={() => setModalRechazo(null)}>×</button>
            </div>
            <div className="modal-body">
              <p style={{ margin: '0 0 12px 0', fontSize: '13px', color: '#475569' }}>
                Solicitante: <strong>{modalRechazo.nombres} {modalRechazo.apellidos}</strong> (Doc: {modalRechazo.numero_documento})
              </p>
              <div style={{ backgroundColor: '#fee2e2', padding: '10px 14px', borderRadius: '8px', fontSize: '12px', color: '#b91c1c', marginBottom: '16px' }}>
                ⚠️ <strong>Aviso legal:</strong> Al rechazar la solicitud, el documento quedará inhabilitado para nuevos registros durante 30 días. El motivo será enviado al solicitante por correo electrónico.
              </div>
              <form onSubmit={handleConfirmarRechazoVisitante}>
                <div className="form-group">
                  <label style={{ fontWeight: 'bold', color: '#1e3a5f', fontSize: '13px' }}>
                    Motivo Obligatorio del Rechazo:
                  </label>
                  <textarea
                    required
                    rows="3"
                    className="form-input"
                    placeholder="Ej. La información de residencia no coincide con el área de cobertura o la documentación adjunta es inconsistente..."
                    value={motivoRechazo}
                    onChange={(e) => setMotivoRechazo(e.target.value)}
                    style={{ resize: 'vertical' }}
                  />
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Mínimo 5 caracteres explicativos.</span>
                </div>
                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                  <button
                    type="button"
                    onClick={() => setModalRechazo(null)}
                    style={{ flex: 1, padding: '10px', backgroundColor: '#e2e8f0', color: '#334155', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={procesandoRango || motivoRechazo.trim().length < 5}
                    style={{ flex: 2, padding: '10px', backgroundColor: '#dc2626', color: '#ffffff', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    {procesandoRango ? 'Procesando...' : 'Confirmar Rechazo y Bloquear 30d'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: DETALLE DE FACTURA OFICIAL */}
      {facturaSeleccionada && (
        <DetalleFacturaModal
          factura={facturaSeleccionada}
          onClose={() => setFacturaSeleccionada(null)}
        />
      )}
    </div>
  );
}
