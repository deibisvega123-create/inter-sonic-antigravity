import React, { useState, useEffect } from 'react';
import { apiService } from '../../services/api.service';

/**
 * =============================================================================
 * MÓDULO: GESTIÓN DE ACCESO Y CREACIÓN DE CUENTAS (INTER-SONIC)
 * =============================================================================
 * PASO 0: Pantalla de entrada con selección de tipo de usuario:
 * - "Ya soy cliente de Inter-Sonic" → Flujo B (Reclamación con documento y contrato)
 * - "Aún no soy cliente" → Flujo A (Registro de Visitante con validación y confirmación)
 * =============================================================================
 */
export default function CrearCuentas({ onAccountCreated }) {
  // Estado de navegación: null (Paso 0), 'flujo_a' (Visitante), 'flujo_b' (Cliente)
  const [flujo, setFlujo] = useState(null);

  // Estados de Interfaz Comunes
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // ── CAMPOS DE FLUJO A: VISITANTE ──────────────────────────────────────────
  const [nombres, setNombres] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [correo, setCorreo] = useState('');
  const [tipoDocumentoId, setTipoDocumentoId] = useState(1); // 1: CC, 2: CE, 3: NIT, 4: TI, 5: PAS
  const [numeroDocumento, setNumeroDocumento] = useState('');
  const [password, setPassword] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [estrato, setEstrato] = useState(3);
  const [noSoyRobot, setNoSoyRobot] = useState(false);
  const [autorizaDatos, setAutorizaDatos] = useState(false);
  const [enlacePruebaDev, setEnlacePruebaDev] = useState('');

  // ── CAMPOS DE FLUJO B: CLIENTE EXISTENTE (5 PANTALLAS) ────────────────────
  const [pasoFlujoB, setPasoFlujoB] = useState(1); // 1: Buscar, 3: Código, 4: Contraseña, 5: Éxito
  const [bTipoDocId, setBTipoDocId] = useState(1);
  const [bNumeroDocumento, setBNumeroDocumento] = useState('');
  const [bNumeroContrato, setBNumeroContrato] = useState('');
  const [bNoSoyRobot, setBNoSoyRobot] = useState(false);
  const [bClaimToken, setBClaimToken] = useState('');
  const [bCorreoEnmascarado, setBCorreoEnmascarado] = useState('');
  const [bCodigo6, setBCodigo6] = useState('');
  const [bDevCodigo, setBDevCodigo] = useState('');
  const [bPassword, setBPassword] = useState('');
  const [bConfirmPassword, setBConfirmPassword] = useState('');
  const [bAceptaTerminos, setBAceptaTerminos] = useState(false);
  const [bAceptaPolitica, setBAceptaPolitica] = useState(false);
  const [bUsuarioCreadoId, setBUsuarioCreadoId] = useState('');
  const [cooldownReenvio, setCooldownReenvio] = useState(0);

  // Tipos de documento oficiales
  const tiposDocumento = [
    { id: 1, codigo: 'CC', nombre: 'Cédula de Ciudadanía' },
    { id: 2, codigo: 'CE', nombre: 'Cédula de Extranjería' },
    { id: 3, codigo: 'NIT', nombre: 'Número de Identificación Tributaria' },
    { id: 4, codigo: 'TI', nombre: 'Tarjeta de Identidad' },
    { id: 5, codigo: 'PAS', nombre: 'Pasaporte' },
  ];

  // Temporizador para el cooldown de reenvío de código (1 minuto)
  useEffect(() => {
    let interval = null;
    if (cooldownReenvio > 0) {
      interval = setInterval(() => {
        setCooldownReenvio((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [cooldownReenvio]);

  // ===========================================================================
  // FLUJO A: VISITANTE (ENVIAR FORMULARIO)
  // ===========================================================================
  const handleSubmitFlujoA = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setEnlacePruebaDev('');

    if (!noSoyRobot) {
      setErrorMsg('Debes marcar la casilla de verificación "No soy un robot".');
      return;
    }

    if (!autorizaDatos) {
      setErrorMsg('Es obligatoria la autorización expresa para el tratamiento de datos personales (Ley 1581 de 2012).');
      return;
    }

    const telLimpio = telefono.replace(/\D/g, '');
    if (!/^3\d{9}$/.test(telLimpio)) {
      setErrorMsg('El número de celular debe ser colombiano, tener 10 dígitos y empezar por el número 3.');
      return;
    }

    const passRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!passRegex.test(password)) {
      setErrorMsg('La contraseña debe tener al menos 8 caracteres, incluir mínimo una letra mayúscula, un número y un símbolo especial.');
      return;
    }

    setLoading(true);

    try {
      const payload = {
        nombres,
        apellidos,
        tipo_documento_id: tipoDocumentoId,
        numero_documento: numeroDocumento,
        correo,
        password,
        telefono: telLimpio,
        direccion,
        estrato: Number(estrato),
        turnstile_token: 'turnstile-verified-token',
        autoriza_datos: autorizaDatos,
      };

      const res = await apiService.registrarVisitante(payload);
      setLoading(false);

      if (!res.success) {
        setErrorMsg(res.error || 'Ocurrió un error al procesar tu solicitud.');
        return;
      }

      // REGLA 1: SIEMPRE el mismo mensaje exacto
      setSuccessMsg('Revisa tu correo para confirmar tu solicitud');

      setTimeout(async () => {
        const enlaceRes = await apiService.getDevEnlace(correo);
        if (enlaceRes?.enlace) {
          setEnlacePruebaDev(enlaceRes.enlace);
        }
      }, 500);

      setPassword('');
      setNoSoyRobot(false);
    } catch (err) {
      setLoading(false);
      setErrorMsg('Error de conexión con el servidor: ' + err.message);
    }
  };

  // ===========================================================================
  // FLUJO B: PANTALLA 1 Y 2 (BUSCAR CUENTA DE CLIENTE)
  // ===========================================================================
  const handleBuscarClienteFlujoB = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!bNoSoyRobot) {
      setErrorMsg('Debes marcar la casilla de verificación "No soy un robot".');
      return;
    }

    setLoading(true);

    try {
      const res = await apiService.iniciarFlujoB({
        tipo_documento_id: bTipoDocId,
        numero_documento: bNumeroDocumento,
        numero_contrato: bNumeroContrato,
        turnstile_token: 'turnstile-verified-token',
      });

      setLoading(false);

      if (!res.success) {
        // Mensaje idéntico y estandarizado
        setErrorMsg(res.error || 'No pudimos verificar tus datos. Revísalos o regístrate como visitante.');
        return;
      }

      // Éxito: pasar a PANTALLA 3 (Código de verificación)
      setBClaimToken(res.claim_token);
      setBCorreoEnmascarado(res.correo_enmascarado);
      setPasoFlujoB(3);
      setCooldownReenvio(60); // 1 minuto de espera

      // Obtener código para pruebas en entorno local
      setTimeout(async () => {
        const devCod = await apiService.getDevCodigoFlujoB(bNumeroDocumento);
        if (devCod?.codigo) setBDevCodigo(devCod.codigo);
      }, 500);
    } catch (err) {
      setLoading(false);
      setErrorMsg('Error de conexión con el servidor: ' + err.message);
    }
  };

  // ===========================================================================
  // FLUJO B: PANTALLA 3 (VALIDAR CÓDIGO DE 6 DÍGITOS)
  // ===========================================================================
  const handleValidarCodigoFlujoB = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (bCodigo6.length < 6) {
      setErrorMsg('Debes ingresar el código completo de 6 dígitos.');
      return;
    }

    setLoading(true);

    try {
      const res = await apiService.validarCodigoFlujoB(bClaimToken, bCodigo6);
      setLoading(false);

      if (!res.success) {
        setErrorMsg(res.error || 'Código incorrecto.');
        return;
      }

      // Éxito: pasar a PANTALLA 4 (Crear contraseña)
      setPasoFlujoB(4);
    } catch (err) {
      setLoading(false);
      setErrorMsg('Error al validar código: ' + err.message);
    }
  };

  // ===========================================================================
  // FLUJO B: REENVIAR CÓDIGO (COOLDOWN 1 MINUTO)
  // ===========================================================================
  const handleReenviarCodigoFlujoB = async () => {
    if (cooldownReenvio > 0) return;
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await apiService.reenviarCodigoFlujoB(bClaimToken);
      setLoading(false);

      if (!res.success) {
        setErrorMsg(res.error || 'No se pudo reenviar el código.');
        return;
      }

      setSuccessMsg('Nuevo código enviado a tu correo registrado.');
      setCooldownReenvio(60);

      setTimeout(async () => {
        const devCod = await apiService.getDevCodigoFlujoB(bNumeroDocumento);
        if (devCod?.codigo) setBDevCodigo(devCod.codigo);
      }, 500);
    } catch (err) {
      setLoading(false);
      setErrorMsg('Error al reenviar código: ' + err.message);
    }
  };

  // ===========================================================================
  // FLUJO B: PANTALLA 4 (CREAR CONTRASEÑA Y ACTIVAR CUENTA - PANTALLA 5)
  // ===========================================================================
  const handleCompletarCuentaFlujoB = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!bAceptaTerminos || !bAceptaPolitica) {
      setErrorMsg('Debes aceptar los términos y condiciones y la política de tratamiento de datos personales (Ley 1581 de 2012).');
      return;
    }

    if (bPassword !== bConfirmPassword) {
      setErrorMsg('Las contraseñas ingresadas no coinciden.');
      return;
    }

    const passRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!passRegex.test(bPassword)) {
      setErrorMsg('La contraseña debe tener al menos 8 caracteres, incluir mínimo una letra mayúscula, un número y un símbolo especial.');
      return;
    }

    setLoading(true);

    try {
      const res = await apiService.completarCuentaFlujoB({
        claim_token: bClaimToken,
        password: bPassword,
        acepta_terminos: bAceptaTerminos,
        acepta_politica: bAceptaPolitica,
      });

      setLoading(false);

      if (!res.success) {
        setErrorMsg(res.error || 'No se pudo activar la cuenta.');
        return;
      }

      // Éxito total: PANTALLA 5 (Listo)
      setBUsuarioCreadoId(res.usuario_id);
      setPasoFlujoB(5);

      if (onAccountCreated) {
        onAccountCreated({ id: res.usuario_id, rol: 'usuario' });
      }
    } catch (err) {
      setLoading(false);
      setErrorMsg('Error al activar cuenta: ' + err.message);
    }
  };

  // ── PASO 0: PANTALLA DE ENTRADA ───────────────────────────────────────────
  if (!flujo) {
    return (
      <div style={styles.container}>
        <div style={styles.header}>
          <div style={styles.badgePaso0}>🔒 Acceso y Registro Seguro</div>
          <h2 style={styles.title}>¿Cómo deseas ingresar a INTER-SONIC?</h2>
          <p style={styles.subtitle}>
            Selecciona tu situación actual con la empresa para guiarte por el proceso de registro adecuado.
          </p>
        </div>

        <div style={styles.cardsGrid}>
          {/* Tarjeta 1: Ya soy cliente (Flujo B) */}
          <div style={styles.optionCard}>
            <div style={styles.cardIcon}>📄</div>
            <h3 style={styles.cardTitle}>Ya soy cliente de Inter-Sonic</h3>
            <p style={styles.cardDesc}>
              Cuentas con un contrato de servicio de internet activo con la empresa y deseas habilitar
              tu cuenta web para consultar facturas y gestionar tu servicio.
            </p>
            <button
              onClick={() => { setFlujo('flujo_b'); setPasoFlujoB(1); setErrorMsg(''); setSuccessMsg(''); }}
              style={styles.cardBtnCliente}
            >
              Ya soy cliente de Inter-Sonic →
            </button>
          </div>

          {/* Tarjeta 2: Aún no soy cliente (Flujo A) */}
          <div style={styles.optionCard}>
            <div style={styles.cardIcon}>🌐</div>
            <h3 style={styles.cardTitle}>Aún no soy cliente</h3>
            <p style={styles.cardDesc}>
              Deseas conocer nuestros planes de fibra óptica, solicitar servicios técnicos básicos
              o postularte al proceso de admisión para ser cliente titular.
            </p>
            <button
              onClick={() => { setFlujo('flujo_a'); setErrorMsg(''); setSuccessMsg(''); }}
              style={styles.cardBtnVisitante}
            >
              Aún no soy cliente →
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===========================================================================
  // FLUJO B: CLIENTE EXISTENTE (PANTALLAS 1, 3, 4 Y 5)
  // ===========================================================================
  if (flujo === 'flujo_b') {
    return (
      <div style={styles.container}>
        <button
          onClick={() => { setFlujo(null); setPasoFlujoB(1); setErrorMsg(''); setSuccessMsg(''); }}
          style={styles.btnVolver}
        >
          ← Volver a opciones de entrada
        </button>

        {/* Indicador de Pasos del Flujo B */}
        <div style={styles.header}>
          <div style={styles.badgeCliente}>📄 Flujo B: Clientes de Inter-Sonic</div>
          <h2 style={styles.title}>Habilitar Cuenta de Cliente Titular</h2>
          <p style={styles.subtitle}>
            {pasoFlujoB === 1 && 'Pantalla 1: Encuentra tu cuenta con tu documento y número de contrato.'}
            {pasoFlujoB === 3 && `Pantalla 3: Validación por código enviado a ${bCorreoEnmascarado}.`}
            {pasoFlujoB === 4 && 'Pantalla 4: Define tu contraseña de acceso y acepta términos de servicio.'}
            {pasoFlujoB === 5 && 'Pantalla 5: ¡Cuenta habilitada y lista para usar!'}
          </p>
        </div>

        {/* Alertas */}
        {errorMsg && (
          <div style={styles.alertError}>
            <strong>⚠️ Atención: </strong> {errorMsg}
          </div>
        )}

        {successMsg && (
          <div style={styles.alertSuccess}>
            <strong>✅ Estado: </strong> {successMsg}
          </div>
        )}

        {/* ── PANTALLA 1: ENCUENTRA TU CUENTA DE CLIENTE ────────────────────── */}
        {pasoFlujoB === 1 && (
          <form onSubmit={handleBuscarClienteFlujoB} style={styles.form}>
            <div style={styles.avisoFlujoBInfo}>
              ℹ️ <strong>Importante:</strong> Solo necesitas tu documento y tu número de contrato (que figura en tu factura o comprobante). No necesitas escribir correo ni teléfono, utilizaremos el que la empresa ya tiene registrado.
            </div>

            <div style={styles.grid2}>
              <div style={styles.fieldGroup}>
                <label style={styles.label}>Tipo de Documento *</label>
                <select
                  value={bTipoDocId}
                  onChange={(e) => setBTipoDocId(Number(e.target.value))}
                  style={styles.select}
                >
                  {tiposDocumento.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.codigo} - {t.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Número de Documento *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. 1017894561"
                  value={bNumeroDocumento}
                  onChange={(e) => setBNumeroDocumento(e.target.value)}
                  style={styles.input}
                />
              </div>
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>Número de Contrato *</label>
              <input
                type="text"
                required
                placeholder="Ej. CTR-2024-101"
                value={bNumeroContrato}
                onChange={(e) => setBNumeroContrato(e.target.value)}
                style={styles.input}
              />
              <span style={styles.hint}>
                El número de contrato oficial asignado por INTER-SONIC (ej. CTR-2024-101).
              </span>
            </div>

            <div style={styles.antiBotBox}>
              <label style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={bNoSoyRobot}
                  onChange={(e) => setBNoSoyRobot(e.target.checked)}
                  style={{ marginRight: '10px', marginTop: '2px', transform: 'scale(1.2)' }}
                />
                <span>
                  <strong>No soy un robot</strong> (Verificación de seguridad Turnstile)
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                ...styles.submitBtn,
                opacity: loading ? 0.7 : 1,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? 'Buscando en registros de clientes...' : 'Buscar mi Cuenta de Cliente →'}
            </button>
          </form>
        )}

        {/* ── PANTALLA 3: CÓDIGO DE VERIFICACIÓN (6 DÍGITOS) ────────────────── */}
        {pasoFlujoB === 3 && (
          <form onSubmit={handleValidarCodigoFlujoB} style={styles.form}>
            <div style={styles.avisoFlujoBInfo}>
              ✉️ Enviamos un código de seguridad de 6 dígitos al correo que la empresa tiene registrado:{' '}
              <strong style={{ color: '#00ff66' }}>{bCorreoEnmascarado}</strong>.
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>Código de Verificación (6 dígitos) *</label>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="123456"
                value={bCodigo6}
                onChange={(e) => setBCodigo6(e.target.value.replace(/\D/g, ''))}
                style={{
                  ...styles.input,
                  fontSize: '24px',
                  letterSpacing: '8px',
                  textAlign: 'center',
                  fontWeight: 'bold',
                }}
              />
              <span style={styles.hint}>El código es válido por 5 minutos y de un solo uso.</span>
            </div>

            {/* Helper en pruebas locales */}
            {bDevCodigo && (
              <div style={styles.devPillBox}>
                <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#0f172a' }}>
                  🧪 Código recibido en pruebas: <strong>{bDevCodigo}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setBCodigo6(bDevCodigo)}
                  style={{ border: 'none', background: 'none', color: '#15803d', textDecoration: 'underline', cursor: 'pointer', fontWeight: 'bold' }}
                >
                  (Autocompletar)
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || bCodigo6.length < 6}
              style={{
                ...styles.submitBtn,
                opacity: loading || bCodigo6.length < 6 ? 0.7 : 1,
                cursor: loading || bCodigo6.length < 6 ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? 'Validando código...' : 'Verificar Código →'}
            </button>

            <div style={{ textAlign: 'center', marginTop: '10px' }}>
              <button
                type="button"
                onClick={handleReenviarCodigoFlujoB}
                disabled={cooldownReenvio > 0 || loading}
                style={{
                  background: 'none',
                  border: 'none',
                  color: cooldownReenvio > 0 ? '#94a3b8' : '#2563eb',
                  fontSize: '13px',
                  fontWeight: 'bold',
                  cursor: cooldownReenvio > 0 ? 'not-allowed' : 'pointer',
                  textDecoration: 'underline',
                }}
              >
                {cooldownReenvio > 0
                  ? `Reenviar código disponible en ${cooldownReenvio}s`
                  : '¿No recibiste el código? Solicitar uno nuevo'}
              </button>
            </div>
          </form>
        )}

        {/* ── PANTALLA 4: CREAR CONTRASEÑA Y ACEPTAR TÉRMINOS ──────────────── */}
        {pasoFlujoB === 4 && (
          <form onSubmit={handleCompletarCuentaFlujoB} style={styles.form}>
            <div style={styles.avisoFlujoBInfo}>
              ✅ <strong>Identidad verificada.</strong> Crea tu contraseña de acceso para ingresar al portal web.
            </div>

            <div style={styles.grid2}>
              <div style={styles.fieldGroup}>
                <label style={styles.label}>Nueva Contraseña *</label>
                <input
                  type="password"
                  required
                  placeholder="Mínimo 8 caracteres (mayúscula, número y símbolo)"
                  value={bPassword}
                  onChange={(e) => setBPassword(e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>Confirmar Contraseña *</label>
                <input
                  type="password"
                  required
                  placeholder="Repite la contraseña"
                  value={bConfirmPassword}
                  onChange={(e) => setBConfirmPassword(e.target.value)}
                  style={styles.input}
                />
              </div>
            </div>

            <span style={styles.hint}>
              La contraseña debe tener al menos 8 caracteres, incluir mínimo una letra mayúscula, un número y un símbolo especial (!@#$%...).
            </span>

            {/* Casillas Obligatorias */}
            <div style={styles.habeasDataBox}>
              <label style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  required
                  checked={bAceptaTerminos}
                  onChange={(e) => setBAceptaTerminos(e.target.checked)}
                  style={{ marginRight: '10px', marginTop: '2px' }}
                />
                <span>
                  Acepto los términos y condiciones del servicio de internet de INTER-SONIC TELECOMUNICACIONES.
                </span>
              </label>
            </div>

            <div style={styles.habeasDataBox}>
              <label style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  required
                  checked={bAceptaPolitica}
                  onChange={(e) => setBAceptaPolitica(e.target.checked)}
                  style={{ marginRight: '10px', marginTop: '2px' }}
                />
                <span>
                  Autorizo el tratamiento de mis datos personales de conformidad con la Ley 1581 de 2012 (Habeas Data).
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                ...styles.submitBtn,
                opacity: loading ? 0.7 : 1,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? 'Activando cuenta de cliente...' : 'Activar mi Cuenta de Cliente →'}
            </button>
          </form>
        )}

        {/* ── PANTALLA 5: LISTO / CUENTA ACTIVADA ───────────────────────────── */}
        {pasoFlujoB === 5 && (
          <div style={{ textAlign: 'center', padding: '20px 10px' }}>
            <div style={{ fontSize: '54px', marginBottom: '14px' }}>🎉</div>
            <h3 style={{ color: '#15803d', fontSize: '22px', margin: '0 0 10px 0' }}>
              ¡Tu Cuenta ha sido Activada con Éxito!
            </h3>
            <p style={{ color: '#475569', fontSize: '14px', lineHeight: '1.5', maxWidth: '520px', margin: '0 auto 20px auto' }}>
              Tu registro se ha vinculado a tu contrato de cliente titular. Se asignó tu identificador único de usuario:
            </p>

            <div style={{ display: 'inline-block', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', padding: '10px 24px', borderRadius: '10px', marginBottom: '22px' }}>
              <span style={{ fontSize: '13px', color: '#1e40af', fontWeight: 'bold' }}>ID Asignado: </span>
              <strong style={{ fontSize: '20px', color: '#1e193b' }}>{bUsuarioCreadoId}</strong>
              <div style={{ fontSize: '11px', color: '#2563eb', fontWeight: 'bold', marginTop: '2px' }}>
                Rol: USUARIO (Cliente Titular ISP)
              </div>
            </div>

            <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #86efac', padding: '14px', borderRadius: '10px', textAlign: 'left', maxWidth: '500px', margin: '0 auto 24px auto', fontSize: '13px', color: '#166534' }}>
              ✓ Ya puedes ingresar en <strong>"Mi Cuenta"</strong> con tu correo para consultar tus facturas electrónicas, revisar tu velocidad contratada y pagar por Nequi o Bancolombia.
            </div>

            <button
              onClick={() => { setFlujo(null); setPasoFlujoB(1); }}
              style={styles.cardBtnCliente}
            >
              Ir a la Pantalla Principal
            </button>
          </div>
        )}
      </div>
    );
  }

  // ===========================================================================
  // FLUJO A: VISITANTE (PANTALLA DE FORMULARIO)
  // ===========================================================================
  return (
    <div style={styles.container}>
      <button onClick={() => setFlujo(null)} style={styles.btnVolver}>
        ← Volver a opciones de entrada
      </button>

      <div style={styles.header}>
        <div style={styles.badgeVisitante}>👤 Flujo A: Solicitud de Visitante</div>
        <h2 style={styles.title}>Registro de Usuario General</h2>
        <p style={styles.subtitle}>
          Completa tus datos. Recibirás un enlace a tu correo electrónico para confirmar tu solicitud antes de ser revisada por el administrador.
        </p>
      </div>

      {/* Alerta de Error */}
      {errorMsg && (
        <div style={styles.alertError}>
          <strong>⚠️ Atención: </strong> {errorMsg}
        </div>
      )}

      {/* Alerta de Éxito (Mensaje Genérico Seguro) */}
      {successMsg && (
        <div style={styles.alertSuccess}>
          <div style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '4px' }}>
            ✉️ {successMsg}
          </div>
          <p style={{ margin: 0, fontSize: '13px', color: '#166534' }}>
            Hemos enviado un enlace de un solo uso con vigencia de 24 horas a tu dirección de correo electrónico.
            Haz clic en ese enlace para validar tu correo y enviar tu solicitud al administrador.
          </p>

          {/* Acceso directo de prueba en entorno local */}
          {enlacePruebaDev && (
            <div style={styles.devPillBox}>
              <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#0f172a' }}>
                🧪 Entorno de Pruebas Local:
              </span>
              <a
                href={enlacePruebaDev}
                target="_blank"
                rel="noreferrer"
                style={styles.devLink}
              >
                Abrir enlace de confirmación generado →
              </a>
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmitFlujoA} style={styles.form}>
        <div style={styles.grid2}>
          <div style={styles.fieldGroup}>
            <label style={styles.label}>Nombres *</label>
            <input
              type="text"
              required
              placeholder="Ej. Juan David"
              value={nombres}
              onChange={(e) => setNombres(e.target.value)}
              style={styles.input}
            />
          </div>

          <div style={styles.fieldGroup}>
            <label style={styles.label}>Apellidos *</label>
            <input
              type="text"
              required
              placeholder="Ej. Restrepo Henao"
              value={apellidos}
              onChange={(e) => setApellidos(e.target.value)}
              style={styles.input}
            />
          </div>
        </div>

        <div style={styles.grid2}>
          <div style={styles.fieldGroup}>
            <label style={styles.label}>Tipo de Documento *</label>
            <select
              value={tipoDocumentoId}
              onChange={(e) => setTipoDocumentoId(Number(e.target.value))}
              style={styles.select}
            >
              {tiposDocumento.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.codigo} - {t.nombre}
                </option>
              ))}
            </select>
          </div>

          <div style={styles.fieldGroup}>
            <label style={styles.label}>Número de Documento *</label>
            <input
              type="text"
              required
              placeholder="Ej. 1020304050"
              value={numeroDocumento}
              onChange={(e) => setNumeroDocumento(e.target.value)}
              style={styles.input}
            />
          </div>
        </div>

        <div style={styles.grid2}>
          <div style={styles.fieldGroup}>
            <label style={styles.label}>Correo Electrónico Personal / Corporativo *</label>
            <input
              type="email"
              required
              placeholder="tu.correo@ejemplo.com"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              style={styles.input}
            />
            <span style={styles.hint}>No se permiten correos temporales ni desechables.</span>
          </div>

          <div style={styles.fieldGroup}>
            <label style={styles.label}>Teléfono Celular Colombiano *</label>
            <input
              type="tel"
              required
              maxLength={10}
              placeholder="Ej. 3001234567"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              style={styles.input}
            />
            <span style={styles.hint}>10 dígitos, debe comenzar por 3.</span>
          </div>
        </div>

        <div style={styles.grid2}>
          <div style={styles.fieldGroup}>
            <label style={styles.label}>Dirección de Residencia *</label>
            <input
              type="text"
              required
              placeholder="Ej. Calle 45 # 12-30, Apto 501"
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              style={styles.input}
            />
          </div>

          <div style={styles.fieldGroup}>
            <label style={styles.label}>Estrato Socioeconómico *</label>
            <select
              value={estrato}
              onChange={(e) => setEstrato(Number(e.target.value))}
              style={styles.select}
            >
              {[1, 2, 3, 4, 5, 6].map((est) => (
                <option key={est} value={est}>
                  Estrato {est}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={styles.fieldGroup}>
          <label style={styles.label}>Contraseña de Acceso *</label>
          <input
            type="password"
            required
            placeholder="Mínimo 8 caracteres (mayúscula, número y símbolo)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={styles.input}
          />
          <span style={styles.hint}>
            Mínimo 8 caracteres, al menos 1 letra mayúscula, 1 número y 1 símbolo especial (!@#$%...).
          </span>
        </div>

        <div style={styles.antiBotBox}>
          <label style={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={noSoyRobot}
              onChange={(e) => setNoSoyRobot(e.target.checked)}
              style={{ marginRight: '10px', marginTop: '2px', transform: 'scale(1.2)' }}
            />
            <span>
              <strong>No soy un robot</strong> (Verificación de seguridad Turnstile)
            </span>
          </label>
        </div>

        <div style={styles.habeasDataBox}>
          <label style={styles.checkboxLabel}>
            <input
              type="checkbox"
              required
              checked={autorizaDatos}
              onChange={(e) => setAutorizaDatos(e.target.checked)}
              style={{ marginRight: '10px', marginTop: '2px' }}
            />
            <span>
              Autorizo el tratamiento de mis datos personales conforme a la Ley 1581 de 2012 (Habeas Data)
              y acepto los términos de servicio de INTER-SONIC.
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={loading}
          style={{
            ...styles.submitBtn,
            opacity: loading ? 0.7 : 1,
            cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >
          {loading ? 'Enviando solicitud...' : 'Enviar Solicitud de Registro →'}
        </button>
      </form>
    </div>
  );
}

const styles = {
  container: {
    maxWidth: '780px',
    margin: '30px auto',
    backgroundColor: '#ffffff',
    borderRadius: '16px',
    padding: '34px',
    boxShadow: '0 8px 30px rgba(0, 0, 0, 0.08)',
    border: '1px solid #e2e8f0',
    fontFamily: 'system-ui, -apple-system, sans-serif',
  },
  header: {
    textAlign: 'center',
    marginBottom: '26px',
    borderBottom: '2px solid #f1f5f9',
    paddingBottom: '18px',
  },
  badgePaso0: {
    display: 'inline-block',
    backgroundColor: '#f1f5f9',
    color: '#334155',
    fontSize: '12px',
    fontWeight: 'bold',
    padding: '5px 14px',
    borderRadius: '20px',
    marginBottom: '8px',
    border: '1px solid #cbd5e1',
  },
  badgeVisitante: {
    display: 'inline-block',
    backgroundColor: '#eff6ff',
    color: '#2563eb',
    fontSize: '12px',
    fontWeight: 'bold',
    padding: '5px 14px',
    borderRadius: '20px',
    marginBottom: '8px',
    border: '1px solid #bfdbfe',
  },
  badgeCliente: {
    display: 'inline-block',
    backgroundColor: '#ecfdf5',
    color: '#059669',
    fontSize: '12px',
    fontWeight: 'bold',
    padding: '5px 14px',
    borderRadius: '20px',
    marginBottom: '8px',
    border: '1px solid #a7f3d0',
  },
  title: {
    color: '#1e3a5f',
    fontSize: '24px',
    fontWeight: 'bold',
    margin: 0,
  },
  subtitle: {
    color: '#64748b',
    fontSize: '14px',
    marginTop: '6px',
    lineHeight: '1.4',
  },
  cardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '20px',
    marginTop: '15px',
  },
  optionCard: {
    backgroundColor: '#f8fafc',
    borderRadius: '14px',
    padding: '28px 22px',
    border: '1px solid #e2e8f0',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'space-between',
    transition: 'all 0.2s',
  },
  cardIcon: {
    fontSize: '40px',
    marginBottom: '12px',
  },
  cardTitle: {
    fontSize: '18px',
    fontWeight: 'bold',
    color: '#0f172a',
    margin: '0 0 10px 0',
  },
  cardDesc: {
    fontSize: '13px',
    color: '#64748b',
    lineHeight: '1.5',
    marginBottom: '20px',
    flex: 1,
  },
  cardBtnCliente: {
    width: '100%',
    padding: '12px 18px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#1e193b',
    color: '#ffffff',
    fontSize: '14px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  cardBtnVisitante: {
    width: '100%',
    padding: '12px 18px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#00ff66',
    color: '#0f172a',
    fontSize: '14px',
    fontWeight: 'bold',
    cursor: 'pointer',
    boxShadow: '0 4px 14px rgba(0, 255, 102, 0.3)',
    transition: 'all 0.2s',
  },
  btnVolver: {
    background: 'none',
    border: 'none',
    color: '#64748b',
    fontSize: '13px',
    fontWeight: 'bold',
    cursor: 'pointer',
    padding: '0 0 16px 0',
    display: 'inline-flex',
    alignItems: 'center',
  },
  avisoFlujoBInfo: {
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    color: '#1e40af',
    padding: '14px 16px',
    borderRadius: '8px',
    fontSize: '13px',
    lineHeight: '1.4',
    marginBottom: '10px',
  },
  alertError: {
    backgroundColor: '#fee2e2',
    border: '1px solid #ef4444',
    color: '#b91c1c',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '20px',
  },
  alertSuccess: {
    backgroundColor: '#dcfce7',
    border: '1px solid #22c55e',
    color: '#15803d',
    padding: '16px 20px',
    borderRadius: '10px',
    fontSize: '14px',
    marginBottom: '20px',
  },
  devPillBox: {
    marginTop: '14px',
    padding: '10px 14px',
    backgroundColor: '#ffffff',
    borderRadius: '8px',
    border: '1px dashed #22c55e',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '8px',
  },
  devLink: {
    color: '#15803d',
    fontWeight: 'bold',
    fontSize: '13px',
    textDecoration: 'underline',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  grid2: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '16px',
  },
  fieldGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  label: {
    fontSize: '13px',
    fontWeight: 'bold',
    color: '#1e3a5f',
  },
  input: {
    padding: '11px 14px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '14px',
    outline: 'none',
  },
  select: {
    padding: '11px 14px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '14px',
    outline: 'none',
    backgroundColor: '#ffffff',
  },
  hint: {
    fontSize: '11px',
    color: '#64748b',
  },
  antiBotBox: {
    backgroundColor: '#f8fafc',
    padding: '14px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
  },
  habeasDataBox: {
    backgroundColor: '#ffffff',
    padding: '14px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'flex-start',
    fontSize: '13px',
    color: '#334155',
    lineHeight: '1.4',
    cursor: 'pointer',
  },
  submitBtn: {
    padding: '14px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#00ff66',
    color: '#1b173a',
    fontSize: '15px',
    fontWeight: 'bold',
    cursor: 'pointer',
    marginTop: '10px',
    boxShadow: '0 4px 15px rgba(0, 255, 102, 0.35)',
    transition: 'all 0.2s',
  },
};
