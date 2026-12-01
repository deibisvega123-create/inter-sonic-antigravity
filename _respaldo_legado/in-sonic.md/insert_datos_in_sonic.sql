-- =============================================================================
-- IN-Sonic - Script de Insercion de Datos de Prueba (10 Registros por Tabla)
-- Basado en el esquema v3 (Nombres en Espanol sin caracteres especiales)
-- =============================================================================

USE in_sonic_db;

-- Deshabilitar temporalmente la revision de claves foraneas
SET FOREIGN_KEY_CHECKS = 0;

-- Limpiar tablas si se requiere una reejecucion limpia
TRUNCATE TABLE facturas;
TRUNCATE TABLE registros_auditoria;
TRUNCATE TABLE registros_organizacionales;
TRUNCATE TABLE usuarios;

SET FOREIGN_KEY_CHECKS = 1;

-- =============================================================================
-- 1. INSERCION DE 10 USUARIOS
-- =============================================================================
INSERT INTO usuarios (id, nombre, correo_electronico, clave_hash, rol_id, estado, intentos_fallidos) VALUES
(2, 'Maria Fernanda Gomez', 'maria.gomez@inter-sonic.com', '$2b$10$e8/1I1M1dJqgqZpT3OQWd.8A4zO8vR3j0xL2s5b7n9k1m3p5q7r9s', 2, 'activo', 0),
(3, 'Juan David Rodriguez', 'juan.rodriguez@inter-sonic.com', '$2b$10$e8/1I1M1dJqgqZpT3OQWd.8A4zO8vR3j0xL2s5b7n9k1m3p5q7r9s', 2, 'activo', 0),
(4, 'Ana Lucia Martinez', 'ana.martinez@inter-sonic.com', '$2b$10$e8/1I1M1dJqgqZpT3OQWd.8A4zO8vR3j0xL2s5b7n9k1m3p5q7r9s', 3, 'activo', 0),
(5, 'Diego Alejandro Silva', 'diego.silva@inter-sonic.com', '$2b$10$e8/1I1M1dJqgqZpT3OQWd.8A4zO8vR3j0xL2s5b7n9k1m3p5q7r9s', 3, 'activo', 0),
(6, 'Telecomunicaciones del Norte S.A.', 'contacto@telecomnorte.com', '$2b$10$e8/1I1M1dJqgqZpT3OQWd.8A4zO8vR3j0xL2s5b7n9k1m3p5q7r9s', 4, 'activo', 0),
(7, 'Servicios de Red Global Ltda', 'info@redglobal.com', '$2b$10$e8/1I1M1dJqgqZpT3OQWd.8A4zO8vR3j0xL2s5b7n9k1m3p5q7r9s', 4, 'activo', 0),
(8, 'Laura Patricia Torres', 'laura.torres@inter-sonic.com', '$2b$10$e8/1I1M1dJqgqZpT3OQWd.8A4zO8vR3j0xL2s5b7n9k1m3p5q7r9s', 2, 'bloqueado', 4),
(9, 'Operaciones Satelitales E.U.', 'soporte@opsatelital.com', '$2b$10$e8/1I1M1dJqgqZpT3OQWd.8A4zO8vR3j0xL2s5b7n9k1m3p5q7r9s', 4, 'activo', 0),
(10, 'Sistemas y Enlaces del Valle', 'admin@enlacesvalle.com', '$2b$10$e8/1I1M1dJqgqZpT3OQWd.8A4zO8vR3j0xL2s5b7n9k1m3p5q7r9s', 4, 'inactivo', 0);

-- =============================================================================
-- 2. INSERCION DE 10 REGISTROS ORGANIZACIONALES
-- =============================================================================
INSERT INTO registros_organizacionales (id, categoria, titulo, contenido_json, estado, creado_por) VALUES
(1, 'Infraestructura', 'Mantenimiento preventivo de torre principal', JSON_OBJECT('ubicacion', 'Nodo Central Bogota', 'frecuencia', 'trimestral', 'tecnico_a_cargo', 'Juan Rodriguez'), 'activo', 1),
(2, 'Telecomunicaciones', 'Asignacion de ancho de banda a cliente Corporativo A', JSON_OBJECT('capacidad', '100 Mbps', 'tipo_enlace', 'Fibra Optica Dedicated', 'ip_publica', '190.144.10.5'), 'activo', 2),
(3, 'Equipos', 'Inventario de enrutadores Mikrotik serie 3011', JSON_OBJECT('cantidad', 15, 'estado_equipo', 'Nuevos', 'bodega', 'Principal Sede Norte'), 'activo', 2),
(4, 'Servicios', 'Contrato de soporte y mantenimiento de fibra', JSON_OBJECT('cliente', 'Servicios de Red Global Ltda', 'duracion_meses', 12, 'sla', '99.9%'), 'activo', 3),
(5, 'Seguridad', 'Auditoria de seguridad e insfeccion de firewall', JSON_OBJECT('proveedor', 'SecOps Latinoamerica', 'vulnerabilidades_detectadas', 0, 'resultado', 'Aprobado'), 'activo', 1),
(6, 'Infraestructura', 'Instalacion de nodo secundario Medellin', JSON_OBJECT('coordenadas', '6.2442,-75.5812', 'cobertura_km', 25, 'potencia_dbm', 45), 'activo', 2),
(7, 'Mantenimiento', 'Cambio de baterias en sistema UPS principal', JSON_OBJECT('capacidad_kva', 20, 'marca', 'APC', 'fecha_proximo_cambio', '2028-09-01'), 'activo', 3),
(8, 'Clientes', 'Peticion de aumento de canal dedicado', JSON_OBJECT('solicitante', 'Telecomunicaciones del Norte S.A.', 'canal_actual', '50 Mbps', 'canal_solicitado', '200 Mbps'), 'activo', 2),
(9, 'Equipos', 'Retiro de conmutadores fuera de servicio', JSON_OBJECT('unidades', 8, 'motivo', 'Obsolescencia tecnologica', 'destino', 'Reciclaje Electronico'), 'inactivo', 1),
(10, 'Capacitacion', 'Taller de protocolos de red y certificacion', JSON_OBJECT('duracion_horas', 40, 'asistentes', 12, 'estado_curso', 'Finalizado'), 'activo', 1);

-- =============================================================================
-- 3. INSERCION DE 10 REGISTROS DE AUDITORIA
-- =============================================================================
INSERT INTO registros_auditoria (id, usuario_id, accion, entidad, entidad_id, detalles_json) VALUES
(1, 1, 'CREAR', 'usuarios', 2, JSON_OBJECT('correo', 'maria.gomez@inter-sonic.com', 'ip', '192.168.1.10', 'origen', 'Web Portal')),
(2, 2, 'CREAR', 'registros_organizacionales', 1, JSON_OBJECT('titulo', 'Mantenimiento preventivo de torre principal', 'ip', '192.168.1.15')),
(3, 8, 'LOGIN_FALLIDO', 'usuarios', 8, JSON_OBJECT('intento_numero', 1, 'ip', '181.50.20.4', 'motivo', 'Clave incorrecta')),
(4, 8, 'LOGIN_FALLIDO', 'usuarios', 8, JSON_OBJECT('intento_numero', 2, 'ip', '181.50.20.4', 'motivo', 'Clave incorrecta')),
(5, 8, 'LOGIN_FALLIDO', 'usuarios', 8, JSON_OBJECT('intento_numero', 3, 'ip', '181.50.20.4', 'motivo', 'Clave incorrecta')),
(6, 8, 'BLOQUEO_CUENTA', 'usuarios', 8, JSON_OBJECT('intento_numero', 4, 'ip', '181.50.20.4', 'motivo', 'Superado limite de 4 intentos fallidos')),
(7, 1, 'ACTUALIZAR', 'roles', 2, JSON_OBJECT('modificacion', 'Actualizacion de permisos de emision', 'ip', '192.168.1.10')),
(8, 3, 'CREAR', 'registros_organizacionales', 3, JSON_OBJECT('titulo', 'Inventario de enrutadores Mikrotik', 'ip', '192.168.1.18')),
(9, 2, 'ACTUALIZAR', 'registros_organizacionales', 2, JSON_OBJECT('campo_modificado', 'contenido_json', 'ip', '192.168.1.15')),
(10, 1, 'ELIMINAR', 'registros_organizacionales', 9, JSON_OBJECT('motivo', 'Desactivacion de equipo obsoleto', 'ip', '192.168.1.10'));

-- =============================================================================
-- 4. INSERCION DE 10 FACTURAS (FASE 2 - DIAN)
-- =============================================================================
INSERT INTO facturas (id, numero_factura, cliente_id, monto_total, impuesto, url_xml, url_pdf, estado_dian) VALUES
(1, 'SETP-000101', 6, 1500000.00, 285000.00, 'https://storage.inter-sonic.com/xml/SETP-000101.xml', 'https://storage.inter-sonic.com/pdf/SETP-000101.pdf', 'aprobado'),
(2, 'SETP-000102', 7, 2800000.00, 532000.00, 'https://storage.inter-sonic.com/xml/SETP-000102.xml', 'https://storage.inter-sonic.com/pdf/SETP-000102.pdf', 'aprobado'),
(3, 'SETP-000103', 9, 950000.00, 180500.00, 'https://storage.inter-sonic.com/xml/SETP-000103.xml', 'https://storage.inter-sonic.com/pdf/SETP-000103.pdf', 'aprobado'),
(4, 'SETP-000104', 10, 3100000.00, 589000.00, 'https://storage.inter-sonic.com/xml/SETP-000104.xml', 'https://storage.inter-sonic.com/pdf/SETP-000104.pdf', 'pendiente'),
(5, 'SETP-000105', 6, 1500000.00, 285000.00, 'https://storage.inter-sonic.com/xml/SETP-000105.xml', 'https://storage.inter-sonic.com/pdf/SETP-000105.pdf', 'aprobado'),
(6, 'SETP-000106', 7, 1200000.00, 228000.00, 'https://storage.inter-sonic.com/xml/SETP-000106.xml', 'https://storage.inter-sonic.com/pdf/SETP-000106.pdf', 'rechazado'),
(7, 'SETP-000107', 9, 4500000.00, 855000.00, 'https://storage.inter-sonic.com/xml/SETP-000107.xml', 'https://storage.inter-sonic.com/pdf/SETP-000107.pdf', 'contingencia'),
(8, 'SETP-000108', 10, 1850000.00, 351500.00, 'https://storage.inter-sonic.com/xml/SETP-000108.xml', 'https://storage.inter-sonic.com/pdf/SETP-000108.pdf', 'aprobado'),
(9, 'SETP-000109', 6, 1500000.00, 285000.00, 'https://storage.inter-sonic.com/xml/SETP-000109.xml', 'https://storage.inter-sonic.com/pdf/SETP-000109.pdf', 'aprobado'),
(10, 'SETP-000110', 7, 2800000.00, 532000.00, 'https://storage.inter-sonic.com/xml/SETP-000110.xml', 'https://storage.inter-sonic.com/pdf/SETP-000110.pdf', 'pendiente');
