# Arquitectura Backend en Supabase - IN-SONIC

**Sistema:** IN-SONIC  
**Plataforma Backend:** Supabase (BaaS / PostgreSQL Administrado)  
**Nivel de Integridad:** Producción / Cero Mocks  

---

## 1. Justificación de Supabase para IN-SONIC

Supabase resuelve de manera nativa y con nivel enterprise los requerimientos del sistema:
1. **Autenticación (GoTrue):** Administra contraseñas con bcrypt (costo >= 10), genera JWT seguros de corta duración con rotación de refresh tokens, permitiendo cumplir **RNF-01** y **RNF-06**.
2. **PostgreSQL 15+:** Base de datos relacional robusta con soporte para tipos monetarios de alta precisión (`NUMERIC(14,2)` para **RNF-14**), transacciones ACID completas con rollback atómico (**RNF-11**), vistas y tipos `ENUM`.
3. **Seguridad a Nivel de Fila (RLS):** Cumple con **RF-07** y **RNF-05** garantizando que un cliente final nunca pueda leer ni manipular facturas o datos de otros usuarios, ni siquiera manipulando el cliente web.
4. **Triggers y Procedimientos Almacenados (PL/pgSQL):** Garantizan en el motor de base de datos la inmutabilidad de facturas (**RF-15**), validación de pago exacto (**RF-16**), bloqueo de consecutivo inicial (**RF-18**) y generación segura ante concurrencia (**RF-11**).
5. **Supabase Storage:** Almacén seguro para facturas en PDF y comprobantes.

---

## 2. Modelo Relacional en Supabase (12 Tablas)

```mermaid
erDiagram
    rol ||--o{ cuenta : "clasifica"
    tipo_documento ||--o{ cuenta : "identifica"
    cuenta ||--o{ autorizacion_datos : "registra"
    cuenta ||--o{ factura : "titular (usuario_id)"
    cuenta ||--o{ factura : "emite (generada_por)"
    cuenta ||--o{ pago : "recauda (registrado_por)"
    empresa ||--|| configuracion_facturacion : "configura"
    factura ||--|{ factura_detalle : "contiene"
    item_catalogo ||--o{ factura_detalle : "facturado_en"
    factura ||--o| pago : "recibe_pago (1:1)"
    medio_pago ||--o{ pago : "metodo"
    cuenta ||--o{ registros_auditoria : "ejecuta"
```

### Detalle de Tablas y Responsabilidad:
1. `public.rol`: Catálogo (`administrador`, `usuario`).
2. `public.tipo_documento`: Catálogo fiscal colombiano (`CC`, `CE`, `NIT`, `TI`, `PAS`).
3. `public.medio_pago`: Catálogo (`Efectivo`, `Transferencia`, `Tarjeta débito`, `Tarjeta crédito`, `PSE`, `Consignación`).
4. `public.empresa`: Datos públicos del ISP INTER-SONIC (ID = 1).
5. `public.configuracion_facturacion`: Prefijo (`INS`), consecutivo actual y días de vencimiento.
6. `public.cuenta`: Perfil extendido vinculado a `auth.users(id)`.
7. `public.autorizacion_datos`: Consentimiento explícito de tratamiento de datos personales (RNF-16).
8. `public.item_catalogo`: Catálogo de planes de internet, instalaciones y servicios.
9. `public.factura`: Cabecera de factura, prefijo, número, montos, estados (`pendiente_por_pagar`, `pagada`, `anulada`), snapshots inmutables.
10. `public.factura_detalle`: Líneas de factura con cantidad, valor unitario, IVA y totales.
11. `public.pago`: Registro de recaudos (1 pago único exacto por factura).
12. `public.registros_auditoria`: Bitácora inalterable de operaciones mutativas.

---

## 3. Lógica Crítica en PL/pgSQL

* **`sp_siguiente_consecutivo()`**: Función con `SELECT ... FOR UPDATE` sobre `configuracion_facturacion` para emitir el siguiente número consecutivo sin colisiones en concurrencia.
* **`trg_proteger_factura`**: Trigger `BEFORE UPDATE OR DELETE` que bloquea toda alteración o borrado de facturas generadas.
* **`trg_validar_y_aplicar_pago`**: Trigger `BEFORE INSERT` en `pago` que verifica que la factura esté pendiente, que el valor coincida exactamente con el total de la factura y actualiza automáticamente el estado a `pagada`.
* **`sp_anular_factura()`**: Función de anulación controlada que valida que la factura esté pendiente, registra el motivo, la fecha, el admin ejecutor y crea el evento en auditoría.
* **Vistas:**
  - `v_facturas_reporte`: Calcula dinámicamente si una factura pendiente se encuentra `'vencida'` (`fecha_vencimiento < CURRENT_DATE`).
  - `v_pagos_reporte`: Consolida recaudos con medio de pago y datos del cliente.

