# Requerimientos No Funcionales (RNF) - IN-SONIC

**Sistema:** IN-SONIC (INTER-SONIC ISP)  
**Fuente Oficial:** Especificación Técnica de Requerimientos y Base de Datos  

---

| ID | Nombre | Categoría | Descripción Técnica |
| :--- | :--- | :--- | :--- |
| **RNF-01** | **Proteger contraseñas** | Seguridad | Almacenar las contraseñas aplicando hash con bcrypt y un costo mínimo de 10 (gestionado de forma segura y nativa por Supabase Auth / GoTrue). |
| **RNF-02** | **Cifrar la comunicación** | Seguridad | Transmitir el 100% de la información entre cliente y servidor mediante HTTPS con certificado TLS/SSL válido. |
| **RNF-03** | **Cifrar datos almacenados** | Seguridad | Datos personales sensibles de los usuarios protegidos y cifrados en reposo mediante AES-256 (Supabase Transparent Data Encryption / pgcrypto). |
| **RNF-04** | **Cifrar conexión a base de datos** | Seguridad | Conexión con Supabase PostgreSQL exclusivamente bajo túnel cifrado TLS (SSL enforced). |
| **RNF-05** | **Restringir acceso a la base de datos** | Seguridad | Acceso a las tablas restringido mediante políticas Row Level Security (RLS) y roles autenticados, impidiendo acceso no autorizado a datos de otros clientes. |
| **RNF-06** | **Invalidar sesión por inactividad** | Seguridad | Invalidación de sesión tras 30 minutos sin actividad interactiva, requiriendo reautenticación. |
| **RNF-07** | **Bloquear cuentas por intentos fallidos** | Seguridad | Bloqueo temporal de una cuenta durante 15 minutos tras 4 intentos fallidos consecutivos de inicio de sesión. |
| **RNF-08** | **Limitar tiempo de respuesta** | Rendimiento | Respuestas en consultas, búsquedas, registros y facturación en máximo 2 segundos para hasta 100 usuarios concurrentes. |
| **RNF-09** | **Mantener la disponibilidad** | Fiabilidad | Disponibilidad garantizada de al menos 99% en horario laboral (Lunes a Viernes, 8:00 a.m. a 9:00 p.m.). |
| **RNF-10** | **Compatibilidad multidispositivo** | Flexibilidad | Soporte en Chrome, Firefox, Edge y Safari, con diseño responsivo adaptable desde pantallas móviles de 375 px de ancho. |
| **RNF-11** | **Revertir operaciones fallidas** | Fiabilidad | Transacciones atómicas ACID (PostgreSQL). Si ocurre un fallo en facturación o pagos, se ejecuta ROLLBACK total sin números de factura desperdiciados ni estados inconsistentes. |
| **RNF-12** | **Cumplir estándares de codificación** | Mantenibilidad | Código estructurado bajo estándares limpios, ESLint / Prettier en frontend, tipado estricto con TypeScript / schemas de validación. |
| **RNF-13** | **Pruebas unitarias en backend/lógica** | Mantenibilidad | Cobertura mínima de pruebas automatizadas del 70% en reglas de cálculo de facturación, impuestos y flujos de pago. |
| **RNF-14** | **Calcular valores exactos** | Adecuación Funcional | Cálculo de IVA de cada ítem y totales con precisión exacta de dos decimales (`NUMERIC(14,2)`), regla de redondeo consistente en base de datos, UI y PDF. |
| **RNF-15** | **Conservar facturas por 10 años** | Restricción Legal | Conservación histórica obligatoria de facturas y pagos (incluidas facturas anuladas) durante al menos 10 años con claves foráneas en modo `RESTRICT`. |
| **RNF-16** | **Tratamiento de datos personales** | Restricción Legal | Registro de la autorización expresa del usuario para el tratamiento de datos personales con fecha exacta al momento de la creación de la cuenta (Ley 1581 de Habeas Data Colombia). |

