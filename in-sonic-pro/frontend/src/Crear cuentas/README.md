# Módulo de Creación de Cuentas (RF-01 / RNF-16)

Este módulo implementa la lógica oficial para la creación y registro de cuentas en **IN-SONIC** bajo la arquitectura de base de datos de **Supabase (PostgreSQL 15+)**.

---

## 1. Especificación de Requerimientos

### 📌 RF-01: Crear cuentas de usuario y administrador
* **Campos Comunes:**
  * `nombres` (VARCHAR 100)
  * `apellidos` (VARCHAR 100)
  * `correo` (VARCHAR 150 - Único)
  * `tipo_documento_id` (SMALLINT - CC, CE, NIT, TI, Pasaporte)
  * `numero_documento` (VARCHAR 50 - Único en combinación con tipo)
  * `password` (Hash BCrypt costo >= 10 administrado por Supabase Auth)
  * `rol` (`administrador` o `usuario`)
* **Campos Exclusivos de Usuarios (Clientes ISP):**
  * `direccion` (VARCHAR 255 - Dirección de acometida de fibra óptica)
  * `telefono` (VARCHAR 50 - Contacto titular)
  * `estrato` (SMALLINT - 1 a 6)
* **Campos Exclusivos de Administradores:**
  * `cargo` (VARCHAR 100 - Ej: Coordinador TI, Facturación)
* **Regla de Validación e Integridad:**
  Si el correo electrónico o el tipo y número de documento ya están registrados, el sistema **rechaza de inmediato** la creación de la cuenta e informa al administrador con código `409 Conflict`.

### 📌 RNF-16: Cumplir la autorización de datos personales (Habeas Data)
* Al crear la cuenta de un usuario, se exige y registra su autorización expresa para el tratamiento de datos personales conforme a la **Ley 1581 de 2012** (Colombia), guardando registro en la tabla `public.autorizacion_datos` con la fecha y hora exacta.

---

## 2. Destino en Base de Datos

* **Administradores:** Tabla `public.administradores` vinculada a `auth.users(id)`.
* **Usuarios (Clientes):** Tabla `public.usuarios` vinculada a `auth.users(id)`.
* **Consentimiento:** Tabla `public.autorizacion_datos` vinculada a `public.usuarios(id)`.
