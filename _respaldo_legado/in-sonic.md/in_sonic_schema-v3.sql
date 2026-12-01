-- =============================================================================
-- IN-Sonic - Script de Base de Datos (MySQL 8.0 / MariaDB)
-- Especificaciones Tecnicas y de Producto (TRD y PRD)
-- Nombres de Tablas y Campos completamente en Espanol sin caracteres especiales
-- =============================================================================

CREATE DATABASE IF NOT EXISTS in_sonic_db 
    CHARACTER SET utf8mb4 
    COLLATE utf8mb4_unicode_ci;

USE in_sonic_db;

-- Deshabilitar restricciones temporalmente para la creacion limpia
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS facturas;
DROP TABLE IF EXISTS registros_organizacionales;
DROP TABLE IF EXISTS registros_auditoria;
DROP TABLE IF EXISTS usuarios;
DROP TABLE IF EXISTS roles;

SET FOREIGN_KEY_CHECKS = 1;

-- =============================================================================
-- 1. TABLA: roles
-- Define los perfiles del sistema y la matriz de permisos RBAC
-- =============================================================================
CREATE TABLE roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE,
    descripcion VARCHAR(255) NULL,
    permisos_json JSON NULL COMMENT 'Matriz de permisos almacenada en formato JSON',
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 2. TABLA: usuarios
-- Usuarios del sistema, autenticacion BCrypt, control de bloqueo e intentos
-- =============================================================================
CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    correo_electronico VARCHAR(150) NOT NULL UNIQUE,
    clave_hash VARCHAR(255) NOT NULL COMMENT 'Hash de contrasena generado con BCrypt',
    rol_id INT NOT NULL,
    estado ENUM('activo', 'bloqueado', 'inactivo') NOT NULL DEFAULT 'activo',
    intentos_fallidos INT NOT NULL DEFAULT 0 COMMENT 'Contador de intentos fallidos (bloqueo automatico tras 4 intentos)',
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_usuarios_roles FOREIGN KEY (rol_id) REFERENCES roles(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    INDEX idx_usuarios_correo (correo_electronico),
    INDEX idx_usuarios_estado (estado),
    INDEX idx_usuarios_rol (rol_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 3. TABLA: registros_auditoria
-- Registro automatico e inalterable de operaciones mutativas
-- =============================================================================
CREATE TABLE registros_auditoria (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NULL COMMENT 'ID del usuario ejecutor (NULL si es evento del sistema)',
    accion VARCHAR(50) NOT NULL COMMENT 'Tipo de accion: CREAR, ACTUALIZAR, ELIMINAR, LOGIN_FALLIDO',
    entidad VARCHAR(50) NOT NULL COMMENT 'Entidad o tabla afectada',
    entidad_id BIGINT NULL COMMENT 'ID del registro afectado',
    detalles_json JSON NULL COMMENT 'Detalles complementarios (cambios de valores, IP, User Agent)',
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_auditoria_usuarios FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX idx_auditoria_usuario (usuario_id),
    INDEX idx_auditoria_accion (accion),
    INDEX idx_auditoria_entidad (entidad, entidad_id),
    INDEX idx_auditoria_creado_en (creado_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 4. TABLA: registros_organizacionales
-- Registros de informacion organizacional centralizada (CRUD)
-- =============================================================================
CREATE TABLE registros_organizacionales (
    id INT AUTO_INCREMENT PRIMARY KEY,
    categoria VARCHAR(50) NOT NULL,
    titulo VARCHAR(200) NOT NULL,
    contenido_json JSON NOT NULL COMMENT 'Contenido flexible y datos estructurados del registro',
    estado VARCHAR(20) NOT NULL DEFAULT 'activo',
    creado_por INT NOT NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_registros_usuarios FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    INDEX idx_registros_categoria (categoria),
    INDEX idx_registros_estado (estado),
    INDEX idx_registros_creado_por (creado_por)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 5. TABLA: facturas (Fase 2 - Facturacion Electronica DIAN)
-- Registro de comprobantes electronicos, enlaces XML/PDF y estados DIAN
-- =============================================================================
CREATE TABLE facturas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    numero_factura VARCHAR(50) NOT NULL UNIQUE COMMENT 'Numero consecutivo de factura electronica',
    cliente_id INT NOT NULL COMMENT 'Usuario cliente receptor de la factura',
    monto_total DECIMAL(12, 2) NOT NULL,
    impuesto DECIMAL(12, 2) NOT NULL,
    url_xml VARCHAR(500) NULL COMMENT 'Ruta del archivo XML generado y firmado',
    url_pdf VARCHAR(500) NULL COMMENT 'Ruta de la representacion grafica PDF',
    estado_dian ENUM('pendiente', 'aprobado', 'rechazado', 'contingencia') NOT NULL DEFAULT 'pendiente',
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_facturas_clientes FOREIGN KEY (cliente_id) REFERENCES usuarios(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    INDEX idx_facturas_numero (numero_factura),
    INDEX idx_facturas_cliente (cliente_id),
    INDEX idx_facturas_estado_dian (estado_dian),
    INDEX idx_facturas_creado_en (creado_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- DATOS INICIALES (SEED DATA)
-- =============================================================================

-- Insercion de los 4 Roles Base del Sistema (RBAC)
INSERT INTO roles (id, nombre, descripcion, permisos_json) VALUES
(1, 'Administrador', 'Acceso total a configuracion, gestion de usuarios, roles, auditoria y mantenimiento.', 
 JSON_OBJECT(
   'gestion_usuarios', true, 
   'registros_organizacionales', JSON_ARRAY('crear', 'leer', 'actualizar', 'eliminar'), 
   'registros_auditoria', true, 
   'reportes', true, 
   'facturacion', JSON_ARRAY('configurar', 'emitir', 'leer')
 )),
(2, 'Usuario Operativo', 'Registro, actualizacion y consulta de datos organizacionales segun sus modulos.', 
 JSON_OBJECT(
   'gestion_usuarios', false, 
   'registros_organizacionales', JSON_ARRAY('crear', 'leer', 'actualizar', 'eliminar'), 
   'registros_auditoria', false, 
   'reportes', true, 
   'facturacion', JSON_ARRAY('emitir', 'leer')
 )),
(3, 'Usuario Consultor', 'Perfil de solo lectura para auditoria interna y directivos.', 
 JSON_OBJECT(
   'gestion_usuarios', false, 
   'registros_organizacionales', JSON_ARRAY('leer'), 
   'registros_auditoria', false, 
   'reportes', true, 
   'facturacion', JSON_ARRAY('leer')
 )),
(4, 'Cliente', 'Cliente final con consulta restringida a sus propios servicios y comprobantes.', 
 JSON_OBJECT(
   'gestion_usuarios', false, 
   'registros_organizacionales', JSON_ARRAY(), 
   'registros_auditoria', false, 
   'reportes', false, 
   'facturacion', JSON_ARRAY('leer_propio')
 ));

-- Usuario Administrador Inicial de Prueba
INSERT INTO usuarios (id, nombre, correo_electronico, clave_hash, rol_id, estado, intentos_fallidos) VALUES
(1, 'Administrador del Sistema', 'admin@inter-sonic.com', '$2b$10$e8/1I1M1dJqgqZpT3OQWd.8A4zO8vR3j0xL2s5b7n9k1m3p5q7r9s', 1, 'activo', 0);
