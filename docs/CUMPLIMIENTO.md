# Cumplimiento del informe (reglas, requisitos y objetivos)

## Reglas de negocio
| Regla | Dónde se cumple |
|---|---|
| RN-01 datos obligatorios del producto | `productos.controller.js` (validación) + restricciones NOT NULL en `schema.sql` |
| RN-02 código único | `UNIQUE` en `productos.codigo` → error 409 claro |
| RN-03 la venta guarda fecha, productos, cantidades, precio y total | tablas `ventas` y `detalle_ventas` |
| RN-04 la venta descuenta stock | `ventas.service.js → crear` (en una transacción) |
| RN-05 no vender más de lo disponible | `SELECT … FOR UPDATE` + error 409 "No hay stock suficiente…" |
| RN-06 aviso en el stock mínimo | `stock_bajo`, `/productos/alertas/stock-bajo`, aviso al cobrar y en el panel |
| RN-07 la compra suma al stock | `compras.service.js → crear` |
| RN-08 vencimiento obligatorio si es perecible | `CHECK chk_vencimiento` + validación + campo en el formulario |
| RN-09 cancelar devuelve el stock y deja historial | `ventas.service.js → cancelar` (estado `cancelada`, motivo, quién y cuándo) |
| RN-10 admin gestiona todo; vendedor solo cobra y consulta | `middleware/auth.js` (`requireRole`) + menú por rol |

## Requisitos funcionales
RF-01 login/logout (`/auth`, pantalla de login) · RF-02 CRUD y desactivar productos · RF-03 categorías · RF-04 proveedores ·
RF-05/06 compras que suman stock · RF-07 búsqueda por nombre o código (Enter en el punto de venta) · RF-08 cobro con total automático ·
RF-09 descuento inmediato de stock · RF-10 avisos de stock bajo · RF-11 lista de productos por vencer · RF-12 resúmenes por día/semana/mes ·
RF-13 historial de ventas · RF-14 cancelar ventas (solo admin) · RF-15 panel inicial.

## Requisitos no funcionales
RNF-01 pantallas simples · RNF-02 consultas con índices y paginación (`LIMIT`) · RNF-03/04 navegadores actuales y diseño adaptable (CSS responsive) ·
RNF-05 contraseñas con bcrypt · RNF-06 validación en `utils/validate.js` antes de guardar · RNF-07 base relacional en Neon (`schema.sql`) ·
RNF-08 copias de seguridad: restauración a un punto anterior de Neon (hay que configurarlo en el panel de Neon) ·
RNF-09 mensajes de error claros (`middleware/errors.js`) · RNF-10 backend modular: rutas, controladores y servicios.

## Objetivos específicos
1. Inventario con stock, alertas y actualización de cantidades → pantalla *Productos* + alertas.
2. Ventas con total e ingresos diarios → *Vender*, *Ventas* y panel inicial.
3. Compras/reposición y más vendidos → *Compras* y *Reportes* (más vendidos y reposición sugerida).
4. Reportes de ventas, inventario y movimientos → pantalla *Reportes*.

## Pendiente (no incluido, a decidir con tu docente)
- Fiados / cuentas por cobrar (aparecen en el user persona del informe, pero no en las reglas ni requisitos).
- Reportes SUNAT e imágenes en la nube (el informe los menciona como "futuras versiones").
