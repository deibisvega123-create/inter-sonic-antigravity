# IN-SONIC - Sistema de Facturación y Administración de Usuarios

Plataforma integral de gestión comercial, administrativa y de facturación para la empresa proveedora de servicios de internet (ISP) **INTER-SONIC**.

---

## 📁 Estructura del Proyecto Organizado

```
in-sonic-pro/
├── docs/                                # Documentación de Arquitectura y Requerimientos
│   ├── 00_FASE_0_INCONSISTENCIAS_Y_DECISIONES.md # Auditoría de inconsistencias y saneamiento
│   ├── 01_PRD_IN_SONIC.md               # Requerimientos Funcionales (RF-01 a RF-18)
│   ├── 02_RNF_IN_SONIC.md               # Requerimientos No Funcionales (RNF-01 a RNF-16)
│   ├── 03_ARQUITECTURA_SUPABASE.md      # Especificación técnica Backend en Supabase
│   └── 04_PLAN_DE_FASES_DETALLADO.md    # Metodología iterativa estricta por fases
├── supabase/                            # Infraestructura de Backend en Supabase
│   ├── migrations/
│   │   └── 20261112000001_in_sonic_schema.sql # DDL PostgreSQL con 12 tablas, RLS y triggers
│   ├── seed.sql                         # Datos semilla (roles, catálogo, empresa, config)
│   └── .env.example                     # Plantilla de variables de entorno
└── frontend/                            # Aplicación Cliente (según stack y estilos acordados)
```

---

## 🚀 Servicios en Ejecución

* **Frontend (React + Vite):** [http://127.0.0.1:5173/](http://127.0.0.1:5173/)
* **Backend REST API (Node.js + Express):** [http://127.0.0.1:5000/](http://127.0.0.1:5000/)
  * Endpoint de salud: [http://127.0.0.1:5000/api/health](http://127.0.0.1:5000/api/health)
  * Autenticación: `POST /api/auth/login`, `GET /api/auth/me`

---

## ⚡ Backend en Supabase

El backend está configurado sobre **PostgreSQL 15+** en Supabase, incorporando:
- **Autenticación Nativa:** Control de sesiones JWT, bcrypt para credenciales y RBAC.
- **Seguridad a Nivel de Fila (RLS):** Aislamiento estricto de datos entre administradores y clientes.
- **Integridad y Transacciones:** Triggers PL/pgSQL para inmutabilidad de facturas (RF-15), validación de pago exacto (RF-16) y numeración consecutiva atómica (RF-11).

