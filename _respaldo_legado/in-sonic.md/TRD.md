# Technical Requirements Document (TRD) - IN-Sonic

## 1. Arquitectura de Software y Stack Tecnológico

### 1.1 Patrón Arquitectónico
- **Tipo:** Monolito Modular desacoplado lógicamente.
- **Estructura:** Frontend SPA y Backend REST API organizados en una estructura de repositorio limpia con clara separación de responsabilidades.

### 1.2 Stack Tecnológico
- **Frontend:** SPA (Single Page Application) construida con React / Vite + Tailwind CSS para componentes de UI responsivos.
- **Backend:** Node.js con Express o NestJS para arquitectura REST escalable.
- **Base de Datos:** MySQL / MariaDB como motor relacional primario.
- **Caché y Colas:** Redis con BullMQ para la gestión asíncrona de colas de reintentos en facturación electrónica.

---

## 2. Modelo de Datos y Persistencia

### 2.1 Motor y Seguridad de Persistencia
- **Motor:** MySQL 8.0 / MariaDB.
- **Estrategia de Seguridad:** Control de acceso granular por software (RBAC Middleware) complementado con políticas de integridad referencial rígidas a nivel de schema relacional.
- **Migraciones:** Manejo estricto de migraciones de estructura mediante ORM (Prisma / TypeORM).

### 2.2 Diagrama Entidad-Relación (Estructura Base)
- `users`: (id, name, email, password_hash, role_id, status, failed_attempts, created_at, updated_at)
- `roles`: (id, name, description, permissions_json)
- `audit_logs`: (id, user_id, action, entity, entity_id, details_json, created_at)
- `organizational_records`: (id, category, title, content_json, status, created_by, created_at, updated_at)
- `invoices` (Fase 2): (id, invoice_number, client_id, total, tax, xml_url, pdf_url, dian_status, created_at)

---

## 3. Integración de APIs y Arquitectura de Seguridad

### 3.1 Integraciones de Terceros
- **Proveedor Tecnológico (PT) / Servicio DIAN:** Conexión vía API REST/SOAP para emisión y validación de facturas electrónicas.
- **Correo Transaccional:** Resend / SendGrid API para envío de notificaciones y facturas PDF/XML.

### 3.2 Patrón de Seguridad y Manejo de Secretos
- **BFF (Backend-for-Frontend) Pattern:** Ningún token de API, certificado digital (.p12) o credencial se expone al cliente web.
- **Variables de Entorno:** Gestión con archivos `.env` protegidos en el servidor host.
- **Autenticación:** JSON Web Tokens (JWT) firmados con algoritmo HS256/RS256, expiración de 30 minutos.

---

## 4. Estrategia de Pruebas y Validación (Testing & Harness)

### 4.1 Cobertura de Pruebas
- **Pruebas Unitarias e Integración:** Jest / Vitest con cobertura $> 70\%$ en controladores, middlewares de auth y servicios core.
- **Pruebas End-to-End (E2E):** Playwright / Cypress para validación de flujos críticos (Login, Bloqueo de sesión, CRUD con auditoría).

### 4.2 Validación de Datos y Esquemas
- **Backend/Frontend:** Esquemas Zod / Joi para la validación estricta de DTOs en cada request.
- **Esquemas XML (DIAN):** Validación previa del archivo XML generado utilizando esquemas oficiales XSD de la DIAN antes del envío.

---

## 5. Entorno de Despliegue y Operaciones (DevOps)

### 5.1 Infraestructura de Alojamiento
- **Frontend:** Vercel / Netlify.
- **Backend & Base de Datos:** Railway / Render con instancia administrada de MySQL y Redis.

### 5.2 Observabilidad y Resiliencia
- **Logs:** Logs estructurados (Winston / Pino) con almacenamiento rotativo.
- **Manejo de Contingencia (DIAN):** Sistema de cola de reintentos asíncronos administrado por BullMQ / Redis para reprocesar envíos fallidos ante caídas del servidor tributario.