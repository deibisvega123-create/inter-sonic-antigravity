# Plan de Desarrollo y Roadmap - IN-Sonic

## 1. Estrategia de Entregas (MVP vs. Fase 2)

### 1.1 MVP (Fase 1 - Enfoque Principal)
El MVP entregará la base funcional completa del sistema organizacional, la autenticación, el control de roles, el módulo de auditoría y los reportes exportables.

### 1.2 Fase 2 (Facturación Electrónica)
Integración completa con la API del Proveedor Tecnológico para DIAN, generación de XML, firma digital, notas débito/crédito y cola de contingencia.

---

## 2. Hitos de Desarrollo (Milestones por Capas)

```
[Hito 1: Base de Datos y Backend Core] 
                 │
                 ▼
[Hito 2: Lógica de Negocio, Seguridad y Auth] 
                 │
                 ▼
[Hito 3: Frontend UI, Componentes e Integración] 
                 │
                 ▼
[Hito 4: Facturación DIAN & Contingencias (Fase 2)]
```

### Hito 1: Esquema de Base de Datos y API REST Base
- Configuración de proyecto Express/NestJS y ORM.
- Creación de migraciones e inicialización de BD MySQL.
- Endpoints base CRUD para usuarios y registros organizacionales.

### Hito 2: Lógica de Negocio, Seguridad y Middleware RBAC
- Módulo de autenticación (Login, Hash BCrypt, JWT).
- Lógica de bloqueo por 4 intentos fallidos e inactividad a 30 mins.
- Middleware de Auditoría (Log automático de operaciones mutativas).
- Endpoints de Reportes y filtros avanzados.

### Hito 3: Interfaz de Usuario Frontend e Integración
- Configuración de React + Vite + Tailwind.
- Pantalla de Login con estados de error.
- Dashboard dinámico adaptado por roles (Admin, Operativo, Consultor).
- Vistas de gestión de usuarios, tablas con búsqueda/filtros paginados.
- Modales de confirmación para acciones críticas.
- Exportación directa de reportes (PDF y Excel).

### Hito 4 (Fase 2): Facturación DIAN y Resiliencia
- Conexión con la API del PT/DIAN.
- Generador de XML y validador de esquemas XSD.
- Implementación de colas asíncronas con BullMQ + Redis para reintentos en modo contingencia.

---

## 3. Puertas de Calidad y Criterios de Parada (Validation Gates)

- **Gestión de Tareas:** Bloques de funcionalidad medianos.
- **Criterios de Aceptación Técnicos:**
  1. Cobertura de tests unitarios $>70\%$.
  2. Compilación e inspección de Linter limpia sin advertencias críticas.
- **Validación Humana en el Bucle (Human-in-the-loop):** Aprobación manual del cliente/arquitecto en el entorno de Staging (Railway/Vercel) al completar cada hito antes de proceder al siguiente.