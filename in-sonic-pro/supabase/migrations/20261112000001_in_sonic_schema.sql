-- =============================================================================
-- IN-SONIC: SISTEMA DE FACTURACIÓN Y ADMINISTRACIÓN DE CLIENTES (ISP INTER-SONIC)
-- Plataforma: PostgreSQL 15+ para Supabase
-- Estructura: Separación explícita de tablas 'administradores' y 'usuarios'
-- Principios: Cero Mocks / Integridad Transaccional / RLS de Alto Nivel
-- =============================================================================

-- Extensiones necesarias para UUIDs y funciones criptográficas
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- 0. LIMPIEZA PREVENTIVA DE ESTRUCTURAS PREVIAS
-- =============================================================================
DROP VIEW IF EXISTS public.v_pagos_reporte CASCADE;
DROP VIEW IF EXISTS public.v_facturas_reporte CASCADE;
DROP TABLE IF EXISTS public.registros_auditoria CASCADE;
DROP TABLE IF EXISTS public.pago CASCADE;
DROP TABLE IF EXISTS public.factura_detalle CASCADE;
DROP TABLE IF EXISTS public.factura CASCADE;
DROP TABLE IF EXISTS public.item_catalogo CASCADE;
DROP TABLE IF EXISTS public.autorizacion_datos CASCADE;
DROP TABLE IF EXISTS public.usuarios CASCADE;
DROP TABLE IF EXISTS public.administradores CASCADE;
DROP TABLE IF EXISTS public.configuracion_facturacion CASCADE;
DROP TABLE IF EXISTS public.empresa CASCADE;
DROP TABLE IF EXISTS public.medio_pago CASCADE;
DROP TABLE IF EXISTS public.tipo_documento CASCADE;
DROP TYPE IF EXISTS public.estado_factura CASCADE;

-- Tipo Enumerado para el ciclo de vida de la Factura
CREATE TYPE public.estado_factura AS ENUM ('pendiente_por_pagar', 'pagada', 'anulada');

-- =============================================================================
-- 1. TABLA: tipo_documento (Catálogo fiscal colombiano)
-- =============================================================================
-- Define los tipos de documentos válidos en Colombia (CC, CE, NIT, TI, Pasaporte)
CREATE TABLE public.tipo_documento (
    id SMALLSERIAL PRIMARY KEY,
    codigo VARCHAR(10) NOT NULL UNIQUE,       -- Ej: 'CC', 'NIT'
    nombre VARCHAR(60) NOT NULL                -- Ej: 'Cédula de Ciudadanía'
);

-- =============================================================================
-- 2. TABLA: medio_pago (Catálogo de formas de pago aceptadas)
-- =============================================================================
-- Métodos de pago disponibles: Transferencia, Nequi, Bancolombia, Efecty, PSE, Efectivo
CREATE TABLE public.medio_pago (
    id SMALLSERIAL PRIMARY KEY,
    nombre VARCHAR(40) NOT NULL UNIQUE,
    activo BOOLEAN NOT NULL DEFAULT TRUE
);

-- =============================================================================
-- 3. TABLA: empresa (Información institucional del ISP INTER-SONIC)
-- =============================================================================
-- Contiene los datos visibles al público y en las facturas. Restringida a una sola fila (id = 1).
CREATE TABLE public.empresa (
    id SMALLINT PRIMARY KEY DEFAULT 1,
    nombre VARCHAR(120) NOT NULL,
    descripcion TEXT NULL,
    direccion VARCHAR(200) NULL,
    telefono VARCHAR(30) NULL,
    correo VARCHAR(120) NULL,
    horario_atencion VARCHAR(200) NULL,
    politica_datos TEXT NULL,
    version_politica VARCHAR(20) NOT NULL DEFAULT '1.0',
    actualizada_en TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT ck_empresa_unica CHECK (id = 1)
);

-- =============================================================================
-- 4. TABLA: configuracion_facturacion (Parámetros fiscales de facturación)
-- =============================================================================
-- Control del prefijo, NIT, IVA y consecutivo numérico protegido
CREATE TABLE public.configuracion_facturacion (
    id SMALLINT PRIMARY KEY DEFAULT 1,
    empresa_id SMALLINT NOT NULL DEFAULT 1 REFERENCES public.empresa(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    razon_social VARCHAR(150) NOT NULL,
    nit VARCHAR(20) NOT NULL,
    responsable_iva BOOLEAN NOT NULL DEFAULT TRUE,
    prefijo VARCHAR(10) NOT NULL,              -- Ej: 'INS'
    consecutivo_inicial INTEGER NOT NULL DEFAULT 1,
    consecutivo_actual INTEGER NOT NULL DEFAULT 1,
    dias_vencimiento SMALLINT NOT NULL DEFAULT 15,
    actualizada_en TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT ck_config_unica CHECK (id = 1),
    CONSTRAINT ck_config_consecutivo CHECK (consecutivo_actual >= consecutivo_inicial)
);

-- =============================================================================
-- 5. TABLA: administradores (Personal y directivos de INTER-SONIC)
-- =============================================================================
-- Empleados con acceso al panel de administración, gestión de clientes y facturación.
-- Vinculada al sistema de identidad auth.users de Supabase mediante su UUID.
CREATE TABLE public.administradores (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    tipo_documento_id SMALLINT NOT NULL REFERENCES public.tipo_documento(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    numero_documento VARCHAR(50) NOT NULL UNIQUE,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    correo VARCHAR(150) NOT NULL UNIQUE,
    cargo VARCHAR(100) NOT NULL DEFAULT 'Administrador del Sistema',
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX idx_admin_correo ON public.administradores (correo);
CREATE INDEX idx_admin_activo ON public.administradores (activo);

-- =============================================================================
-- 6. TABLA: usuarios (Clientes finales suscriptores del servicio de Internet)
-- =============================================================================
-- Clientes titulares que contratan planes de fibra/inalámbrico, reciben facturas y pagan.
-- Posee datos específicos de prestación del servicio: dirección de instalación, teléfono y estrato.
CREATE TABLE public.usuarios (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    tipo_documento_id SMALLINT NOT NULL REFERENCES public.tipo_documento(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    numero_documento VARCHAR(50) NOT NULL,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    correo VARCHAR(150) NOT NULL UNIQUE,
    telefono VARCHAR(50) NOT NULL,             -- Teléfono de contacto
    direccion VARCHAR(255) NOT NULL,           -- Dirección de instalación del servicio
    estrato SMALLINT NOT NULL DEFAULT 3,
    rango VARCHAR(20) NOT NULL DEFAULT 'visitante', -- 'visitante', 'cliente', 'administrador'
    activo BOOLEAN NOT NULL DEFAULT TRUE,      -- Cuenta activa para emitir facturación
    intentos_fallidos SMALLINT NOT NULL DEFAULT 0, -- Bloqueo preventivo tras intentos fallidos
    bloqueada_hasta TIMESTAMPTZ NULL,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_usuario_documento UNIQUE (tipo_documento_id, numero_documento)
);

CREATE INDEX idx_usuario_correo ON public.usuarios (correo);
CREATE INDEX idx_usuario_doc ON public.usuarios (numero_documento);
CREATE INDEX idx_usuario_activo ON public.usuarios (activo);

-- =============================================================================
-- 7. TABLA: autorizacion_datos (Habeas Data - Ley 1581 de 2012 Colombia)
-- =============================================================================
-- Registro de consentimiento expreso para el tratamiento de datos personales de los clientes.
CREATE TABLE public.autorizacion_datos (
    id BIGSERIAL PRIMARY KEY,
    usuario_id UUID NOT NULL REFERENCES public.usuarios(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    version_politica VARCHAR(20) NOT NULL,
    fecha_autorizacion TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_autorizacion_usuario UNIQUE (usuario_id, version_politica)
);

-- =============================================================================
-- 8. TABLA: item_catalogo (Catálogo de Planes de Internet y Servicios)
-- =============================================================================
-- Planes de 400M, 500M, 600M, 700M, 900M, instalaciones y equipos complementarios.
CREATE TABLE public.item_catalogo (
    id SERIAL PRIMARY KEY,
    codigo VARCHAR(30) NOT NULL UNIQUE,        -- Ej: 'PLAN-400M'
    nombre VARCHAR(120) NOT NULL,              -- Ej: 'Internet Fibra 400 Megas'
    descripcion TEXT NULL,                     -- Características del plan
    velocidad_mbps INTEGER NULL,               -- Velocidad numérica en Megas
    precio_unitario NUMERIC(14,2) NOT NULL CHECK (precio_unitario >= 0),
    porcentaje_iva NUMERIC(5,2) NOT NULL DEFAULT 19.00 CHECK (porcentaje_iva BETWEEN 0 AND 100),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- =============================================================================
-- 9. TABLA: factura (Cabecera de Factura Inmutable)
-- =============================================================================
-- Facturas electrónicas emitidas a clientes. No pueden eliminarse ni editarse (RF-15).
CREATE TABLE public.factura (
    id BIGSERIAL PRIMARY KEY,
    prefijo VARCHAR(10) NOT NULL,
    numero INTEGER NOT NULL,
    numero_completo VARCHAR(25) NOT NULL UNIQUE, -- Consecutivo formateado (Ej: 'INS-000101')
    usuario_id UUID NOT NULL REFERENCES public.usuarios(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    generada_por UUID NOT NULL REFERENCES public.administradores(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    fecha_emision TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    fecha_vencimiento DATE NOT NULL,
    estado public.estado_factura NOT NULL DEFAULT 'pendiente_por_pagar',
    subtotal NUMERIC(14,2) NOT NULL CHECK (subtotal >= 0),
    descuento_porcentaje NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (descuento_porcentaje BETWEEN 0 AND 100),
    descuento_valor NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (descuento_valor >= 0),
    iva_total NUMERIC(14,2) NOT NULL CHECK (iva_total >= 0),
    total NUMERIC(14,2) NOT NULL CHECK (total >= 0),
    fecha_pago TIMESTAMPTZ NULL,
    motivo_anulacion VARCHAR(255) NULL,
    fecha_anulacion TIMESTAMPTZ NULL,
    anulada_por UUID NULL REFERENCES public.administradores(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
    snapshot_emisor JSONB NOT NULL,            -- Copia congelada de datos de la empresa al emitir
    snapshot_cliente JSONB NOT NULL,           -- Copia congelada de datos del cliente al emitir
    CONSTRAINT uq_factura_prefijo_numero UNIQUE (prefijo, numero),
    CONSTRAINT ck_factura_anulacion CHECK (
        (estado = 'anulada' AND motivo_anulacion IS NOT NULL AND fecha_anulacion IS NOT NULL AND anulada_por IS NOT NULL)
        OR
        (estado <> 'anulada' AND motivo_anulacion IS NULL AND fecha_anulacion IS NULL AND anulada_por IS NULL)
    ),
    CONSTRAINT ck_factura_pago CHECK (
        (estado = 'pagada' AND fecha_pago IS NOT NULL)
        OR
        (estado <> 'pagada' AND fecha_pago IS NULL)
    )
);

CREATE INDEX idx_factura_usuario ON public.factura (usuario_id, fecha_emision);
CREATE INDEX idx_factura_estado_fecha ON public.factura (estado, fecha_emision);

-- =============================================================================
-- 10. TABLA: factura_detalle (Líneas e ítems incluidos en la factura)
-- =============================================================================
CREATE TABLE public.factura_detalle (
    id BIGSERIAL PRIMARY KEY,
    factura_id BIGINT NOT NULL REFERENCES public.factura(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    item_id INTEGER NOT NULL REFERENCES public.item_catalogo(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    descripcion VARCHAR(255) NOT NULL,
    cantidad NUMERIC(10,2) NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(14,2) NOT NULL CHECK (precio_unitario >= 0),
    porcentaje_iva NUMERIC(5,2) NOT NULL CHECK (porcentaje_iva BETWEEN 0 AND 100),
    subtotal_linea NUMERIC(14,2) NOT NULL CHECK (subtotal_linea >= 0),
    iva_linea NUMERIC(14,2) NOT NULL CHECK (iva_linea >= 0),
    total_linea NUMERIC(14,2) NOT NULL CHECK (total_linea >= 0)
);

CREATE INDEX idx_factura_detalle_factura ON public.factura_detalle (factura_id);

-- =============================================================================
-- 11. TABLA: pago (Registro y conciliación de recaudos)
-- =============================================================================
-- Un único pago por el total exacto de la factura (1:1).
CREATE TABLE public.pago (
    id BIGSERIAL PRIMARY KEY,
    factura_id BIGINT NOT NULL UNIQUE REFERENCES public.factura(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    medio_pago_id SMALLINT NOT NULL REFERENCES public.medio_pago(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    fecha_pago TIMESTAMPTZ NOT NULL,
    valor NUMERIC(14,2) NOT NULL CHECK (valor > 0),
    referencia VARCHAR(60) NULL,               -- Código de transacción o recibo
    registrado_por UUID NOT NULL REFERENCES public.administradores(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    registrado_en TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX idx_pago_fecha ON public.pago (fecha_pago);

-- =============================================================================
-- 13. TABLA: solicitudes_admision (Trámite de Visitantes, Contacto y Admisiones)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.solicitudes_admision (
    id BIGSERIAL PRIMARY KEY,
    usuario_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
    tipo_solicitud VARCHAR(50) NOT NULL DEFAULT 'admision_cliente',
    asunto VARCHAR(150) NOT NULL,
    mensaje TEXT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'pendiente', -- 'pendiente', 'aprobada', 'atendida'
    respuesta_admin TEXT NULL,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX idx_solicitudes_usuario ON public.solicitudes_admision (usuario_id);
CREATE INDEX idx_solicitudes_estado ON public.solicitudes_admision (estado);

-- =============================================================================
-- 14. TABLA: incidencias (Reporte de Novedades y Soporte con Evidencias)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.incidencias (
    id BIGSERIAL PRIMARY KEY,
    usuario_id UUID NULL REFERENCES public.usuarios(id) ON DELETE SET NULL,
    tipo VARCHAR(50) NOT NULL,
    motivo VARCHAR(150) NOT NULL,
    detalle TEXT NOT NULL,
    hora_inicio TIMESTAMPTZ NULL,
    hora_fin TIMESTAMPTZ NULL,
    evidencia_url TEXT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'abierta',
    creado_en TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE TABLE public.registros_auditoria (
    id BIGSERIAL PRIMARY KEY,
    administrador_id UUID NULL REFERENCES public.administradores(id) ON UPDATE CASCADE ON DELETE SET NULL,
    accion VARCHAR(50) NOT NULL,               -- Ej: 'CREAR_USUARIO', 'ANULAR_FACTURA'
    entidad VARCHAR(50) NOT NULL,              -- Ej: 'factura', 'usuarios'
    entidad_id BIGINT NULL,
    detalles_json JSONB NULL,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX idx_auditoria_admin ON public.registros_auditoria (administrador_id);
CREATE INDEX idx_auditoria_accion ON public.registros_auditoria (accion);

-- =============================================================================
-- 13. TRIGGERS DE SEGURIDAD, INMUTABILIDAD Y AUTOMATIZACIÓN
-- =============================================================================

-- Inmutabilidad estricta de la factura: Prohibido borrar o modificar facturas ya generadas (RF-15)
CREATE OR REPLACE FUNCTION public.fn_proteger_factura()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'RF-15: Una factura generada no se puede eliminar; anúlela y emita una nueva.';
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF OLD.estado <> 'pendiente_por_pagar' THEN
            RAISE EXCEPTION 'RF-15: Una factura pagada o anulada no se puede modificar.';
        END IF;

        IF NEW.prefijo <> OLD.prefijo OR NEW.numero <> OLD.numero 
           OR NEW.numero_completo <> OLD.numero_completo
           OR NEW.usuario_id <> OLD.usuario_id 
           OR NEW.generada_por <> OLD.generada_por
           OR NEW.fecha_emision <> OLD.fecha_emision 
           OR NEW.fecha_vencimiento <> OLD.fecha_vencimiento
           OR NEW.subtotal <> OLD.subtotal 
           OR NEW.descuento_valor <> OLD.descuento_valor 
           OR NEW.iva_total <> OLD.iva_total
           OR NEW.total <> OLD.total THEN
            RAISE EXCEPTION 'RF-15: Los datos contables de una factura generada son inmutables.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_proteger_factura
BEFORE UPDATE OR DELETE ON public.factura
FOR EACH ROW EXECUTE FUNCTION public.fn_proteger_factura();

-- Validación y Aplicación de Pago: Factura pasa automáticamente a 'pagada' (RF-16, RF-13)
CREATE OR REPLACE FUNCTION public.fn_validar_y_aplicar_pago()
RETURNS TRIGGER AS $$
DECLARE
    v_factura public.factura%ROWTYPE;
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Los pagos registrados no se pueden eliminar por conservación contable.';
    END IF;
    IF TG_OP = 'UPDATE' THEN
        RAISE EXCEPTION 'Los pagos registrados son inmutables.';
    END IF;

    IF TG_OP = 'INSERT' THEN
        SELECT * INTO v_factura FROM public.factura WHERE id = NEW.factura_id;
        IF v_factura.id IS NULL THEN
            RAISE EXCEPTION 'La factura indicada para el pago no existe.';
        END IF;
        IF v_factura.estado <> 'pendiente_por_pagar' THEN
            RAISE EXCEPTION 'RF-16: Solo se pueden pagar facturas pendientes por pagar.';
        END IF;
        IF NEW.valor <> v_factura.total THEN
            RAISE EXCEPTION 'RF-16: El valor del pago ($%) no coincide con el total de la factura ($%).', NEW.valor, v_factura.total;
        END IF;

        -- Marcar factura como pagada automáticamente
        UPDATE public.factura
        SET estado = 'pagada', fecha_pago = NEW.fecha_pago
        WHERE id = NEW.factura_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validar_y_aplicar_pago
BEFORE INSERT OR UPDATE OR DELETE ON public.pago
FOR EACH ROW EXECUTE FUNCTION public.fn_validar_y_aplicar_pago();

-- =============================================================================
-- 14. PROCEDIMIENTOS ALMACENADOS (PL/pgSQL)
-- =============================================================================

-- Generación atómica del siguiente consecutivo (RF-11) seguro ante concurrencia
CREATE OR REPLACE FUNCTION public.sp_siguiente_consecutivo(
    OUT p_prefijo VARCHAR(10),
    OUT p_numero INTEGER,
    OUT p_numero_completo VARCHAR(25)
) AS $$
BEGIN
    SELECT prefijo, consecutivo_actual
    INTO p_prefijo, p_numero
    FROM public.configuracion_facturacion
    WHERE id = 1
    FOR UPDATE; -- Bloqueo estricto de fila a nivel de transacción

    p_numero_completo := p_prefijo || '-' || LPAD(p_numero::text, 6, '0');

    UPDATE public.configuracion_facturacion
    SET consecutivo_actual = consecutivo_actual + 1,
        actualizada_en = timezone('utc'::text, now())
    WHERE id = 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Anulación controlada de facturas con motivo y auditoría (RF-14)
CREATE OR REPLACE FUNCTION public.sp_anular_factura(
    p_factura_id BIGINT,
    p_admin_id UUID,
    p_motivo VARCHAR(255)
) RETURNS VOID AS $$
DECLARE
    v_estado public.estado_factura;
BEGIN
    IF p_motivo IS NULL OR length(trim(p_motivo)) = 0 THEN
        RAISE EXCEPTION 'RF-14: Debe indicar el motivo de la anulación.';
    END IF;

    SELECT estado INTO v_estado
    FROM public.factura
    WHERE id = p_factura_id
    FOR UPDATE;

    IF v_estado IS NULL THEN
        RAISE EXCEPTION 'La factura no existe.';
    END IF;

    IF v_estado <> 'pendiente_por_pagar' THEN
        RAISE EXCEPTION 'RF-14: Solo se pueden anular facturas pendientes por pagar.';
    END IF;

    UPDATE public.factura
    SET estado = 'anulada',
        motivo_anulacion = p_motivo,
        fecha_anulacion = timezone('utc'::text, now()),
        anulada_por = p_admin_id
    WHERE id = p_factura_id;

    -- Auditoría
    INSERT INTO public.registros_auditoria (administrador_id, accion, entidad, entidad_id, detalles_json)
    VALUES (p_admin_id, 'ANULAR_FACTURA', 'factura', p_factura_id, json_build_object('motivo', p_motivo));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- 15. VISTAS DE REPORTES (RF-08, RF-17)
-- =============================================================================
CREATE OR REPLACE VIEW public.v_facturas_reporte AS
SELECT 
    f.id,
    f.prefijo,
    f.numero,
    f.numero_completo,
    f.usuario_id,
    u.nombres || ' ' || u.apellidos AS cliente_nombre,
    u.numero_documento AS cliente_documento,
    f.fecha_emision,
    f.fecha_vencimiento,
    CASE 
        WHEN f.estado = 'pendiente_por_pagar' AND f.fecha_vencimiento < CURRENT_DATE THEN 'vencida'
        ELSE f.estado::text
    END AS estado_reporte,
    f.subtotal,
    f.descuento_valor,
    f.iva_total,
    f.total,
    f.fecha_pago,
    f.motivo_anulacion
FROM public.factura f
JOIN public.usuarios u ON u.id = f.usuario_id;

CREATE OR REPLACE VIEW public.v_pagos_reporte AS
SELECT 
    p.id,
    p.fecha_pago,
    p.valor,
    p.referencia,
    mp.nombre AS medio_pago,
    f.numero_completo,
    u.nombres || ' ' || u.apellidos AS cliente_nombre,
    u.numero_documento AS cliente_documento,
    p.registrado_por
FROM public.pago p
JOIN public.factura f ON f.id = p.factura_id
JOIN public.usuarios u ON u.id = f.usuario_id
JOIN public.medio_pago mp ON mp.id = p.medio_pago_id;

-- =============================================================================
-- 16. SEGURIDAD A NIVEL DE FILA (ROW LEVEL SECURITY - RLS)
-- =============================================================================

-- Función para verificar si el usuario conectado es Administrador
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 
        FROM public.administradores a
        WHERE a.id = auth.uid() AND a.activo = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Habilitar RLS en todas las tablas
ALTER TABLE public.tipo_documento ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medio_pago ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.empresa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.configuracion_facturacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.administradores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.autorizacion_datos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_catalogo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.factura ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.factura_detalle ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pago ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registros_auditoria ENABLE ROW LEVEL SECURITY;

-- Políticas de Consulta Pública (Catálogos y Datos Básicos)
CREATE POLICY "Lectura pública de tipos de documento" ON public.tipo_documento FOR SELECT USING (true);
CREATE POLICY "Lectura pública de medios de pago" ON public.medio_pago FOR SELECT USING (true);
CREATE POLICY "Lectura pública de empresa" ON public.empresa FOR SELECT USING (true);
CREATE POLICY "Lectura pública de catálogo activo" ON public.item_catalogo FOR SELECT USING (activo = true OR public.is_admin());

-- Políticas de Administradores
CREATE POLICY "Admin gestiona administradores" ON public.administradores FOR ALL USING (public.is_admin());
CREATE POLICY "Admin gestiona usuarios" ON public.usuarios FOR ALL USING (public.is_admin());
CREATE POLICY "Admin gestiona empresa" ON public.empresa FOR ALL USING (public.is_admin());
CREATE POLICY "Admin gestiona facturacion config" ON public.configuracion_facturacion FOR ALL USING (public.is_admin());
CREATE POLICY "Admin gestiona catálogo" ON public.item_catalogo FOR ALL USING (public.is_admin());
CREATE POLICY "Admin gestiona facturas" ON public.factura FOR ALL USING (public.is_admin());
CREATE POLICY "Admin gestiona factura detalle" ON public.factura_detalle FOR ALL USING (public.is_admin());
CREATE POLICY "Admin gestiona pagos" ON public.pago FOR ALL USING (public.is_admin());
CREATE POLICY "Admin consulta auditoria" ON public.registros_auditoria FOR SELECT USING (public.is_admin());

-- Políticas para Clientes (Usuarios)
CREATE POLICY "Usuario consulta su propio perfil" ON public.usuarios FOR SELECT USING (id = auth.uid());
CREATE POLICY "Usuario consulta sus propias facturas" ON public.factura FOR SELECT USING (usuario_id = auth.uid());
CREATE POLICY "Usuario consulta detalles de sus facturas" ON public.factura_detalle FOR SELECT USING (
    factura_id IN (SELECT id FROM public.factura WHERE usuario_id = auth.uid())
);
CREATE POLICY "Usuario consulta sus propios pagos" ON public.pago FOR SELECT USING (
    factura_id IN (SELECT id FROM public.factura WHERE usuario_id = auth.uid())
);
