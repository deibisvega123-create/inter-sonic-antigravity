# Plan de Desarrollo Iterativo Adaptado - IN-SONIC

**Arquitectura:** Supabase (Backend/PostgreSQL/Auth) + SPA Frontend  
**Guía:** `plantilla_de_fases_general.md` / `skill_arquitecto_de_software_pro.md`  

---

## 🛠️ FASE 0: Diagnóstico, Saneamiento de Inconsistencias y Definición de Stack
- Auditoría profunda de requerimientos, eliminación de código legado y especificaciones de juegos.
- Confirmación explícita del stack tecnológico y framework CSS con el usuario.
- Organización de la carpeta de trabajo `in-sonic-pro/`.

---

## 🛠️ FASE 1: Infraestructura Supabase, Esquema SQL y Autenticación Base
*Objetivo: Tener la base de datos PostgreSQL en Supabase operativa, esquema de 12 tablas con triggers/funciones PL/pgSQL desplegado, y autenticación real con roles.*
- Variables de entorno (`.env.example`).
- Script DDL PostgreSQL (`migrations/20261112000001_in_sonic_schema.sql`) con triggers de integridad, RLS y funciones de consecutivos.
- Script de datos semilla (`seed.sql`) con roles, tipos de documentos, medios de pago y empresa.
- Conexión cliente Supabase (`supabaseClient.ts` / `.js`).
- Vistas base de Login y Gestión de Sesión segura (sin mocks).
- **Criterio de Aceptación:** Tablas creadas en Supabase, usuario administrador autenticado con token real y validación de RLS.

---

## 🗄️ FASE 2: Entidades Core y CRUD Principal (Catálogos y Cuentas)
*Objetivo: Administrar las entidades fundamentales del ISP.*
- **Backend / Supabase:** Políticas RLS y consultas para `empresa`, `configuracion_facturacion`, `tipo_documento` y `medio_pago`.
- **Gestión de Cuentas (RF-01, RF-05, RF-06):** Creación de cuentas de clientes y administradores con validación de unicidad de documento y correo.
- **Catálogo de Servicios (RF-10):** CRUD de ítems facturables (planes de internet, instalación, routers).
- **Auditoría:** Registro de eventos en `registros_auditoria`.
- **Criterio de Aceptación:** Pruebas funcionales de creación y consulta de clientes y catálogo ejecutadas con éxito.

---

## 🎨 FASE 3: Facturación, Inmutabilidad y Recaudos
*Objetivo: Implementar el corazón de negocio de INTER-SONIC.*
- **Generación de Facturas (RF-10, RF-11):** Emisión con consecutivo atómico seguro ante concurrencia.
- **Detalle de Factura e Impuestos (RNF-14):** Desglose exacto de subtotal, IVA (19%) y total.
- **Inmutabilidad Estricta (RF-15):** Verificación de triggers que impiden edición/borrado de facturas.
- **Recaudo de Pagos (RF-16, RF-13):** Registro de pagos por el valor exacto y transición automática a "Pagada".
- **Anulación de Facturas (RF-14):** Procedimiento controlado de anulación con motivo y auditoría.
- **Criterio de Aceptación:** Generación de factura con número consecutivo real, prueba de bloqueo de modificación y registro de pago exitoso.

---

## ⚙️ FASE 4: Frontend Completo, Estilizado y Vistas de Usuario
*Objetivo: Interfaz visual pulida basada en el framework CSS acordado.*
- Vistas de Administrador: Dashboard, Gestión de Cuentas, Catálogo, Facturador y Control de Recaudos.
- Vistas de Cliente / Portal de Usuario (RF-07, RF-17): Consulta exclusiva de sus propias facturas y estado de cuenta.
- Generación y descarga de PDF de facturas (RF-12).
- Reportes interactivos de facturación y recaudos (RF-08, RF-09) con exportación a PDF y Excel.

---

## 🚀 FASE 5: Refinamiento, Testing y Entrega Final
*Objetivo: Validar los 16 RNF y dejar el software listo para producción.*
- Cobertura de pruebas unitarias $\ge 70\%$ en cálculos monetarios e integridad.
- Manejo de estados de carga (loaders) y notificaciones toast.
- Documentación de despliegue (`README.md` final con guía paso a paso de Supabase y Frontend).

