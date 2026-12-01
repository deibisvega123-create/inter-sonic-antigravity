-- =============================================================================
-- IN-SONIC: DATOS INICIALES (SEED DATA)
-- Planes de Catálogo Oficiales, Tipos de Documento y Medios de Pago
-- =============================================================================

-- 1. Tipos de Documento
INSERT INTO public.tipo_documento (id, codigo, nombre) VALUES 
(1, 'CC', 'Cédula de Ciudadanía'),
(2, 'CE', 'Cédula de Extranjería'),
(3, 'NIT', 'Número de Identificación Tributaria'),
(4, 'TI', 'Tarjeta de Identidad'),
(5, 'PAS', 'Pasaporte')
ON CONFLICT (id) DO UPDATE SET codigo = EXCLUDED.codigo, nombre = EXCLUDED.nombre;

-- 2. Medios de Pago
INSERT INTO public.medio_pago (id, nombre, activo) VALUES 
(1, 'Bancolombia', true),
(2, 'Nequi', true),
(3, 'Efecty', true),
(4, 'PSE', true),
(5, 'Transferencia Bancaria', true),
(6, 'Efectivo en Punto de Pago', true)
ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, activo = EXCLUDED.activo;

-- 3. Empresa
INSERT INTO public.empresa (id, nombre, descripcion, direccion, telefono, correo, horario_atencion, politica_datos, version_politica)
VALUES (
    1, 
    'INTER-SONIC', 
    'Inter Sonic te trae red de buena calidad a las puertas de tu hogar',
    'Calle 10 # 5-20, Centro',
    '34677089',
    'contacto@inter-sonic.com',
    'Lunes a Viernes: 8:00 a.m. - 9:00 p.m. / Sábados: 8:00 a.m. - 2:00 p.m.',
    'INTER-SONIC garantiza la confidencialidad de los datos personales según la Ley 1581 de 2012 de Habeas Data.',
    '1.0'
)
ON CONFLICT (id) DO UPDATE SET 
    nombre = EXCLUDED.nombre,
    descripcion = EXCLUDED.descripcion,
    telefono = EXCLUDED.telefono;

-- 4. Configuración de Facturación
INSERT INTO public.configuracion_facturacion (id, empresa_id, razon_social, nit, responsable_iva, prefijo, consecutivo_inicial, consecutivo_actual, dias_vencimiento)
VALUES (
    1,
    1,
    'INTER-SONIC TELECOMUNICACIONES S.A.S.',
    '901.876.543-1',
    true,
    'INS',
    1,
    1,
    15
)
ON CONFLICT (id) DO UPDATE SET 
    razon_social = EXCLUDED.razon_social,
    nit = EXCLUDED.nit,
    prefijo = EXCLUDED.prefijo;

-- 5. Catálogo de Planes Oficiales (De la plantilla de Catálogo de Inter Sonic)
INSERT INTO public.item_catalogo (codigo, nombre, descripcion, velocidad_mbps, precio_unitario, porcentaje_iva, activo) VALUES 
('PLAN-400M', '400 Megas Fibra', 'Internet de 400 Megas ideal para navegación y redes sociales', 400, 60000.00, 19.00, true),
('PLAN-500M', '500 Megas Fibra', 'Internet de 500 Megas ideal para streaming y videollamadas', 500, 70000.00, 19.00, true),
('OFERTA-600M', '600 Megas Oferta Especial', '¡Oferta! Internet de 600 Megas a precio promocional', 600, 75000.00, 19.00, true),
('PLAN-700M', '700 Megas Gamer', 'Internet de 700 Megas ideal para juegos en línea y trabajo remoto', 700, 90000.00, 19.00, true),
('PLAN-900M', '900 Megas Total', 'Internet de 900 Megas para familias con múltiples dispositivos', 900, 110000.00, 19.00, true),
('SERV-MANT', 'Arreglo y Mantenimiento Técnico', 'Revisión de cableado, ONT y soporte técnico presencial', 0, 35000.00, 19.00, true)
ON CONFLICT (codigo) DO UPDATE SET 
    nombre = EXCLUDED.nombre, 
    precio_unitario = EXCLUDED.precio_unitario,
    velocidad_mbps = EXCLUDED.velocidad_mbps;
