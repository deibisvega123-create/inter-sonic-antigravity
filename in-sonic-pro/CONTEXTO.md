# Contexto del Proyecto y Registro de Sesión: IN-SONIC (v2.0)

**Última Actualización:** 18 de Noviembre de 2026  
**Proyecto:** IN-SONIC - Sistema de Facturación y Administración de Clientes  
**Empresa Cliente:** INTER-SONIC (Proveedor de Servicios de Internet - ISP)  
**Rol Activo:** `arquitecto-software-pro` (Arquitecto de Software Senior y Tech Lead Estricto)  

---

## 1. Organización del Espacio de Trabajo (`c:\IN-Sonic\`)

El espacio de trabajo ha sido limpiado y reestructurado de manera profesional:

```
c:\IN-Sonic\
├── README.md                            # Guía general de navegación del espacio
├── Requerimientos/                      # Documentación oficial y PDF de requerimientos
│   ├── Documentacion/
│   │   ├── plantilla_de_fases_general.md
│   │   └── skill_arquitecto_de_software_pro.md
│   └── IN-SONIC_requerimientos_y_base_de_datos (1).pdf
├── _respaldo_legado/                    # Archivos y prototipos previos respaldados
│   ├── Backend_IN-Sonic/
│   ├── Frontend_IN-Sonic/
│   ├── in-sonic.md/
│   └── requerimientos no funcionales.md (archivo duplicado)
└── in-sonic-pro/                        # PROYECTO PRINCIPAL ACTIVO Y UNIFICADO
    ├── CONTEXTO.md                      # Memoria técnica completa del proyecto
    ├── README.md                        # Documentación técnica del sistema
    ├── package.json                     # Lanzador unificado de Frontend y Backend
    ├── start.bat                        # Script de ejecución en 1 clic para Windows
    ├── backend/                         # API REST Node.js + Express + Supabase
    │   ├── package.json
    │   ├── .env
    │   └── src/
    │       ├── config/supabase.js
    │       ├── controllers/ (auth, health, catalogo)
    │       ├── middlewares/ (auth JWT)
    │       ├── routes/ (auth, health, catalogo)
    │       └── server.js
    ├── frontend/                        # React + Vite (Desplegado en Catálogo)
    │   ├── package.json
    │   ├── .env
    │   ├── public/imagenes/ (logos Bancolombia, Nequi, Efecty, banners)
    │   └── src/
    │       ├── assets/styles/main.css   # Paleta unificada Inter-Sonic
    │       ├── components/ (Navbar, BannerOferta, CatalogoPlanes, Beneficios,
    │       │               TablaComparativa, Testimonios, FAQ, Contacto, Footer,
    │       │               ModalContratar, ModalLlamar, SeccionFacturas,
    │       │               SeccionMantenimiento, SeccionAdmin)
    │       ├── services/ (api.service.js, auth.service.js)
    │       └── App.jsx
    └── supabase/                        # Base de datos PostgreSQL
        ├── migrations/
        │   └── 20261112000001_in_sonic_schema.sql # DDL con tablas separadas 'administradores' y 'usuarios'
        └── seed.sql                     # Datos semilla oficiales (planes 400M a 900M, empresa)
```

---

## 2. Separación de Tablas en Base de Datos (Supabase PostgreSQL)

Se atendió la directriz explícita de separar los perfiles en dos tablas dedicadas e independientes:

1. **Tabla `administradores`:**  
   Personal interno del ISP (coordinadores, soporte y facturación) con cargo, correo corporativo, permisos para crear clientes, generar y anular facturas, consultar auditoría y configurar parámetros fiscales.
2. **Tabla `usuarios`:**  
   Clientes finales que contratan el servicio de internet. Contiene campos propios de telecomunicaciones: dirección de instalación, teléfono, estrato y estado de cuenta.
3. **Integridad de Facturación:**  
   - `factura.usuario_id` referencia exclusivamente a `public.usuarios(id)`.
   - `factura.generada_por` y `anulada_por` referencian a `public.administradores(id)`.
   - Inmutabilidad estricta garantizada por el trigger `fn_proteger_factura()`.
   - Pagos conciliados 1:1 mediante el trigger `fn_validar_y_aplicar_pago()`.

---

## 3. Frontend Unificado e Interactivo

El frontend inicia por defecto en la **Plantilla de Catálogo** con la paleta de colores institucional:
* `--azul-oscuro`: `#1e3a5f`
* `--verde`: `#4caf50`
* `--verde-claro`: `#7ed957`
* `--blanco`: `#ffffff`
* `--gris-fondo`: `#f5f5f5`

### Funcionalidad de todos los botones:
* **"Compra en línea":** Abre el modal interactivo de contratación precargando el plan.
* **"Llama ahora":** Despliega el modal telefónico (34677089) y acceso directo a WhatsApp oficial.
* **Barra de Búsqueda:** Filtra en tiempo real los planes por velocidad, nombre o precio.
* **Pestañas del Menú:**
  * **Catálogo:** Landing completa con banner de oferta, planes, beneficios, comparativa, testimonios, FAQ y contacto.
  * **Internet Hogar:** Vista enfocada en planes residenciales y solicitud de acometida.
  * **Arreglo y Mantenimiento:** Generador de tickets de soporte técnico con radicado.
  * **Mis Facturas / Pagos:** Consulta por cédula, desglose de subtotal/IVA, descarga de PDF y pasarela con Bancolombia, Nequi, Efecty y PSE.
  * **Portal Administrador:** Autenticación con Supabase Auth y panel para registrar clientes y emitir facturas.
