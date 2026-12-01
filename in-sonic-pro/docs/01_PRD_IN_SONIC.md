# Documento de Requerimientos de Producto (PRD) - IN-SONIC

**Sistema de Facturación y Administración de Usuarios**  
**Empresa Cliente:** INTER-SONIC (Proveedor de Servicios de Internet - ISP)  
**Estado:** Oficial Consolidado  

---

## 1. Contexto del Negocio y Objetivos
**INTER-SONIC** es una empresa proveedora de servicios de internet (ISP) residencial y corporativo. **IN-SONIC** es el software empresarial para la facturación por computadora y la administración centralizada de usuarios.

* **Administradores:** Trabajadores de INTER-SONIC encargados de gestionar clientes, catálogo de planes y servicios, emitir facturación y recaudar pagos.
* **Usuarios:** Clientes titulares a quienes se les presta el servicio de telecomunicaciones.

---

## 2. Requerimientos Funcionales (RF-01 a RF-18)

| ID | Nombre | Descripción |
| :--- | :--- | :--- |
| **RF-01** | **Crear cuentas de usuario y administrador** | El sistema debe permitir a un administrador crear cuentas con nombres, apellidos, correo electrónico, tipo y número de documento de identificación, contraseña y rol (administrador o usuario) y, para los usuarios, dirección y teléfono. Si el correo electrónico o el tipo y número de documento ya están registrados, el sistema debe rechazar la creación e informar al administrador. |
| **RF-02** | **Iniciar sesión** | Permitir a los administradores y usuarios iniciar sesión con su correo electrónico y contraseña. Si las credenciales son incorrectas, el sistema denegará el acceso. |
| **RF-03** | **Cerrar sesión** | Permitir a los administradores y a los usuarios cerrar su sesión de forma explícita. |
| **RF-04** | **Actualizar información de la empresa** | Permitir a un administrador registrar y modificar la información de la empresa que se muestra en la página pública: nombre, descripción, dirección, teléfono, correo electrónico y horario de atención. |
| **RF-05** | **Consultar cuentas** | Permitir a un administrador listar y buscar las cuentas de administradores y usuarios por nombre, documento de identificación o estado (activa o desactivada). |
| **RF-06** | **Modificar cuentas** | Permitir a un administrador modificar nombres, apellidos, correo electrónico y documento de una cuenta y, en usuarios, dirección y teléfono, y activarla o desactivarla. Una cuenta desactivada no debe poder iniciar sesión. |
| **RF-07** | **Controlar acceso por rol** | Los visitantes solo ven información pública, los usuarios consultan únicamente su propia información y los administradores utilizan las funciones de administración. Si una cuenta intenta acceder a una función no permitida para su rol, se deniega el acceso. |
| **RF-08** | **Generar reportes** | Permitir a un administrador generar reportes de facturas por estado (por pagar, pagada, vencida o anulada) y de pagos recibidos, filtrados por rango de fechas y por usuario. |
| **RF-09** | **Exportar reportes** | Permitir a un administrador exportar los reportes generados en formato PDF o Excel (.xlsx). |
| **RF-10** | **Generar factura** | Permitir a un administrador generar una factura para un usuario activo, seleccionando ítems activos del catálogo con su cantidad y descuento opcional, calculando automáticamente subtotal, descuento, IVA y total. |
| **RF-11** | **Numerar facturas** | Al generar una factura, asignar un número único y consecutivo con el prefijo configurado, sin repetir ni omitir números, garantizado ante concurrencia. |
| **RF-12** | **Descargar factura en PDF** | Permitir a un administrador y al usuario titular descargar en PDF la factura con número, datos de empresa y cliente, detalle de ítems, IVA y totales. |
| **RF-13** | **Actualizar estado de la factura** | Asignar el estado "Pendiente por pagar" a toda factura generada, cambiarlo a "Pagada" automáticamente al registrarse su pago y almacenar la fecha del pago. |
| **RF-14** | **Anular facturas** | Permitir a un administrador anular una factura pendiente por pagar indicando motivo. Cambia a estado "Anulada" y conserva su número consecutivo (no reutilizable). |
| **RF-15** | **Proteger facturas generadas** | No permitir editar ni eliminar una factura generada, ni sus detalles ni pagos. Las correcciones se realizan anulando la factura y generando una nueva. |
| **RF-16** | **Registrar pagos** | Permitir a un administrador registrar el pago de una factura pendiente, indicando fecha, valor, medio de pago y referencia. Si el valor no coincide con el total de la factura, el sistema rechaza el registro e informa al administrador. |
| **RF-17** | **Consultar historial de facturas** | Permitir al administrador consultar el historial de facturas y pagos de cualquier usuario, y al usuario consultar únicamente el suyo, filtrando por período y estado. |
| **RF-18** | **Configurar facturación** | Permitir al administrador configurar razón social, NIT, condición de responsable de IVA, prefijo, consecutivo inicial y días de vencimiento. El consecutivo inicial no puede modificarse una vez generada la primera factura. |

