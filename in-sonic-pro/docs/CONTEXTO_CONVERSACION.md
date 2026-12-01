# Contexto del Proyecto y Registro de Sesión: IN-SONIC

**Fecha de Creación:** 12 de Noviembre de 2026  
**Proyecto:** IN-SONIC - Sistema de Facturación y Administración de Usuarios  
**Empresa Cliente:** INTER-SONIC (Proveedor de Servicios de Internet - ISP)  
**Rol Activo:** `arquitecto-software-pro` (Arquitecto de Software Senior y Tech Lead Estricto)  
**Metodología:** Desarrollo Iterativo Estricto por Fases (`plantilla_de_fases_general.md`)  
**Ubicación del Proyecto Organizado:** `c:\IN-Sonic\in-sonic-pro\`

---

## 1. Resumen de la Solicitud Inicial del Usuario
El usuario solicitó:
1. Organizar el proyecto en una carpeta nueva teniendo en cuenta los archivos y la documentación previa contenida en `c:\IN-Sonic`.
2. Iniciar el trabajo guiado por las directrices del archivo `skill_arquitecto_de_software_pro.md`.
3. Establecer el backend en **SUPABASE**.
4. Posteriormente, confirmó la elección del frontend en **React**.

---

## 2. Directrices Fundamentales del Arquitecto (Inquebrantables)
1. **CERO MOCKS (Anti-Simulación):** Prohibido el uso de `localStorage`, `setTimeout` o estructuras en memoria simuladas para persistencia o autenticación. Todo debe conectarse a Supabase real.
2. **CÓDIGO COMPLETO (Anti-Pereza):** Prohibido dejar comentarios tipo `// Agrega tu lógica aquí` o `// ... resto del código`. Se entregan archivos 100% funcionales y compilables.
3. **MÉTODO ITERATIVO ESTRICTO:** Trabajo por fases; se requiere confirmación explícita de compilación y operatividad de la fase antes de avanzar a la siguiente.

---

## 3. FASE 0: Diagnóstico, Inconsistencias y Saneamiento

### 3.1 Inconsistencias Críticas Encontradas y Resueltas
* **Inconsistencia 1 (Grave):** Los archivos `requerimientos no funcionales.md` en la raíz y en `Requerimientos/Documentacion` contenían especificaciones erróneas de un videojuego multijugador (*"jugabilidad"*, *"anuncios entre juegos con Google AdSense"*, *"diseño Memphis para jugabilidad"*).
  * **Acción:** Se purgó ese contenido y se restauró la especificación oficial y fidedigna del ISP INTER-SONIC del documento técnico oficial `IN-SONIC_requerimientos_y_base_de_datos (1).pdf` (18 Requerimientos Funcionales y 16 Requerimientos No Funcionales).
* **Inconsistencia 2 (Backend y Base de Datos):** Existía un script preliminar en Flask (`app.py`), especificaciones de Node/MySQL/Redis en el TRD, y scripts MySQL incompatibles con Supabase.
  * **Acción:** Se migró toda la arquitectura de datos a **PostgreSQL 15+ en Supabase**, implementando 12 tablas, triggers en PL/pgSQL para inmutabilidad y cálculo de consecutivos, y políticas Row Level Security (RLS).
* **Inconsistencia 3 (Frontend):** Existían maquetas HTML/CSS estáticas dispersas (`facturas.html`, `login.html`, `metodo.html`, `TRABAJO/...`) con Bootstrap 5.
  * **Acción:** Se organizó el frontend desacoplado en **React (Vite)** para consumir directamente Supabase.

---

## 4. Estructura Organizada del Proyecto (`in-sonic-pro/`)

```
c:\IN-Sonic\in-sonic-pro\
├── CONTEXTO.md                          # Archivo de memoria y contexto en la raíz
├── README.md                            # Guía general de uso y arranque
├── docs/                                # Documentación formal saneada
│   ├── CONTEXTO_CONVERSACION.md         # Copia del contexto dentro de docs
│   ├── 00_FASE_0_INCONSISTENCIAS_Y_DECISIONES.md # Bitácora de hallazgos y decisiones
│   ├── 01_PRD_IN_SONIC.md               # Requerimientos Funcionales oficiales (RF-01 a RF-18)
│   ├── 02_RNF_IN_SONIC.md               # Requerimientos No Funcionales oficiales (RNF-01 a RNF-16)
│   ├── 03_ARQUITECTURA_SUPABASE.md      # Especificación del Backend en Supabase / PostgreSQL
│   └── 04_PLAN_DE_FASES_DETALLADO.md    # Plan de trabajo iterativo
├── supabase/                            # Infraestructura de Base de Datos
│   ├── migrations/
│   │   └── 20261112000001_in_sonic_schema.sql # DDL con 12 tablas, triggers, RLS y vistas
│   ├── seed.sql                         # Catálogos iniciales (roles, tipos doc, medios de pago, empresa, planes)
│   └── .env.example                     # Plantilla de variables de entorno para backend/scripts
├── backend/                             # Servidor Backend REST API (Node.js + Express)
│   ├── .env                             # Variables de conexión y puerto (5000)
│   ├── package.json                     # Express, Cors, Dotenv, @supabase/supabase-js
│   └── src/
│       ├── config/supabase.js           # Cliente Supabase en backend
│       ├── controllers/                 # auth.controller.js, health.controller.js
│       ├── middlewares/                 # auth.middleware.js (Bearer token JWT)
│       ├── routes/                      # auth.routes.js, health.routes.js
│       └── server.js                    # Servidor Express activo en puerto 5000
└── frontend/                            # Aplicación React + Vite
    ├── .env.example                     # Variables para VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
    ├── package.json                     # Con @supabase/supabase-js instalado
    ├── vite.config.js
    └── src/
        ├── lib/
        │   └── supabaseClient.js        # Instancia real de Supabase Client
        ├── services/
        │   └── auth.service.js          # Métodos de autenticación y consulta a public.cuenta
        ├── components/
        │   └── Login.jsx                # Componente de Login real conectado a Supabase
        └── App.jsx                      # Gestor de sesión activa, roles y vista base
```

---

## 5. Decisiones Técnicas y Arquitectura Acordada

### 5.1 Backend & Base de Datos: Supabase (PostgreSQL 15+)
* **Autenticación:** Supabase Auth (GoTrue) gestionando tokens JWT, bcrypt (costo >= 10) y sesiones con expiración.
* **Tabla `public.cuenta`:** Vinculada por clave foránea a `auth.users(id) ON DELETE CASCADE`.
* **Row Level Security (RLS):** Administradores tienen acceso global (`public.is_admin()`); clientes solo pueden consultar su propia cuenta, sus facturas y sus pagos.
* **Reglas de Negocio en Base de Datos (Triggers PL/pgSQL):**
  * `trg_proteger_factura`: Bloquea edición o eliminación de facturas generadas (**RF-15**).
  * `trg_validar_y_aplicar_pago`: Valida que el pago coincida con el monto total de la factura y cambia el estado a `'pagada'` (**RF-16**, **RF-13**).
  * `sp_siguiente_consecutivo()`: Asignación atómica de número consecutivo con bloqueo de fila `FOR UPDATE` para concurrencia (**RF-11**, **RNF-11**).
  * `sp_anular_factura()`: Anulación auditada con motivo (**RF-14**).
  * Vistas `v_facturas_reporte` (cálculo dinámico de estado `'vencida'`) y `v_pagos_reporte` (**RF-08**, **RF-17**).

### 5.2 Frontend: React + Vite
* Configurado en Node.js v24 y npm v11.
* SDK `@supabase/supabase-js` instalado y verificado.
* Compilación probada con éxito (`npm run build` sin errores).

---

## 6. Estado Actual y Fases del Proyecto

* [x] **FASE 0:** Diagnóstico, organización en `in-sonic-pro/` y resolución de inconsistencias.
* [x] **FASE 1 (Entregada y Compilada):** Setup, Infraestructura Supabase, Esquema SQL, Autenticación Base y Vistas Funcionales de Login/Sesión.
* [ ] **FASE 2 (Siguiente):** Entidades Core y CRUD Principal (Catálogo de Planes, Clientes y Cuentas con RLS).
* [ ] **FASE 3:** Lógica de Facturación, Numeración Atómica, Recaudo e Inmutabilidad.
* [ ] **FASE 4:** Frontend Estilizado, Portal de Clientes, Generación de PDFs y Reportes.
* [ ] **FASE 5:** Testing ($\ge 70\%$ cobertura), Refinamiento y Entrega Final.

---

## 7. Próximas Decisiones y Acciones Pendientes
1. **Definición del Framework CSS:** Elección entre **Tailwind CSS** (moderno, utilitario) o **Bootstrap 5** (para reutilizar maquetas previas de `Frontend_IN-Sonic`).
2. **Validación del Usuario sobre Fase 1:** El usuario debe cargar las migraciones en su proyecto Supabase, añadir las claves a `frontend/.env` y confirmar que el login responde para dar luz verde a la **Fase 2**.

