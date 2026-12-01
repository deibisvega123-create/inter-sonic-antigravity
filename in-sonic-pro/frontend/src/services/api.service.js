/**
 * =============================================================================
 * IN-SONIC: CLIENTE DE SERVICIO API REST & PERSISTENCIA
 * =============================================================================
 * Conecta todos los componentes del Frontend con el Backend REST API en el puerto 5000.
 * Proporciona métodos con tipado claro, manejo de errores robusto y operaciones CRUD completas.
 * =============================================================================
 */

const API_BASE_URL = 'http://127.0.0.1:5000/api';

function getAuthHeaders() {
  const token = sessionStorage.getItem('in_sonic_token');
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export const apiService = {
  // ===========================================================================
  // 1. AUTENTICACIÓN Y SESIONES
  // ===========================================================================

  /**
   * Inicia sesión con correo y contraseña.
   * Valida en la base de datos si es Administrador o Usuario (Cliente).
   * @param {string} email - Correo registrado
   * @param {string} password - Contraseña
   */
  async login(email, password) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al iniciar sesión');
      return data;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Valida el código 2FA obligatorio de Administrador
   */
  async verificar2faAdmin(email, codigo) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/verificar-2fa-admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, codigo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al validar código 2FA');
      return data;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Dev helper para obtener el código 2FA en pruebas
   */
  async getDevCodigo(correo) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/dev-ultimo-codigo?correo=${encodeURIComponent(correo)}`);
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Flujo A: Registro de Visitante
   */
  async registrarVisitante(payload) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/registro-visitante`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al procesar la solicitud');
      return data;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Dev helper para obtener el enlace de confirmación
   */
  async getDevEnlace(correo) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/dev-ultimo-enlace?correo=${encodeURIComponent(correo)}`);
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  // ===========================================================================
  // MÉTODOS DEL FLUJO B (RECLAMACIÓN DE CLIENTE EXISTENTE)
  // ===========================================================================

  async iniciarFlujoB(payload) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/flujo-b/iniciar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No pudimos verificar tus datos.');
      return data;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  async reenviarCodigoFlujoB(claim_token) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/flujo-b/reenviar-codigo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claim_token }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al reenviar código.');
      return data;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  async validarCodigoFlujoB(claim_token, codigo) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/flujo-b/validar-codigo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claim_token, codigo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Código incorrecto.');
      return data;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  async completarCuentaFlujoB(payload) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/flujo-b/completar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al completar cuenta.');
      return data;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  async getDevCodigoFlujoB(doc) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/flujo-b/dev-codigo?doc=${encodeURIComponent(doc)}`);
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * RF-01 y RNF-16: Crear cuenta unificada (Administrador o Usuario/Cliente)
   * @param {object} payload - Datos de la cuenta
   */
  async crearCuenta(payload) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/crear-cuenta`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al registrar la cuenta');
      return data;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  // ===========================================================================
  // 2. CRUD DE USUARIOS (CLIENTES ISP - RF-01, RF-05, RF-06, RNF-16)
  // ===========================================================================

  /**
   * RF-05: Lista los clientes registrados con soporte de búsqueda y filtrado por estado.
   * @param {string} busqueda - Filtro por nombre, apellido, cédula o correo
   * @param {string|boolean} estado - Filtro por cuenta activa (1) o inactiva (0)
   */
  async listarUsuarios(busqueda = '', estado = '') {
    try {
      const query = new URLSearchParams();
      if (busqueda) query.append('busqueda', busqueda);
      if (estado !== '') query.append('estado', estado);

      const res = await fetch(`${API_BASE_URL}/usuarios?${query.toString()}`);
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message, data: [] };
    }
  },

  /**
   * RF-01 y RNF-16: Registra un nuevo cliente titular con dirección, teléfono y Habeas Data.
   */
  async crearUsuario(datos) {
    try {
      const res = await fetch(`${API_BASE_URL}/usuarios`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(datos),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al crear usuario');
      return json;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * RF-06: Modifica datos de contacto y dirección de un cliente (Con regulamiento de seguridad y auditoría).
   */
  async actualizarUsuario(id, datos) {
    try {
      const res = await fetch(`${API_BASE_URL}/usuarios/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(datos),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al actualizar usuario');
      return json;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Restablecimiento administrativo de contraseña por olvido con bitácora de auditoría
   */
  async restablecerPasswordUsuario(id, datos) {
    try {
      const res = await fetch(`${API_BASE_URL}/usuarios/${id}/restablecer-password`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(datos),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al restablecer contraseña');
      return json;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * RF-06: Activa o desactiva la cuenta de un cliente.
   */
  async cambiarEstadoUsuario(id, activo) {
    try {
      const res = await fetch(`${API_BASE_URL}/usuarios/${id}/estado`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ activo }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al cambiar estado');
      return json;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Elevar o degradar rango de un usuario (visitante, cliente, administrador)
   */
  async cambiarRangoUsuario(id, nuevo_rango, admin_ejecutor_id = 'adm-001') {
    try {
      const res = await fetch(`${API_BASE_URL}/usuarios/${id}/rango`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ nuevo_rango, admin_ejecutor_id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al cambiar rango');
      return json;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Listar solicitudes de admisión y servicios básicos
   */
  async listarSolicitudes() {
    try {
      const res = await fetch(`${API_BASE_URL}/usuarios/solicitudes`);
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message, data: [] };
    }
  },

  /**
   * Crear solicitud de admisión o servicio básico (usuario general / visitante)
   */
  async crearSolicitud(payload) {
    try {
      const res = await fetch(`${API_BASE_URL}/usuarios/solicitudes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Actualizar estado o respuesta de una solicitud de admisión
   */
  async actualizarSolicitud(id, payload) {
    try {
      const res = await fetch(`${API_BASE_URL}/usuarios/solicitudes/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  // ===========================================================================
  // 3. CRUD DE ADMINISTRADORES (PERSONAL DEL ISP - RF-01, RF-05, RF-06)
  // ===========================================================================

  /**
   * Lista los administradores del sistema.
   */
  /**
   * Consultar la bitácora de auditoría inmutable
   */
  async listarAuditoria(busqueda = '', accion = '') {
    try {
      const query = new URLSearchParams();
      if (busqueda) query.append('busqueda', busqueda);
      if (accion) query.append('accion', accion);

      const res = await fetch(`${API_BASE_URL}/administradores/auditoria?${query.toString()}`, {
        headers: getAuthHeaders(),
      });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message, data: [] };
    }
  },

  async listarAdministradores(busqueda = '', estado = '') {
    try {
      const query = new URLSearchParams();
      if (busqueda) query.append('busqueda', busqueda);
      if (estado !== '') query.append('estado', estado);

      const res = await fetch(`${API_BASE_URL}/administradores?${query.toString()}`, {
        headers: getAuthHeaders(),
      });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message, data: [] };
    }
  },

  /**
   * RF-01: Crea una nueva cuenta de administrador con rol y cargo corporativo.
   */
  async crearAdministrador(datos) {
    try {
      const res = await fetch(`${API_BASE_URL}/administradores`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(datos),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al crear administrador');
      return json;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * RF-06: Actualiza información de un administrador.
   */
  async actualizarAdministrador(id, datos) {
    try {
      const res = await fetch(`${API_BASE_URL}/administradores/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(datos),
      });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * RF-06: Activa o desactiva un administrador.
   */
  async cambiarEstadoAdministrador(id, activo) {
    try {
      const res = await fetch(`${API_BASE_URL}/administradores/${id}/estado`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ activo }),
      });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Flujo A: Listar Solicitudes de Visitantes para Aprobación
   */
  async getSolicitudesRegistroAdmin() {
    try {
      const res = await fetch(`${API_BASE_URL}/administradores/solicitudes-pendientes`, {
        headers: getAuthHeaders(),
      });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message, data: [] };
    }
  },

  /**
   * Flujo A: Aprobar Solicitud de Visitante
   */
  async aprobarSolicitudAdmin(id) {
    try {
      const res = await fetch(`${API_BASE_URL}/administradores/solicitudes-pendientes/${id}/aprobar`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al aprobar solicitud');
      return json;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Flujo A: Rechazar Solicitud de Visitante (Motivo Obligatorio)
   */
  async rechazarSolicitudAdmin(id, motivo) {
    try {
      const res = await fetch(`${API_BASE_URL}/administradores/solicitudes-pendientes/${id}/rechazar`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ motivo }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al rechazar solicitud');
      return json;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Listar Bloqueos de Seguridad
   */
  async getBloqueosAdmin() {
    try {
      const res = await fetch(`${API_BASE_URL}/administradores/bloqueos`, {
        headers: getAuthHeaders(),
      });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message, data: [] };
    }
  },

  /**
   * Desbloquear manualmente IP o Documento
   */
  async desbloquearAdmin(id) {
    try {
      const res = await fetch(`${API_BASE_URL}/administradores/desbloquear/${id}`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  // ===========================================================================
  // 4. FACTURACIÓN ELECTRÓNICA Y PAGOS (RF-08 A RF-17)
  // ===========================================================================

  /**
   * RF-08 y RF-17: Consulta facturas con filtros por estado, cliente o fechas.
   */
  async listarFacturas(filtros = {}) {
    try {
      const query = new URLSearchParams();
      if (filtros.estado) query.append('estado', filtros.estado);
      if (filtros.usuario_id) query.append('usuario_id', filtros.usuario_id);
      if (filtros.busqueda) query.append('busqueda', filtros.busqueda);
      if (filtros.fecha_inicio) query.append('fecha_inicio', filtros.fecha_inicio);
      if (filtros.fecha_fin) query.append('fecha_fin', filtros.fecha_fin);

      const res = await fetch(`${API_BASE_URL}/facturas?${query.toString()}`);
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message, data: [] };
    }
  },

  /**
   * RF-12: Obtiene el detalle contable completo de una factura con sus líneas e impuestos.
   */
  async obtenerFacturaDetalle(id) {
    try {
      const res = await fetch(`${API_BASE_URL}/facturas/${id}`);
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * RF-12: Descarga física directa de la Factura Oficial en formato .pdf binario
   */
  descargarFacturaPdf(id, numero) {
    const url = `${API_BASE_URL}/facturas/${id}/pdf`;
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Factura-${numero || id}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.parentNode.removeChild(link);
  },

  /**
   * RF-10 y RF-11: Emite una nueva factura con consecutivo atómico único.
   */
  async generarFactura(datos) {
    try {
      const res = await fetch(`${API_BASE_URL}/facturas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al emitir factura');
      return json;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  async generarFacturasMasivas(datos) {
    try {
      const res = await fetch(`${API_BASE_URL}/facturas/masiva`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error en facturación masiva');
      return json;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  async obtenerParametrizacionFacturacion() {
    try {
      const res = await fetch(`${API_BASE_URL}/facturas/parametrizacion`);
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  async actualizarParametrizacionFacturacion(datos) {
    try {
      const res = await fetch(`${API_BASE_URL}/facturas/parametrizacion`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al guardar parametrización');
      return json;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * RF-16 y RF-13: Registra el pago exacto de una factura y la pasa a Pagada.
   */
  async registrarPago(facturaId, datos) {
    try {
      const res = await fetch(`${API_BASE_URL}/facturas/${facturaId}/pagar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al registrar pago');
      return json;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * RF-14: Anula una factura pendiente indicando motivo.
   */
  async anularFactura(facturaId, motivo, adminId = 'adm-001') {
    try {
      const res = await fetch(`${API_BASE_URL}/facturas/${facturaId}/anular`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ motivo, admin_id: adminId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al anular factura');
      return json;
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * Consulta pública de facturas por cédula del cliente.
   */
  async consultarFacturasPorDocumento(documento) {
    try {
      const res = await fetch(`${API_BASE_URL}/facturas/consultar-documento`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documento }),
      });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * RF-08 y RF-17: Generar reporte consolidado de facturación
   */
  async generarReporte(filtros = {}) {
    try {
      const query = new URLSearchParams();
      if (filtros.fecha_inicio) query.append('fecha_inicio', filtros.fecha_inicio);
      if (filtros.fecha_fin) query.append('fecha_fin', filtros.fecha_fin);
      if (filtros.estado) query.append('estado', filtros.estado);

      const res = await fetch(`${API_BASE_URL}/facturas/reporte?${query.toString()}`);
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  /**
   * REQUERIMIENTO 4: Obtener balance de cartera por cliente (pagado vs adeudado)
   */
  async obtenerCarteraClientes() {
    try {
      const res = await fetch(`${API_BASE_URL}/facturas/cartera-clientes`);
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  // ===========================================================================
  // 5. CATÁLOGO Y EMPRESA
  // ===========================================================================

  async getPlanes() {
    try {
      const res = await fetch(`${API_BASE_URL}/catalogo/planes`);
      const json = await res.json();
      return json.data || [];
    } catch (err) {
      return [];
    }
  },

  async getPlanesAdmin() {
    try {
      const res = await fetch(`${API_BASE_URL}/catalogo/planes/admin`);
      const json = await res.json();
      return json.data || [];
    } catch (err) {
      return [];
    }
  },

  async crearPlan(datos) {
    try {
      const res = await fetch(`${API_BASE_URL}/catalogo/planes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  async actualizarPlan(id, datos) {
    try {
      const res = await fetch(`${API_BASE_URL}/catalogo/planes/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  async eliminarPlan(id) {
    try {
      const res = await fetch(`${API_BASE_URL}/catalogo/planes/${id}`, {
        method: 'DELETE',
      });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  async getEmpresa() {
    try {
      const res = await fetch(`${API_BASE_URL}/catalogo/empresa`);
      const json = await res.json();
      return json.data || null;
    } catch (err) {
      return null;
    }
  },

  async getMediosPago() {
    try {
      const res = await fetch(`${API_BASE_URL}/catalogo/medios-pago`);
      const json = await res.json();
      return json.data || [];
    } catch (err) {
      return [];
    }
  },
};
