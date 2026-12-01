# Product Requirements Document (PRD) - IN-Sonic

## 1. Visión General del Producto y Objetivos de Negocio
**IN-Sonic** es un sistema de gestión integral diseñado para la empresa **INTER-SONIC** y organizaciones del sector de telecomunicaciones y servicios. Su propósito principal es reemplazar el uso fragmentado de hojas de cálculo, correos electrónicos y registros manuales por una plataforma web centralizada, segura y trazable.

### 1.1 Propuesta de Valor
Centralización operativa, control de acceso basado en roles (RBAC), automatización de procesos administrativos, generación de reportes en tiempo real y módulo para facturación electrónica bajo los estándares vigentes de la DIAN en Colombia.

### 1.2 Métricas de Éxito (KPIs)
- **Consolidación de Datos:** 100% de eliminación de hojas de cálculo externas para la gestión de usuarios y procesos clave.
- **Disponibilidad:** 99% de Uptime en horario laboral (Lunes a Viernes, 8:00 a.m. – 9:00 p.m.).
- **Trazabilidad:** 100% de operaciones mutativas (creación, edición, eliminación) registradas en auditoría.
- **Eficiencia en Facturación:** Tiempo de emisión y validación de facturas electrónicas inferior a 2 segundos por documento.

---

## 2. Usuarios, Roles y Permisos (RBAC)

### 2.1 Perfiles de Usuario
1. **Administrador del Sistema (TI / Coordinación):** Acceso total a configuración, usuarios, asignación de roles, auditoría y mantenimiento.
2. **Usuario Operativo:** Encargado del registro, actualización y consulta de datos organizacionales según sus módulos asignados.
3. **Usuario Consultor (Auditor / Directivo):** Perfil de solo lectura con capacidad de consulta de datos y exportación de reportes.
4. **Clientes de INTER-SONIC:** Usuarios finales que acceden a consultas de sus servicios y comprobantes.

### 2.2 Matriz de Permisos
| Módulo / Acción | Administrador | Operativo | Consultor | Cliente |
| :--- | :---: | :---: | :---: | :---: |
| **Gestión de Usuarios y Roles** | Full Access | No | No | No |
| **Registros Organizacionales (CRUD)** | Full Access | Crear/Editar/Eliminar | Solo Lectura | No |
| **Búsqueda y Filtros** | Sí | Sí | Sí | Limitado |
| **Generación de Reportes** | Sí | Sí | Sí (Exportar) | No |
| **Registro de Auditoría** | Ver Todo | No | No | No |
| **Facturación Electrónica DIAN** | Config. y Emisión | Emisión | Solo Lectura | Ver Facturas Propia |

---

## 3. Requisitos Funcionales (RF)

- **RF-01 Registro de Usuarios:** Permite al Administrador crear usuarios especificando nombre completo, correo único, contraseña y rol.
- **RF-02 Inicio de Sesión y Bloqueo:** Autenticación por correo y contraseña. Bloqueo automático de cuenta tras 4 intentos fallidos consecutivos.
- **RF-03 Cierre de Sesión Seguro:** Desconexión explícita e invalidación de sesión por inactividad a los 30 minutos.
- **RF-04 Gestión de Información Organizacional:** Operaciones CRUD sobre los registros de la organización con modal de confirmación obligatoria previa a la eliminación.
- **RF-05 Administración de Cuentas:** Modificación de datos, reasignación de roles, activación/desactivación y eliminación de cuentas.
- **RF-06 Control de Acceso por Roles:** Aplicación estricta de políticas RBAC en frontend y backend.
- **RF-07 Búsqueda y Filtrado Avanzado:** Consultas por rango de fechas, categorías, estados y palabras clave con resultados paginados.
- **RF-08 Generación y Exportación de Reportes:** Generación de reportes dinámicos descargables en formatos PDF y Excel.
- **RF-09 Registro de Auditoría:** Log automático e inalterable de cada acción crítica (creación, edición, eliminación) registrando usuario, fecha, hora e IP/operación.
- **RF-10 Notificaciones del Sistema:** Alertas internas por eventos clave (bloqueo de cuenta, cambio de rol, tareas asignadas).
- **F-09 a F-18 Facturación Electrónica DIAN (Fase 2):** Generación de documentos, creación de XML (cumpliendo especificación DIAN), firma digital mediante certificado de entidad acreditada por la ONAC, transmisión vía Web Service/API a la DIAN, recepción de acuse/rechazo, gestión de notas crédito/débito y modo de contingencia tecnológica.

---

## 4. Requisitos No Funcionales (RNF)

- **RNF-01 Cifrado de Datos:** Contraseñas encriptadas con BCrypt (factor de costo mínimo 10). Comunicaciones 100% bajo HTTPS/SSL.
- **RNF-02 Control de Sesiones:** Inactivación estricta de tokens tras 30 minutos sin interacción.
- **RNF-03 Tiempo de Respuesta:** $\le 2$ segundos para operaciones estándar con hasta 100 usuarios concurrentes.
- **RNF-04 Disponibilidad:** 99% de disponibilidad garantizada en horario operativo.
- **RNF-05 Usabilidad:** Curva de aprendizaje $< 15$ minutos para usuarios nuevos sin capacitación previa.
- **RNF-06 Compatibilidad:** Soporte responsivo para pantallas de escritorio y móviles ($\ge 375\text{px}$) en Google Chrome, Mozilla Firefox y Edge.
- **RNF-07 Confiabilidad:** Transacciones atómicas con *rollback* automático ante errores de base de datos.
- **RNF-08 Mantenibilidad:** Cobertura mínima de pruebas unitarias del 70%.

---

## 5. Exclusiones y Límites
- El alcance inicial (MVP / Fase 1) no incluye la integración directa de pasarelas de pago ni módulos contables completos.
- Mantenimiento y habilitación ante ambiente DIAN programado exclusivamente para la Fase 2 del proyecto.