-- =============================================================================
-- ESQUEMA COMPLETO Y DATOS INICIALES PARA SUPABASE (POSTGRESQL) - INTER-SONIC
-- =============================================================================
-- Instrucciones:
-- 1. Copia todo este código.
-- 2. En el panel de Supabase, ve a 'SQL Editor' (ícono >_ en el menú lateral).
-- 3. Crea una 'New query', pega este contenido y haz clic en 'Run' (o presiona Ctrl+Enter).
-- 4. Vuelve a 'Table Editor' y verás todas las tablas y datos creados y listos.
-- =============================================================================

-- 1. TABLA: tipo_documento
CREATE TABLE IF NOT EXISTS tipo_documento (
    id SERIAL PRIMARY KEY,
    codigo VARCHAR(10) NOT NULL UNIQUE,
    nombre VARCHAR(100) NOT NULL
);

-- 2. TABLA: medio_pago
CREATE TABLE IF NOT EXISTS medio_pago (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    activo SMALLINT NOT NULL DEFAULT 1
);

-- 3. TABLA: empresa
CREATE TABLE IF NOT EXISTS empresa (
    id INT PRIMARY KEY CHECK (id = 1),
    nombre VARCHAR(150) NOT NULL,
    descripcion TEXT,
    direccion VARCHAR(200),
    telefono VARCHAR(50),
    correo VARCHAR(100),
    horario_atencion TEXT,
    politica_datos TEXT,
    version_politica VARCHAR(10) DEFAULT '1.0',
    actualizada_en TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. TABLA: configuracion_facturacion
CREATE TABLE IF NOT EXISTS configuracion_facturacion (
    id INT PRIMARY KEY CHECK (id = 1),
    empresa_id INT DEFAULT 1 REFERENCES empresa(id),
    razon_social VARCHAR(150) NOT NULL,
    nit VARCHAR(50) NOT NULL,
    responsable_iva SMALLINT DEFAULT 1,
    prefijo VARCHAR(10) NOT NULL,
    consecutivo_inicial INT DEFAULT 101,
    consecutivo_actual INT DEFAULT 101,
    dias_vencimiento INT DEFAULT 15,
    actualizada_en TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. TABLA: administradores
CREATE TABLE IF NOT EXISTS administradores (
    id VARCHAR(50) PRIMARY KEY,
    tipo_documento_id INT NOT NULL REFERENCES tipo_documento(id),
    numero_documento VARCHAR(50) NOT NULL UNIQUE,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    correo VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    cargo VARCHAR(100) NOT NULL DEFAULT 'Administrador de Sistema',
    activo SMALLINT NOT NULL DEFAULT 1,
    intentos_fallidos INT DEFAULT 0,
    bloqueada_hasta TIMESTAMPTZ NULL,
    creado_en TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. TABLA: usuarios (Formato de ID: U-1, U-2, U-3... RNF / Requerimientos)
CREATE TABLE IF NOT EXISTS usuarios (
    id VARCHAR(50) PRIMARY KEY,
    tipo_documento_id INT NOT NULL REFERENCES tipo_documento(id),
    numero_documento VARCHAR(50) NOT NULL,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    correo VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    telefono VARCHAR(50) NOT NULL,
    direccion VARCHAR(200) NOT NULL,
    estrato INT NOT NULL DEFAULT 3,
    rango VARCHAR(20) NOT NULL DEFAULT 'visitante',
    activo SMALLINT NOT NULL DEFAULT 1,
    intentos_fallidos INT DEFAULT 0,
    bloqueada_hasta TIMESTAMPTZ NULL,
    creado_en TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (tipo_documento_id, numero_documento)
);

-- 7. TABLA: autorizacion_datos (Habeas Data RNF-16)
CREATE TABLE IF NOT EXISTS autorizacion_datos (
    id SERIAL PRIMARY KEY,
    usuario_id VARCHAR(50) NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    version_politica VARCHAR(20) NOT NULL,
    fecha_autorizacion TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (usuario_id, version_politica)
);

-- 8. TABLA: item_catalogo (Planes y Servicios ISP)
CREATE TABLE IF NOT EXISTS item_catalogo (
    id SERIAL PRIMARY KEY,
    codigo VARCHAR(50) NOT NULL UNIQUE,
    nombre VARCHAR(150) NOT NULL,
    descripcion TEXT,
    velocidad_mbps INT DEFAULT 0,
    precio_unitario NUMERIC(12,2) NOT NULL CHECK (precio_unitario >= 0),
    porcentaje_iva NUMERIC(5,2) NOT NULL DEFAULT 19.00 CHECK (porcentaje_iva BETWEEN 0 AND 100),
    activo SMALLINT NOT NULL DEFAULT 1,
    creado_en TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. TABLA: factura (Facturación Electrónica RF-10 a RF-15)
CREATE TABLE IF NOT EXISTS factura (
    id SERIAL PRIMARY KEY,
    prefijo VARCHAR(10) NOT NULL,
    numero INT NOT NULL,
    numero_completo VARCHAR(30) NOT NULL UNIQUE,
    usuario_id VARCHAR(50) NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    generada_por VARCHAR(50) NOT NULL REFERENCES administradores(id) ON DELETE RESTRICT,
    fecha_emision TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    fecha_vencimiento DATE NOT NULL,
    estado VARCHAR(30) NOT NULL DEFAULT 'pendiente_por_pagar' CHECK (estado IN ('pendiente_por_pagar', 'pagada', 'anulada')),
    subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
    descuento_porcentaje NUMERIC(5,2) DEFAULT 0.00,
    descuento_valor NUMERIC(12,2) DEFAULT 0.00,
    iva_total NUMERIC(12,2) NOT NULL CHECK (iva_total >= 0),
    total NUMERIC(12,2) NOT NULL CHECK (total >= 0),
    fecha_pago TIMESTAMPTZ NULL,
    motivo_anulacion TEXT NULL,
    fecha_anulacion TIMESTAMPTZ NULL,
    anulada_por VARCHAR(50) NULL REFERENCES administradores(id),
    snapshot_emisor TEXT NOT NULL,
    snapshot_cliente TEXT NOT NULL,
    UNIQUE (prefijo, numero)
);

-- 10. TABLA: factura_detalle
CREATE TABLE IF NOT EXISTS factura_detalle (
    id SERIAL PRIMARY KEY,
    factura_id INT NOT NULL REFERENCES factura(id) ON DELETE RESTRICT,
    item_id INT NOT NULL REFERENCES item_catalogo(id) ON DELETE RESTRICT,
    descripcion VARCHAR(200) NOT NULL,
    cantidad NUMERIC(10,2) NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(12,2) NOT NULL CHECK (precio_unitario >= 0),
    porcentaje_iva NUMERIC(5,2) NOT NULL,
    subtotal_linea NUMERIC(12,2) NOT NULL,
    iva_linea NUMERIC(12,2) NOT NULL,
    total_linea NUMERIC(12,2) NOT NULL
);

-- 11. TABLA: pago (Conciliación de Pagos RF-16)
CREATE TABLE IF NOT EXISTS pago (
    id SERIAL PRIMARY KEY,
    factura_id INT NOT NULL UNIQUE REFERENCES factura(id) ON DELETE RESTRICT,
    medio_pago_id INT NOT NULL REFERENCES medio_pago(id),
    fecha_pago TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    valor NUMERIC(12,2) NOT NULL CHECK (valor > 0),
    referencia VARCHAR(100),
    registrado_por VARCHAR(50) NOT NULL REFERENCES administradores(id),
    registrado_en TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 12. TABLA: registros_auditoria (Auditoría RNF-15)
CREATE TABLE IF NOT EXISTS registros_auditoria (
    id SERIAL PRIMARY KEY,
    usuario_o_admin_id VARCHAR(50),
    rol VARCHAR(30) NOT NULL,
    accion VARCHAR(50) NOT NULL,
    entidad VARCHAR(50) NOT NULL,
    entidad_id VARCHAR(50),
    detalles TEXT,
    creado_en TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 13. TABLA: solicitudes_admision (Admisiones y Rangos: Visitante / Cliente / Admin)
CREATE TABLE IF NOT EXISTS solicitudes_admision (
    id SERIAL PRIMARY KEY,
    usuario_id VARCHAR(50) NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    tipo_solicitud VARCHAR(50) NOT NULL DEFAULT 'admision_cliente',
    asunto VARCHAR(200) NOT NULL,
    mensaje TEXT,
    estado VARCHAR(20) NOT NULL DEFAULT 'pendiente',
    respuesta_admin TEXT,
    creado_en TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 14. TABLA: incidencias (Reportes de Fallas e Incidencias Técnicas)
CREATE TABLE IF NOT EXISTS incidencias (
    id SERIAL PRIMARY KEY,
    usuario_id VARCHAR(50),
    tipo VARCHAR(50) NOT NULL,
    motivo VARCHAR(150) NOT NULL,
    detalle TEXT NOT NULL,
    hora_inicio TIMESTAMPTZ,
    hora_fin TIMESTAMPTZ,
    evidencia_url TEXT,
    estado VARCHAR(20) NOT NULL DEFAULT 'abierta',
    creado_en TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- =============================================================================
-- INSERCIÓN DE DATOS SEMILLA (OFICIALES DE INTER-SONIC)
-- =============================================================================

-- Tipos de Documento
INSERT INTO tipo_documento (id, codigo, nombre) VALUES
(1, 'CC', 'Cédula de Ciudadanía'),
(2, 'CE', 'Cédula de Extranjería'),
(3, 'NIT', 'Número de Identificación Tributaria'),
(4, 'TI', 'Tarjeta de Identidad'),
(5, 'PAS', 'Pasaporte')
ON CONFLICT (id) DO NOTHING;

-- Medios de Pago
INSERT INTO medio_pago (id, nombre, activo) VALUES
(1, 'Bancolombia', 1),
(2, 'Nequi', 1),
(3, 'Efecty', 1),
(4, 'PSE / Tarjeta', 1),
(5, 'Transferencia Bancaria', 1),
(6, 'Efectivo en Punto', 1)
ON CONFLICT (id) DO NOTHING;

-- Empresa
INSERT INTO empresa (id, nombre, descripcion, direccion, telefono, correo, horario_atencion, politica_datos) VALUES
(1, 'INTER-SONIC', 'Proveedor de Servicios de Internet de Alta Velocidad (ISP) - Fibra Óptica Simétrica', 'Calle 10 # 5-20, Centro', '34677089', 'contacto@inter-sonic.com', 'Lunes a Viernes: 8:00 a.m. - 9:00 p.m. / Sábados: 8:00 a.m. - 2:00 p.m.', 'INTER-SONIC garantiza la confidencialidad de los datos personales según la Ley 1581 de 2012 de Habeas Data.')
ON CONFLICT (id) DO NOTHING;

-- Configuración de Facturación
INSERT INTO configuracion_facturacion (id, empresa_id, razon_social, nit, prefijo, consecutivo_inicial, consecutivo_actual, dias_vencimiento) VALUES
(1, 1, 'INTER-SONIC TELECOMUNICACIONES S.A.S.', '901.876.543-1', 'INS', 101, 103, 15)
ON CONFLICT (id) DO NOTHING;

-- Catálogo de Planes
INSERT INTO item_catalogo (id, codigo, nombre, descripcion, velocidad_mbps, precio_unitario, porcentaje_iva, activo) VALUES
(1, 'PLAN-400M', '400 Megas Fibra', 'Internet de 400 Megas simétrico ideal para navegación y redes sociales', 400, 60000.00, 19.00, 1),
(2, 'PLAN-500M', '500 Megas Fibra', 'Internet de 500 Megas ideal para streaming 4K y videollamadas Zoom', 500, 70000.00, 19.00, 1),
(3, 'OFERTA-600M', '600 Megas ¡Oferta Especial!', '¡Oferta! Internet de 600 Megas simétricas con WiFi 6 dual band', 600, 75000.00, 19.00, 1),
(4, 'PLAN-700M', '700 Megas Gamer Pro', 'Internet de 700 Megas de ultra-baja latencia para gaming y streaming', 700, 90000.00, 19.00, 1),
(5, 'PLAN-900M', '900 Megas Total Ultra', 'Internet de 900 Megas para empresas y hogares con múltiples dispositivos', 900, 110000.00, 19.00, 1),
(6, 'SERV-MANT', 'Arreglo y Mantenimiento Técnico', 'Visita técnica presencial, revisión de fibra óptica y configuración ONT', 0, 35000.00, 19.00, 1)
ON CONFLICT (id) DO NOTHING;

-- Administradores
INSERT INTO administradores (id, tipo_documento_id, numero_documento, nombres, apellidos, correo, password_hash, cargo, activo) VALUES
('adm-001', 1, '1030405060', 'Alejandro', 'Arieta', 'arieta.h@gmail.co', '123456', 'Administrador General TI', 1),
('adm-002', 1, '987654321', 'Carlos', 'Restrepo', 'admin@inter-sonic.com', 'admin123', 'Coordinador de Facturación y Red', 1)
ON CONFLICT (id) DO NOTHING;

-- Usuarios (Identificadores en formato U-1, U-2, U-3... incluyendo Janer Miguel Osorio Chiquillo)
INSERT INTO usuarios (id, tipo_documento_id, numero_documento, nombres, apellidos, correo, password_hash, telefono, direccion, estrato, rango, activo) VALUES
('U-1', 1, '1020304050', 'Juan David', 'Pérez Restrepo', 'juan.perez@gmail.com', 'cliente123', '3001234567', 'Calle 45 # 12-30, Apto 501', 3, 'cliente', 1),
('U-2', 1, '71234567', 'María Camila', 'Gómez Ríos', 'maria.gomez@gmail.com', 'cliente123', '3159876543', 'Cra 70 # 25-14, Casa 2', 4, 'cliente', 1),
('U-3', 1, '43567890', 'Jorge Enrique', 'Torres Castro', 'jorge.torres@gmail.com', 'cliente123', '3114567890', 'Av 30 # 68-15', 2, 'cliente', 1),
('U-4', 1, '1065894123', 'Janer Miguel', 'Osorio Chiquillo', 'janer.osorio@inter-sonic.com', 'cliente123', '3009876543', 'Calle 16A # 19-45, Barrio Centro', 3, 'cliente', 1),
('U-5', 1, '1017894561', 'Laura Sofía', 'Ramírez Morales', 'laura.ramirez@gmail.com', 'cliente123', '3104561234', 'Transversal 39 # 74-20', 3, 'cliente', 1),
('U-6', 1, '1035678901', 'Andrés Felipe', 'Herrera Salazar', 'andres.herrera@gmail.com', 'cliente123', '3207894561', 'Circular 4 # 70-12', 4, 'cliente', 1),
('U-7', 1, '1047890123', 'Valentina', 'Vargas Duque', 'valentina.vargas@gmail.com', 'cliente123', '3012347890', 'Carrera 80 # 32-50', 3, 'cliente', 1),
('U-8', 1, '1098765432', 'David Esteban', 'Montoya Calle', 'david.montoya@gmail.com', 'cliente123', '3145678901', 'Calle 10 sur # 50FF-28', 5, 'cliente', 1)
ON CONFLICT (id) DO NOTHING;

-- Consentimientos Habeas Data
INSERT INTO autorizacion_datos (usuario_id, version_politica) VALUES
('U-1', '1.0'),
('U-2', '1.0'),
('U-3', '1.0'),
('U-4', '1.0'),
('U-5', '1.0'),
('U-6', '1.0'),
('U-7', '1.0'),
('U-8', '1.0')
ON CONFLICT DO NOTHING;

-- Facturas de Ejemplo
INSERT INTO factura (id, prefijo, numero, numero_completo, usuario_id, generada_por, fecha_emision, fecha_vencimiento, estado, subtotal, descuento_porcentaje, descuento_valor, iva_total, total, snapshot_emisor, snapshot_cliente) VALUES
(1, 'INS', 101, 'INS-000101', 'U-1', 'adm-001', CURRENT_TIMESTAMP, CURRENT_DATE + INTERVAL '15 days', 'pendiente_por_pagar', 63025.21, 0, 0, 11974.79, 75000.00, '{"nombre":"INTER-SONIC","nit":"901.876.543-1"}', '{"nombre":"Juan David Pérez Restrepo","doc":"1020304050"}'),
(2, 'INS', 102, 'INS-000102', 'U-4', 'adm-001', CURRENT_TIMESTAMP, CURRENT_DATE + INTERVAL '15 days', 'pendiente_por_pagar', 50420.17, 0, 0, 9579.83, 60000.00, '{"nombre":"INTER-SONIC","nit":"901.876.543-1"}', '{"nombre":"Janer Miguel Osorio Chiquillo","doc":"1065894123"}')
ON CONFLICT (id) DO NOTHING;

-- Detalle de Facturas
INSERT INTO factura_detalle (id, factura_id, item_id, descripcion, cantidad, precio_unitario, porcentaje_iva, subtotal_linea, iva_linea, total_linea) VALUES
(1, 1, 3, '600 Megas ¡Oferta Especial!', 1, 63025.21, 19.00, 63025.21, 11974.79, 75000.00),
(2, 2, 1, '400 Megas Fibra', 1, 50420.17, 19.00, 50420.17, 9579.83, 60000.00)
ON CONFLICT (id) DO NOTHING;
