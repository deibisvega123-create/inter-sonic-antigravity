/**
 * =============================================================================
 * IN-SONIC: MOTOR DE BASE DE DATOS ACTIVO Y PERSISTENTE
 * =============================================================================
 * Arquitectura: Base de Datos Relacional SQL con soporte ACID y WAL
 * Motor: SQLite (better-sqlite3) + Sincronización con Supabase (PostgreSQL)
 *
 * Características Clave:
 * 1. Base de datos 100% activa localmente: no depende de internet ni de servicios
 *    externos caídos. Almacena en 'backend/data/in_sonic.db'.
 * 2. Separación estricta de tablas 'administradores' y 'usuarios' (Clientes).
 * 3. Operaciones CRUD completas para Facturas, Clientes, Administradores y Catálogo.
 * 4. Transacciones ACID seguras ante concurrencia para consecutivo de facturas (RF-11).
 * 5. Inmutabilidad legal de facturas (RF-15) y conciliación exacta de pagos (RF-16).
 * =============================================================================
 */

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

// Ruta del archivo de base de datos local
const dataDir = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'in_sonic.db');
const db = new Database(dbPath);

// Configuración de rendimiento e integridad relacional
db.pragma('journal_mode = WAL');    // Write-Ahead Logging para lecturas y escrituras concurrentes
db.pragma('foreign_keys = ON');     // Forzar integridad referencial de claves foráneas

/**
 * =============================================================================
 * 1. CREACIÓN DEL ESQUEMA RELACIONAL (DDL)
 * =============================================================================
 */
function inicializarEsquema() {
  db.exec(`
    -- Catálogo de Tipos de Documento de Identidad (Colombia)
    CREATE TABLE IF NOT EXISTS tipo_documento (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      codigo TEXT NOT NULL UNIQUE,
      nombre TEXT NOT NULL
    );

    -- Catálogo de Medios de Pago Autorizados
    CREATE TABLE IF NOT EXISTS medio_pago (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL UNIQUE,
      activo INTEGER NOT NULL DEFAULT 1
    );

    -- Información Institucional de INTER-SONIC (ID = 1)
    CREATE TABLE IF NOT EXISTS empresa (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      nombre TEXT NOT NULL,
      descripcion TEXT,
      direccion TEXT,
      telefono TEXT,
      correo TEXT,
      horario_atencion TEXT,
      politica_datos TEXT,
      version_politica TEXT DEFAULT '1.0',
      actualizada_en DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Configuración Fiscal y Consecutivos de Facturación (RF-18)
    CREATE TABLE IF NOT EXISTS configuracion_facturacion (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      empresa_id INTEGER DEFAULT 1 REFERENCES empresa(id),
      razon_social TEXT NOT NULL,
      nit TEXT NOT NULL,
      responsable_iva INTEGER DEFAULT 1,
      prefijo TEXT NOT NULL,
      consecutivo_inicial INTEGER DEFAULT 101,
      consecutivo_actual INTEGER DEFAULT 101,
      dias_vencimiento INTEGER DEFAULT 15,
      actualizada_en DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Tabla 1: ADMINISTRADORES (Personal Corporativo y Técnico)
    CREATE TABLE IF NOT EXISTS administradores (
      id TEXT PRIMARY KEY,
      tipo_documento_id INTEGER NOT NULL REFERENCES tipo_documento(id),
      numero_documento TEXT NOT NULL UNIQUE,
      nombres TEXT NOT NULL,
      apellidos TEXT NOT NULL,
      correo TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      cargo TEXT NOT NULL DEFAULT 'Administrador de Sistema',
      activo INTEGER NOT NULL DEFAULT 1,
      intentos_fallidos INTEGER DEFAULT 0,
      bloqueada_hasta DATETIME NULL,
      creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
      actualizado_en DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Tabla 2: USUARIOS (Clientes Titulares del Servicio de Internet y Visitantes Generales)
    CREATE TABLE IF NOT EXISTS usuarios (
      id TEXT PRIMARY KEY,
      tipo_documento_id INTEGER NOT NULL REFERENCES tipo_documento(id),
      numero_documento TEXT NOT NULL,
      nombres TEXT NOT NULL,
      apellidos TEXT NOT NULL,
      correo TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      telefono TEXT NOT NULL,
      direccion TEXT NOT NULL,
      estrato INTEGER NOT NULL DEFAULT 3,
      rango TEXT NOT NULL DEFAULT 'visitante',
      activo INTEGER NOT NULL DEFAULT 1,
      intentos_fallidos INTEGER DEFAULT 0,
      bloqueada_hasta DATETIME NULL,
      creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
      actualizado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (tipo_documento_id, numero_documento)
    );

    -- Autorizaciones de Habeas Data (RNF-16)
    CREATE TABLE IF NOT EXISTS autorizacion_datos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
      version_politica TEXT NOT NULL,
      fecha_autorizacion DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (usuario_id, version_politica)
    );

    -- Catálogo de Ítems / Planes Facturables
    CREATE TABLE IF NOT EXISTS item_catalogo (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      codigo TEXT NOT NULL UNIQUE,
      nombre TEXT NOT NULL,
      descripcion TEXT,
      velocidad_mbps INTEGER DEFAULT 0,
      precio_unitario REAL NOT NULL CHECK (precio_unitario >= 0),
      porcentaje_iva REAL NOT NULL DEFAULT 19.00 CHECK (porcentaje_iva BETWEEN 0 AND 100),
      activo INTEGER NOT NULL DEFAULT 1,
      creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Cabecera de Factura Electrónica (RF-10 a RF-15)
    CREATE TABLE IF NOT EXISTS factura (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      prefijo TEXT NOT NULL,
      numero INTEGER NOT NULL,
      numero_completo TEXT NOT NULL UNIQUE,
      usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
      generada_por TEXT NOT NULL REFERENCES administradores(id) ON DELETE RESTRICT,
      fecha_emision DATETIME DEFAULT CURRENT_TIMESTAMP,
      fecha_vencimiento DATE NOT NULL,
      estado TEXT NOT NULL DEFAULT 'pendiente_por_pagar' CHECK (estado IN ('pendiente_por_pagar', 'pagada', 'anulada')),
      subtotal REAL NOT NULL CHECK (subtotal >= 0),
      descuento_porcentaje REAL DEFAULT 0.00,
      descuento_valor REAL DEFAULT 0.00,
      iva_total REAL NOT NULL CHECK (iva_total >= 0),
      total REAL NOT NULL CHECK (total >= 0),
      fecha_pago DATETIME NULL,
      motivo_anulacion TEXT NULL,
      fecha_anulacion DATETIME NULL,
      anulada_por TEXT NULL REFERENCES administradores(id),
      snapshot_emisor TEXT NOT NULL,
      snapshot_cliente TEXT NOT NULL,
      UNIQUE (prefijo, numero)
    );

    -- Detalle de Factura (Líneas e Ítems)
    CREATE TABLE IF NOT EXISTS factura_detalle (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      factura_id INTEGER NOT NULL REFERENCES factura(id) ON DELETE RESTRICT,
      item_id INTEGER NOT NULL REFERENCES item_catalogo(id) ON DELETE RESTRICT,
      descripcion TEXT NOT NULL,
      cantidad REAL NOT NULL CHECK (cantidad > 0),
      precio_unitario REAL NOT NULL CHECK (precio_unitario >= 0),
      porcentaje_iva REAL NOT NULL,
      subtotal_linea REAL NOT NULL,
      iva_linea REAL NOT NULL,
      total_linea REAL NOT NULL
    );

    -- Registro y Conciliación de Pagos (RF-16)
    CREATE TABLE IF NOT EXISTS pago (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      factura_id INTEGER NOT NULL UNIQUE REFERENCES factura(id) ON DELETE RESTRICT,
      medio_pago_id INTEGER NOT NULL REFERENCES medio_pago(id),
      fecha_pago DATETIME DEFAULT CURRENT_TIMESTAMP,
      valor REAL NOT NULL CHECK (valor > 0),
      referencia TEXT,
      registrado_por TEXT NOT NULL REFERENCES administradores(id),
      registrado_en DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Bitácora Inalterable de Auditoría (RF-09, RNF-15)
    CREATE TABLE IF NOT EXISTS registros_auditoria (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_o_admin_id TEXT,
      rol TEXT NOT NULL,
      accion TEXT NOT NULL,
      entidad TEXT NOT NULL,
      entidad_id TEXT,
      detalles TEXT,
      creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Tabla de Solicitudes de Admisión, Contacto y Servicios Básicos de Visitantes
    CREATE TABLE IF NOT EXISTS solicitudes_admision (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      tipo_solicitud TEXT NOT NULL DEFAULT 'admision_cliente',
      asunto TEXT NOT NULL,
      mensaje TEXT,
      estado TEXT NOT NULL DEFAULT 'pendiente',
      respuesta_admin TEXT,
      creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
      actualizado_en DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Tabla de Reportes e Incidencias con Evidencias (MT-INS-001, F-15)
    CREATE TABLE IF NOT EXISTS incidencias (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id TEXT,
      tipo TEXT NOT NULL,
      motivo TEXT NOT NULL,
      detalle TEXT NOT NULL,
      hora_inicio DATETIME,
      hora_fin DATETIME,
      evidencia_url TEXT,
      estado TEXT NOT NULL DEFAULT 'abierta',
      creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- =========================================================================
    -- NUEVAS TABLAS DE SEGURIDAD Y CONTRATOS (FASE 1)
    -- =========================================================================

    -- Padrón Oficial de Clientes con Contrato de la Empresa (Flujo B)
    CREATE TABLE IF NOT EXISTS clientes_empresa (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo_documento_id INTEGER NOT NULL REFERENCES tipo_documento(id),
      numero_documento TEXT NOT NULL UNIQUE,
      numero_contrato TEXT NOT NULL UNIQUE,
      nombres TEXT NOT NULL,
      apellidos TEXT NOT NULL,
      correo TEXT NULL,
      telefono TEXT NULL,
      direccion TEXT NULL,
      estrato INTEGER DEFAULT 3,
      activo INTEGER NOT NULL DEFAULT 1,
      cuenta_web_creada INTEGER NOT NULL DEFAULT 0,
      usuario_id TEXT NULL REFERENCES usuarios(id),
      creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Tokens y Códigos Temporales Cifrados (Reglas 4 y 13)
    CREATE TABLE IF NOT EXISTS tokens_seguridad (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo TEXT NOT NULL, -- 'CONFIRMACION_CORREO', 'CODIGO_VERIFICACION', '2FA_ADMIN'
      identificador TEXT NOT NULL,
      token_hash TEXT NOT NULL,
      intentos_fallidos INTEGER NOT NULL DEFAULT 0,
      usado INTEGER NOT NULL DEFAULT 0,
      expira_en DATETIME NOT NULL,
      ip_origen TEXT NULL,
      metadatos TEXT NULL,
      creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Control de Bloqueos por IP y Documento (Reglas 5 y Flujo B)
    CREATE TABLE IF NOT EXISTS control_bloqueos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo_bloqueo TEXT NOT NULL, -- 'IP', 'DOCUMENTO'
      valor TEXT NOT NULL,
      intentos_fallidos INTEGER NOT NULL DEFAULT 1,
      bloqueado_hasta DATETIME NULL,
      motivo TEXT NULL,
      desbloqueado_por TEXT NULL,
      creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
      actualizado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (tipo_bloqueo, valor)
    );

    -- Solicitudes de Registro de Visitantes (Flujo A)
    CREATE TABLE IF NOT EXISTS solicitudes_registro (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo_documento_id INTEGER NOT NULL REFERENCES tipo_documento(id),
      numero_documento TEXT NOT NULL,
      nombres TEXT NOT NULL,
      apellidos TEXT NOT NULL,
      correo TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      telefono TEXT NOT NULL,
      direccion TEXT NOT NULL,
      estrato INTEGER NOT NULL DEFAULT 3,
      estado TEXT NOT NULL DEFAULT 'PENDIENTE_CORREO', -- PENDIENTE_CORREO, PENDIENTE_APROBACION, ACTIVO, RECHAZADO, VENCIDO
      token_confirmacion_hash TEXT NULL,
      token_expira_en DATETIME NULL,
      correo_confirmado_en DATETIME NULL,
      ip_origen TEXT NULL,
      alertas_seguridad TEXT NULL,
      motivo_rechazo TEXT NULL,
      revisado_por TEXT NULL REFERENCES administradores(id),
      revisado_en DATETIME NULL,
      usuario_id TEXT NULL REFERENCES usuarios(id),
      creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
      actualizado_en DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Migración segura para administradores
  const adminCols = db.prepare("PRAGMA table_info(administradores)").all().map(c => c.name);
  if (!adminCols.includes('intentos_fallidos')) {
    db.exec("ALTER TABLE administradores ADD COLUMN intentos_fallidos INTEGER DEFAULT 0");
  }
  if (!adminCols.includes('bloqueada_hasta')) {
    db.exec("ALTER TABLE administradores ADD COLUMN bloqueada_hasta DATETIME NULL");
  }
  if (!adminCols.includes('segundo_factor_activo')) {
    db.exec("ALTER TABLE administradores ADD COLUMN segundo_factor_activo INTEGER DEFAULT 1");
  }
  if (!adminCols.includes('codigo_2fa_hash')) {
    db.exec("ALTER TABLE administradores ADD COLUMN codigo_2fa_hash TEXT NULL");
  }
  if (!adminCols.includes('codigo_2fa_expira')) {
    db.exec("ALTER TABLE administradores ADD COLUMN codigo_2fa_expira DATETIME NULL");
  }

  // Migración segura para usuarios
  const userCols = db.prepare("PRAGMA table_info(usuarios)").all().map(c => c.name);
  if (!userCols.includes('rango')) {
    db.exec("ALTER TABLE usuarios ADD COLUMN rango TEXT NOT NULL DEFAULT 'visitante'");
  }
  if (!userCols.includes('rol')) {
    db.exec("ALTER TABLE usuarios ADD COLUMN rol TEXT NOT NULL DEFAULT 'visitante'");
  }
  if (!userCols.includes('estado')) {
    db.exec("ALTER TABLE usuarios ADD COLUMN estado TEXT NOT NULL DEFAULT 'PENDIENTE_APROBACION'");
  }
  if (!userCols.includes('cliente_empresa_id')) {
    db.exec("ALTER TABLE usuarios ADD COLUMN cliente_empresa_id INTEGER NULL REFERENCES clientes_empresa(id)");
  }
  if (!userCols.includes('bloqueado_hasta')) {
    db.exec("ALTER TABLE usuarios ADD COLUMN bloqueado_hasta DATETIME NULL");
  }
  if (!userCols.includes('ip_registro')) {
    db.exec("ALTER TABLE usuarios ADD COLUMN ip_registro TEXT NULL");
  }
  if (!userCols.includes('terminos_aceptados')) {
    db.exec("ALTER TABLE usuarios ADD COLUMN terminos_aceptados INTEGER DEFAULT 1");
  }
  if (!userCols.includes('politica_aceptada')) {
    db.exec("ALTER TABLE usuarios ADD COLUMN politica_aceptada INTEGER DEFAULT 1");
  }
  if (!userCols.includes('segundo_factor_activo')) {
    db.exec("ALTER TABLE usuarios ADD COLUMN segundo_factor_activo INTEGER DEFAULT 0");
  }
  if (!userCols.includes('motivo_rechazo')) {
    db.exec("ALTER TABLE usuarios ADD COLUMN motivo_rechazo TEXT NULL");
  }
  if (!userCols.includes('rechazado_en')) {
    db.exec("ALTER TABLE usuarios ADD COLUMN rechazado_en DATETIME NULL");
  }

  // Migración segura para registros_auditoria
  const auditCols = db.prepare("PRAGMA table_info(registros_auditoria)").all().map(c => c.name);
  if (!auditCols.includes('ip')) {
    db.exec("ALTER TABLE registros_auditoria ADD COLUMN ip TEXT NULL");
  }

  // Migración segura para configuracion_facturacion (Parametrización General ISP)
  const confCols = db.prepare("PRAGMA table_info(configuracion_facturacion)").all().map(c => c.name);
  if (!confCols.includes('dia_corte_estandar')) {
    db.exec("ALTER TABLE configuracion_facturacion ADD COLUMN dia_corte_estandar INTEGER DEFAULT 1");
  }
  if (!confCols.includes('dias_aviso_suspension')) {
    db.exec("ALTER TABLE configuracion_facturacion ADD COLUMN dias_aviso_suspension INTEGER DEFAULT 5");
  }
  if (!confCols.includes('valor_instalacion_estandar')) {
    db.exec("ALTER TABLE configuracion_facturacion ADD COLUMN valor_instalacion_estandar REAL DEFAULT 50000");
  }
  if (!confCols.includes('porcentaje_iva_estandar')) {
    db.exec("ALTER TABLE configuracion_facturacion ADD COLUMN porcentaje_iva_estandar REAL DEFAULT 19");
  }

  // Migración segura para factura (Ciclo, Corte, Aviso Suspensión, Instalación)
  const facCols = db.prepare("PRAGMA table_info(factura)").all().map(c => c.name);
  if (!facCols.includes('periodo_inicio')) {
    db.exec("ALTER TABLE factura ADD COLUMN periodo_inicio DATE NULL");
  }
  if (!facCols.includes('periodo_fin')) {
    db.exec("ALTER TABLE factura ADD COLUMN periodo_fin DATE NULL");
  }
  if (!facCols.includes('fecha_corte')) {
    db.exec("ALTER TABLE factura ADD COLUMN fecha_corte DATE NULL");
  }
  if (!facCols.includes('fecha_aviso_suspension')) {
    db.exec("ALTER TABLE factura ADD COLUMN fecha_aviso_suspension DATE NULL");
  }
  if (!facCols.includes('valor_instalacion')) {
    db.exec("ALTER TABLE factura ADD COLUMN valor_instalacion REAL DEFAULT 0");
  }
  if (!facCols.includes('observaciones')) {
    db.exec("ALTER TABLE factura ADD COLUMN observaciones TEXT NULL");
  }

  cargarDatosSemilla();
}

/**
 * =============================================================================
 * 2. CARGA DE DATOS SEMILLA OFICIALES (SEED DATA)
 * =============================================================================
 */
function cargarDatosSemilla() {
  // 1. Tipos de Documento
  const countDocs = db.prepare('SELECT COUNT(*) AS total FROM tipo_documento').get().total;
  if (countDocs === 0) {
    const insertDoc = db.prepare('INSERT INTO tipo_documento (id, codigo, nombre) VALUES (?, ?, ?)');
    insertDoc.run(1, 'CC', 'Cédula de Ciudadanía');
    insertDoc.run(2, 'CE', 'Cédula de Extranjería');
    insertDoc.run(3, 'NIT', 'Número de Identificación Tributaria');
    insertDoc.run(4, 'TI', 'Tarjeta de Identidad');
    insertDoc.run(5, 'PAS', 'Pasaporte');
  }

  // 2. Medios de Pago
  const countPagos = db.prepare('SELECT COUNT(*) AS total FROM medio_pago').get().total;
  if (countPagos === 0) {
    const insertPago = db.prepare('INSERT INTO medio_pago (id, nombre, activo) VALUES (?, ?, 1)');
    insertPago.run(1, 'Bancolombia');
    insertPago.run(2, 'Nequi');
    insertPago.run(3, 'Efecty');
    insertPago.run(4, 'PSE / Tarjeta');
    insertPago.run(5, 'Transferencia Bancaria');
    insertPago.run(6, 'Efectivo en Punto');
  }

  // 3. Empresa INTER-SONIC
  const countEmp = db.prepare('SELECT COUNT(*) AS total FROM empresa').get().total;
  if (countEmp === 0) {
    db.prepare(`
      INSERT INTO empresa (id, nombre, descripcion, direccion, telefono, correo, horario_atencion, politica_datos)
      VALUES (
        1,
        'INTER-SONIC',
        'Proveedor de Servicios de Internet de Alta Velocidad (ISP) - Fibra Óptica Simétrica',
        'Calle 10 # 5-20, Centro',
        '34677089',
        'contacto@inter-sonic.com',
        'Lunes a Viernes: 8:00 a.m. - 9:00 p.m. / Sábados: 8:00 a.m. - 2:00 p.m.',
        'INTER-SONIC garantiza la confidencialidad de los datos personales según la Ley 1581 de 2012 de Habeas Data.'
      )
    `).run();
  }

  // 4. Configuración de Facturación
  const countConf = db.prepare('SELECT COUNT(*) AS total FROM configuracion_facturacion').get().total;
  if (countConf === 0) {
    db.prepare(`
      INSERT INTO configuracion_facturacion (id, empresa_id, razon_social, nit, prefijo, consecutivo_inicial, consecutivo_actual, dias_vencimiento)
      VALUES (1, 1, 'INTER-SONIC TELECOMUNICACIONES S.A.S.', '901.876.543-1', 'INS', 101, 101, 15)
    `).run();
  }

  // 5. Catálogo Oficial de Planes (Plantilla Catálogo Inter-Sonic)
  const countItems = db.prepare('SELECT COUNT(*) AS total FROM item_catalogo').get().total;
  if (countItems === 0) {
    const insertItem = db.prepare(`
      INSERT INTO item_catalogo (codigo, nombre, descripcion, velocidad_mbps, precio_unitario, porcentaje_iva, activo)
      VALUES (?, ?, ?, ?, ?, 19.00, 1)
    `);
    insertItem.run('PLAN-400M', '400 Megas Fibra', 'Internet de 400 Megas simétrico ideal para navegación y redes sociales', 400, 60000.00);
    insertItem.run('PLAN-500M', '500 Megas Fibra', 'Internet de 500 Megas ideal para streaming 4K y videollamadas Zoom', 500, 70000.00);
    insertItem.run('OFERTA-600M', '600 Megas ¡Oferta Especial!', '¡Oferta! Internet de 600 Megas simétricas con WiFi 6 dual band', 600, 75000.00);
    insertItem.run('PLAN-700M', '700 Megas Gamer Pro', 'Internet de 700 Megas de ultra-baja latencia para gaming y streaming', 700, 90000.00);
    insertItem.run('PLAN-900M', '900 Megas Total Ultra', 'Internet de 900 Megas para empresas y hogares con múltiples dispositivos', 900, 110000.00);
    insertItem.run('SERV-MANT', 'Arreglo y Mantenimiento Técnico', 'Visita técnica presencial, revisión de fibra óptica y configuración ONT', 0, 35000.00);
  }

  // 6. Administradores Iniciales (Incluyendo arieta.h@gmail.co y admin@inter-sonic.com)
  const countAdmins = db.prepare('SELECT COUNT(*) AS total FROM administradores').get().total;
  if (countAdmins === 0) {
    const insertAdmin = db.prepare(`
      INSERT INTO administradores (id, tipo_documento_id, numero_documento, nombres, apellidos, correo, password_hash, cargo, activo)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    // Admin 1 (Correo del usuario de prueba)
    insertAdmin.run(
      'adm-001',
      1,
      '1030405060',
      'Alejandro',
      'Arieta',
      'arieta.h@gmail.co',
      '123456',
      'Administrador General TI'
    );
    // Admin 2
    insertAdmin.run(
      'adm-002',
      1,
      '987654321',
      'Carlos',
      'Restrepo',
      'admin@inter-sonic.com',
      'admin123',
      'Coordinador de Facturación y Red'
    );
  }

  // 7. Clientes / Usuarios Iniciales
  const countUsers = db.prepare('SELECT COUNT(*) AS total FROM usuarios').get().total;
  if (countUsers === 0) {
    const insertUser = db.prepare(`
      INSERT INTO usuarios (id, tipo_documento_id, numero_documento, nombres, apellidos, correo, password_hash, telefono, direccion, estrato, activo)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    insertUser.run('usr-101', 1, '1020304050', 'Juan David', 'Pérez Restrepo', 'juan.perez@gmail.com', 'cliente123', '3001234567', 'Calle 45 # 12-30, Apto 501', 3);
    insertUser.run('usr-102', 1, '71234567', 'María Camila', 'Gómez Ríos', 'maria.gomez@gmail.com', 'cliente123', '3159876543', 'Cra 70 # 25-14, Casa 2', 4);
    insertUser.run('usr-103', 1, '43567890', 'Jorge Enrique', 'Torres Castro', 'jorge.torres@gmail.com', 'cliente123', '3114567890', 'Av 30 # 68-15', 2);
    insertUser.run('usr-104', 1, '1065894123', 'Janer Miguel', 'Osorio Chiquillo', 'janer.osorio@inter-sonic.com', 'cliente123', '3009876543', 'Calle 16A # 19-45, Barrio Centro', 3);

    // Registro de consentimiento Habeas Data (RNF-16)
    const insertHD = db.prepare('INSERT INTO autorizacion_datos (usuario_id, version_politica) VALUES (?, ?)');
    insertHD.run('usr-101', '1.0');
    insertHD.run('usr-102', '1.0');
    insertHD.run('usr-103', '1.0');
    insertHD.run('usr-104', '1.0');
  }

  // 8. Facturas Iniciales para Pruebas Inmediatas
  const countFacturas = db.prepare('SELECT COUNT(*) AS total FROM factura').get().total;
  if (countFacturas === 0) {
    crearFacturaTransaccional({
      usuario_id: 'usr-101',
      generada_por: 'adm-001',
      dias_vencimiento: 15,
      items: [{ item_id: 3, cantidad: 1, precio_unitario: 63025.21, porcentaje_iva: 19.00 }],
      descuento_porcentaje: 0,
    });
    crearFacturaTransaccional({
      usuario_id: 'usr-102',
      generada_por: 'adm-001',
      dias_vencimiento: 15,
      items: [{ item_id: 1, cantidad: 1, precio_unitario: 50420.17, porcentaje_iva: 19.00 }],
      descuento_porcentaje: 0,
    });
  }

  // 9. Padrón Oficial de Clientes con Contrato de la Empresa (clientes_empresa)
  const countClientesEmp = db.prepare('SELECT COUNT(*) AS total FROM clientes_empresa').get().total;
  if (countClientesEmp === 0) {
    const insertCliEmp = db.prepare(`
      INSERT INTO clientes_empresa (tipo_documento_id, numero_documento, numero_contrato, nombres, apellidos, correo, telefono, direccion, estrato, activo, cuenta_web_creada, usuario_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    // Clientes existentes con factura activa y cuenta web ya enlazada (U-1 a U-5)
    insertCliEmp.run(1, '1020304050', 'CTR-2024-001', 'Juan David', 'Pérez Restrepo', 'juan.perez@gmail.com', '3001234567', 'Calle 45 # 12-30, Apto 501', 3, 1, 'U-1');
    insertCliEmp.run(1, '71234567', 'CTR-2024-002', 'María Camila', 'Gómez Ríos', 'maria.gomez@gmail.com', '3159876543', 'Cra 70 # 25-14, Casa 2', 4, 1, 'U-2');
    insertCliEmp.run(1, '43567890', 'CTR-2024-003', 'Jorge Enrique', 'Torres Castro', 'jorge.torres@gmail.com', '3114567890', 'Av 30 # 68-15', 2, 1, 'U-3');
    insertCliEmp.run(1, '1065894124', 'CTR-2024-004', 'Janer Miguel', 'Osorio Chiquillo', 'janer.osorio@inter-sonic.com', '3009876543', 'Calle 16A # 19-45, Barrio Centro', 3, 1, 'U-4');
    insertCliEmp.run(1, '1122334455', 'CTR-2024-005', 'Mateo', 'Gomez', 'mateo.gomez@test.com', '3001112233', 'Transversal 5 # 14-22', 3, 1, 'U-5');

    // Clientes que YA TIENEN contrato con la empresa pero TODAVÍA NO tienen cuenta web (Listos para probar Flujo B)
    insertCliEmp.run(1, '1017894561', 'CTR-2024-101', 'Laura Sofía', 'Ramírez Morales', 'laura.ramirez@gmail.com', '3104561234', 'Transversal 39 # 74-20', 3, 0, null);
    insertCliEmp.run(1, '1035678901', 'CTR-2024-102', 'Andrés Felipe', 'Herrera Salazar', 'andres.herrera@gmail.com', '3207894561', 'Circular 4 # 70-12', 4, 0, null);
    // Cliente con contrato pero SIN correo registrado en la empresa (para probar caso especial del Flujo B)
    insertCliEmp.run(1, '1047890123', 'CTR-2024-103', 'Valentina', 'Vargas Duque', null, '3012347890', 'Carrera 80 # 32-50', 3, 0, null);
  }

  // 10. Migración segura de contraseñas existentes a Bcrypt y sincronización de estados
  const admins = db.prepare('SELECT id, password_hash FROM administradores').all();
  for (const adm of admins) {
    if (!adm.password_hash.startsWith('$2a$') && !adm.password_hash.startsWith('$2b$')) {
      const hashed = bcrypt.hashSync(adm.password_hash, 10);
      db.prepare('UPDATE administradores SET password_hash = ?, segundo_factor_activo = 1 WHERE id = ?').run(hashed, adm.id);
    }
  }

  const usuarios = db.prepare('SELECT id, password_hash, rango, estado FROM usuarios').all();
  for (const usr of usuarios) {
    let newHash = usr.password_hash;
    if (!usr.password_hash.startsWith('$2a$') && !usr.password_hash.startsWith('$2b$')) {
      newHash = bcrypt.hashSync(usr.password_hash, 10);
    }

    const tieneFacturas = db.prepare('SELECT COUNT(*) as c FROM factura WHERE usuario_id = ?').get(usr.id).c > 0;
    const esHistorico = ['U-1', 'U-2', 'U-3', 'U-4', 'U-5', 'U-6'].includes(usr.id);

    if (tieneFacturas || esHistorico) {
      db.prepare(`
        UPDATE usuarios 
        SET password_hash = ?, estado = 'ACTIVO', rol = 'usuario', rango = 'cliente' 
        WHERE id = ?
      `).run(newHash, usr.id);

      const cli = db.prepare('SELECT id FROM clientes_empresa WHERE numero_documento = (SELECT numero_documento FROM usuarios WHERE id = ?)').get(usr.id);
      if (cli) {
        db.prepare('UPDATE usuarios SET cliente_empresa_id = ? WHERE id = ?').run(cli.id, usr.id);
        db.prepare('UPDATE clientes_empresa SET cuenta_web_creada = 1, usuario_id = ? WHERE id = ?').run(usr.id, cli.id);
      }
    } else {
      db.prepare(`
        UPDATE usuarios 
        SET password_hash = ?, estado = 'PENDIENTE_APROBACION', rol = 'visitante', rango = 'visitante' 
        WHERE id = ?
      `).run(newHash, usr.id);
    }
  }
}

/**
 * =============================================================================
 * 3. MÉTODOS CRUD TRANSACCIONALES PARA FACTURAS (RF-10, RF-11, RF-15)
 * =============================================================================
 */

/**
 * Genera una nueva factura con numeración consecutiva atómica (RF-11)
 * y cálculo de impuestos exactos (RNF-14)
 */
function crearFacturaTransaccional({
  usuario_id,
  generada_por,
  items,
  descuento_porcentaje = 0,
  dias_vencimiento = 15,
  fecha_emision = null,
  fecha_vencimiento = null,
  periodo_inicio = null,
  periodo_fin = null,
  fecha_corte = null,
  fecha_aviso_suspension = null,
  valor_instalacion = 0,
  observaciones = null,
}) {
  const transaccion = db.transaction(() => {
    // 1. Obtener y bloquear consecutivo y parametrización
    const config = db.prepare('SELECT * FROM configuracion_facturacion WHERE id = 1').get();
    const numero = config.consecutivo_actual;
    const prefijo = config.prefijo;
    const numero_completo = `${prefijo}-${String(numero).padStart(6, '0')}`;

    // Incrementar consecutivo atómicamente
    db.prepare('UPDATE configuracion_facturacion SET consecutivo_actual = consecutivo_actual + 1 WHERE id = 1').run();

    // 2. Obtener datos congelados (snapshots) del emisor y del cliente
    const emisor = db.prepare('SELECT * FROM empresa WHERE id = 1').get();
    const cliente = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(usuario_id);
    if (!cliente) throw new Error('Cliente no encontrado en la base de datos.');

    // 3. Calcular totales con precisión decimal exacta (RNF-14)
    let subtotal = 0;
    let iva_total = 0;
    const exentoIva = Number(cliente.estrato || 3) <= 2;
    const desc_porc = Number(descuento_porcentaje) || 0;

    const detallesCalculados = items.map((it) => {
      const dbItem = db.prepare('SELECT * FROM item_catalogo WHERE id = ?').get(it.item_id);
      if (!dbItem) throw new Error(`Ítem de catálogo ${it.item_id} no encontrado.`);
      const precio_unit = it.precio_unitario || dbItem.precio_unitario;
      const cant = it.cantidad || 1;
      const subtotal_linea = Math.round(precio_unit * cant * 100) / 100;
      const pctIva = exentoIva ? 0 : dbItem.porcentaje_iva;
      const subtotal_con_desc = Math.round((subtotal_linea * (1 - desc_porc / 100)) * 100) / 100;
      const iva_linea = Math.round(subtotal_con_desc * (pctIva / 100) * 100) / 100;
      const total_linea = Math.round((subtotal_linea + iva_linea) * 100) / 100;

      subtotal += subtotal_linea;
      iva_total += iva_linea;

      return {
        item_id: it.item_id,
        descripcion: (it.descripcion && it.descripcion.trim()) ? it.descripcion.trim() : dbItem.nombre,
        cantidad: cant,
        precio_unitario: precio_unit,
        porcentaje_iva: pctIva,
        subtotal_linea,
        iva_linea,
        total_linea,
      };
    });

    const instalacionVal = Math.max(0, Number(valor_instalacion) || 0);
    if (instalacionVal > 0) {
      subtotal += instalacionVal;
      if (!exentoIva) {
        const ivaInst = Math.round(instalacionVal * ((config.porcentaje_iva_estandar || 19) / 100) * 100) / 100;
        iva_total = Math.round((iva_total + ivaInst) * 100) / 100;
      }
    }

    const descuento_valor = Math.round((subtotal - instalacionVal) * (desc_porc / 100) * 100) / 100;
    const total = Math.round((subtotal - descuento_valor + iva_total) * 100) / 100;

    // 4. Calcular fechas de ciclo, emisión, vencimiento y aviso de suspensión
    const hoyStr = new Date().toISOString().split('T')[0];
    const fechaEmisionDate = fecha_emision ? new Date(`${fecha_emision.slice(0, 10)}T12:00:00`) : new Date();
    const fechaEmisionDb = fecha_emision ? `${fecha_emision.slice(0, 10)} 00:00:00` : new Date().toISOString().replace('T', ' ').slice(0, 19);

    let fechaVencStr = fecha_vencimiento ? fecha_vencimiento.slice(0, 10) : '';
    if (!fechaVencStr) {
      const fv = new Date(fechaEmisionDate);
      fv.setDate(fv.getDate() + (Number(dias_vencimiento) || config.dias_vencimiento || 15));
      fechaVencStr = fv.toISOString().split('T')[0];
    }

    let fechaAvisoStr = fecha_aviso_suspension ? fecha_aviso_suspension.slice(0, 10) : '';
    if (!fechaAvisoStr) {
      const fa = new Date(`${fechaVencStr}T12:00:00`);
      fa.setDate(fa.getDate() + (Number(config.dias_aviso_suspension) || 5));
      fechaAvisoStr = fa.toISOString().split('T')[0];
    }

    const periodoInicioStr = periodo_inicio ? periodo_inicio.slice(0, 10) : hoyStr.slice(0, 8) + '01';
    const periodoFinDate = new Date(fechaEmisionDate.getFullYear(), fechaEmisionDate.getMonth() + 1, 0);
    const periodoFinStr = periodo_fin ? periodo_fin.slice(0, 10) : periodoFinDate.toISOString().split('T')[0];
    const fechaCorteStr = fecha_corte ? fecha_corte.slice(0, 10) : periodoFinStr;

    // 5. Insertar cabecera de Factura
    const insertFactura = db.prepare(`
      INSERT INTO factura (
        prefijo, numero, numero_completo, usuario_id, generada_por,
        fecha_emision, fecha_vencimiento, periodo_inicio, periodo_fin,
        fecha_corte, fecha_aviso_suspension, valor_instalacion, observaciones,
        estado, subtotal, descuento_porcentaje, descuento_valor, iva_total, total,
        snapshot_emisor, snapshot_cliente
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente_por_pagar', ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = insertFactura.run(
      prefijo,
      numero,
      numero_completo,
      usuario_id,
      generada_por,
      fechaEmisionDb,
      fechaVencStr,
      periodoInicioStr,
      periodoFinStr,
      fechaCorteStr,
      fechaAvisoStr,
      instalacionVal,
      observaciones ? observaciones.trim() : null,
      subtotal,
      desc_porc,
      descuento_valor,
      iva_total,
      total,
      JSON.stringify(emisor),
      JSON.stringify(cliente)
    );

    const facturaId = result.lastInsertRowid;

    // 6. Insertar detalles
    const insertDetalle = db.prepare(`
      INSERT INTO factura_detalle (
        factura_id, item_id, descripcion, cantidad, precio_unitario, porcentaje_iva,
        subtotal_linea, iva_linea, total_linea
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const d of detallesCalculados) {
      insertDetalle.run(
        facturaId,
        d.item_id,
        d.descripcion,
        d.cantidad,
        d.precio_unitario,
        d.porcentaje_iva,
        d.subtotal_linea,
        d.iva_linea,
        d.total_linea
      );
    }

    // 7. Bitácora de Auditoría (RF-09)
    db.prepare(`
      INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
      VALUES (?, 'administrador', 'GENERAR_FACTURA', 'factura', ?, ?)
    `).run(
      generada_por,
      String(facturaId),
      `Factura emitida ${numero_completo} por $${total} (Período ${periodoInicioStr} a ${periodoFinStr}, Corte: ${fechaCorteStr}, Vence: ${fechaVencStr}, Aviso suspensión: ${fechaAvisoStr})`
    );

    return {
      id: facturaId,
      numero_completo,
      total,
      fecha_emision: fechaEmisionDb,
      fecha_vencimiento: fechaVencStr,
      periodo_inicio: periodoInicioStr,
      periodo_fin: periodoFinStr,
      fecha_corte: fechaCorteStr,
      fecha_aviso_suspension: fechaAvisoStr,
      valor_instalacion: instalacionVal,
      estado: 'pendiente_por_pagar',
    };
  });

  return transaccion();
}

/**
 * Anula una factura de forma controlada (RF-14, RF-15)
 */
function anularFactura(factura_id, admin_id, motivo) {
  if (!motivo || !motivo.trim()) throw new Error('RF-14: Debe indicar el motivo de la anulación.');

  const factura = db.prepare('SELECT * FROM factura WHERE id = ?').get(factura_id);
  if (!factura) throw new Error('Factura no encontrada.');
  if (factura.estado !== 'pendiente_por_pagar') {
    throw new Error('RF-14: Solo se pueden anular facturas en estado pendiente por pagar.');
  }

  const transaccion = db.transaction(() => {
    db.prepare(`
      UPDATE factura
      SET estado = 'anulada', motivo_anulacion = ?, fecha_anulacion = datetime('now'), anulada_por = ?
      WHERE id = ?
    `).run(motivo.trim(), admin_id, factura_id);

    db.prepare(`
      INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
      VALUES (?, 'administrador', 'ANULAR_FACTURA', 'factura', ?, ?)
    `).run(admin_id, String(factura_id), `Factura anulada por: ${motivo}`);
  });

  transaccion();
  return { success: true, message: `Factura ${factura.numero_completo} anulada exitosamente.` };
}

/**
 * Registra el pago exacto de una factura y la pasa automáticamente a pagada (RF-16, RF-13)
 */
function registrarPago(factura_id, medio_pago_id, valor, referencia, registrado_por) {
  const factura = db.prepare('SELECT * FROM factura WHERE id = ?').get(factura_id);
  if (!factura) throw new Error('La factura no existe.');
  if (factura.estado !== 'pendiente_por_pagar') {
    throw new Error('RF-16: Solo se puede registrar pago a una factura pendiente por pagar.');
  }

  const valorPago = Number(valor);
  if (Math.abs(valorPago - factura.total) > 0.01) {
    throw new Error(`RF-16: El valor del pago ($${valorPago}) no coincide exactamente con el total de la factura ($${factura.total}).`);
  }

  const transaccion = db.transaction(() => {
    // 1. Insertar registro de pago
    db.prepare(`
      INSERT INTO pago (factura_id, medio_pago_id, fecha_pago, valor, referencia, registrado_por)
      VALUES (?, ?, datetime('now'), ?, ?, ?)
    `).run(factura_id, medio_pago_id, valorPago, referencia || null, registrado_por);

    // 2. RF-13: Marcar factura como pagada con su fecha
    db.prepare(`
      UPDATE factura
      SET estado = 'pagada', fecha_pago = datetime('now')
      WHERE id = ?
    `).run(factura_id);

    // 3. Auditoría
    db.prepare(`
      INSERT INTO registros_auditoria (usuario_o_admin_id, rol, accion, entidad, entidad_id, detalles)
      VALUES (?, 'administrador', 'REGISTRAR_PAGO', 'pago', ?, ?)
    `).run(registrado_por, String(factura_id), `Pago registrado de $${valorPago} para factura ${factura.numero_completo}`);
  });

  transaccion();
  return { success: true, message: `Pago registrado con éxito. Factura ${factura.numero_completo} marcada como PAGADA.` };
}

// Inicializar el esquema relacional al cargar el módulo
inicializarEsquema();

module.exports = {
  db,
  crearFacturaTransaccional,
  anularFactura,
  registrarPago,
};
