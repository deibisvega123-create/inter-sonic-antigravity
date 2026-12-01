# FASE 0: Detección de Inconsistencias y Decisiones de Arquitectura

**Proyecto:** IN-Sonic (Sistema de Facturación y Administración de Usuarios para ISP INTER-SONIC)  
**Agente:** `arquitecto-software-pro`  
**Fecha:** Noviembre 2026  

---

## 1. Hallazgos e Inconsistencias Críticas en los Archivos Originales

En cumplimiento estricto de la **Fase 0** de la *Plantilla de Desarrollo Iterativo*, se ha realizado una auditoría profunda de todos los artefactos contenidos en `C:\IN-Sonic`. Se identificaron las siguientes inconsistencias que requerían saneamiento inmediato:

### ⚠️ Inconsistencia 1 (Grave): Contaminación de Requerimientos No Funcionales
- **Problema:** Los archivos `requerimientos no funcionales.md` (tanto en la raíz como en `Requerimientos/Documentacion`) contenían especificaciones de un proyecto de videojuegos ajeno (hacían referencia a "jugabilidad", "desafíos multijugador", "espacios para Google AdSense entre juegos" y "diseño Memphis para jugabilidad").
- **Realidad del Negocio:** El documento técnico oficial `IN-SONIC_requerimientos_y_base_de_datos (1).pdf` define claramente a **INTER-SONIC** como un Proveedor de Servicios de Internet (ISP) con 18 Requerimientos Funcionales (RF-01 a RF-18) y 16 Requerimientos No Funcionales (RNF-01 a RNF-16) orientados a facturación, seguridad bancaria/fiscal, cifrado de datos personales y persistencia legal durante 10 años.
- **Acción tomada:** Se purga todo el texto espurio del videojuego y se restablece la especificación oficial y fidedigna en `docs/01_PRD_IN_SONIC.md` y `docs/02_RNF_IN_SONIC.md`.

### ⚠️ Inconsistencia 2: Discrepancia de Backend y Motor de Base de Datos
- **Problema:** En el proyecto anterior coexistían tres visiones contradictorias:
  1. `Backend_IN-Sonic/app.py`: Un script preliminar de 25 líneas en Flask.
  2. `TRD.md`: Planteaba un backend en Node.js (Express/NestJS) con MySQL y Redis.
  3. `in_sonic_schema.sql`: Un script nativo de MySQL 8.0 con sintaxis incompatible con Supabase (Delimiters `$$`, `TINYINT UNSIGNED`, `VARBINARY`, `ON UPDATE CURRENT_TIMESTAMP`).
- **Instrucción del Usuario:** *"el backend lo queremos en SUPAbase"*.
- **Acción tomada:** Se adopta **Supabase** como plataforma de Backend. Supabase está fundamentado en **PostgreSQL 15+**, y provee de forma integrada:
  - Motor relacional ACID PostgreSQL.
  - Autenticación nativa robusta (`auth.users`, JWT HS256/RS256, rotación de refresh tokens, recuperación de cuentas).
  - Seguridad a nivel de fila (**Row Level Security - RLS**) para control de acceso RBAC por perfil.
  - Triggers y procedimientos almacenados en **PL/pgSQL** para garantizar la inmutabilidad de facturas y la asignación atómica de números consecutivos.
  - Almacenamiento seguro (**Supabase Storage**) para facturas en PDF y comprobantes.

### ⚠️ Inconsistencia 3: Fragmentación del Frontend
- **Problema:** En `Frontend_IN-Sonic` existen múltiples maquetas HTML/CSS desconectadas (`facturas.html`, `login.html`, `metodo.html`, `TRABAJO/...`) y una copia de `bootstrap-5.3.8-dist`, mientras que en el TRD se menciona React + Vite + Tailwind CSS y en otros documentos React + Next.js.
- **Acción tomada:** Se aísla el código legado como referencia de diseño y campos de entrada, y se solicita al usuario la confirmación del framework de frontend y librería de estilos para iniciar la implementación limpia sin mocks.

---

## 2. Decisiones de Arquitectura Adoptadas

1. **Estructura Nueva Centralizada:**
   El nuevo proyecto se organiza en `C:\IN-Sonic\in-sonic-pro\`, separando nítidamente:
   - `docs/`: Documentación oficial, PRD, RNF y Plan de Fases.
   - `supabase/`: Migraciones SQL (PostgreSQL), políticas RLS, triggers, datos semilla y variables de entorno.
   - `frontend/`: Aplicación frontend que consumirá directamente el cliente de Supabase bajo las políticas RLS.

2. **Principio Cero Mocks (Anti-Simulación):**
   No se utilizará `localStorage` ni estructuras en memoria para simular sesiones o facturas. Toda la persistencia y autenticación operará contra Supabase.

3. **Mapeo de Entidades a Supabase Auth:**
   La tabla `cuenta` se vincula directamente mediante clave foránea a `auth.users(id) ON DELETE CASCADE`. Esto permite aprovechar el flujo de autenticación seguro de Supabase mientras se mantienen los atributos específicos del ISP (tipo de documento, dirección de instalación, teléfono, rol).

