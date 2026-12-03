# Documentación de la API

Base: `http://localhost:4000/api` (o la URL de Render + `/api`). Todo lo que no sea `/auth/login` y `/health` necesita el encabezado `Authorization: Bearer <token>`.
Los errores siempre responden `{ "error": "mensaje claro" }`.

| Método | Ruta | Quién | Descripción |
|---|---|---|---|
| GET | `/health` | Todos | Comprueba que la API responde |
| POST | `/auth/login` | Todos | `{email, password}` → `{token, usuario}` |
| GET | `/auth/me` | Sesión | Datos del usuario actual |
| POST | `/auth/cambiar-password` | Sesión | `{actual, nueva}` (mínimo 8 caracteres) |
| GET/POST | `/usuarios` | Admin | Listar / crear (`nombre, email, password, rol`) |
| PUT | `/usuarios/:id` | Admin | Editar nombre, rol, estado o contraseña |
| GET | `/categorias` | Sesión | Listar |
| POST/PUT/DELETE | `/categorias[/:id]` | Admin | Gestionar |
| GET/POST/PUT/DELETE | `/proveedores[/:id]` | Admin | Gestionar proveedores |
| GET | `/productos?q=&categoria_id=&inactivos=1&limit=` | Sesión | Buscar por nombre o código |
| GET | `/productos/:id` | Sesión | Detalle |
| POST/PUT | `/productos[/:id]` | Admin | Crear / editar |
| PATCH | `/productos/:id/estado` | Admin | `{activo: true/false}` (desactivar en vez de borrar) |
| GET | `/productos/alertas/stock-bajo` | Sesión | Stock ≤ mínimo |
| GET | `/productos/alertas/por-vencer?dias=30` | Sesión | Perecibles próximos a vencer |
| POST | `/ventas` | Sesión | `{items:[{producto_id, cantidad}]}` → descuenta stock |
| GET | `/ventas?desde=&hasta=&estado=` | Sesión | Historial (el vendedor ve solo lo suyo) |
| GET | `/ventas/:id` | Sesión | Detalle |
| POST | `/ventas/:id/cancelar` | Admin | `{motivo}` → devuelve el stock |
| GET/POST | `/compras`, `/compras/:id` | Admin | Registrar mercadería (suma al stock) |
| GET | `/reportes/dashboard` | Sesión | Panel inicial |
| GET | `/reportes/ventas?agrupar=dia\|semana\|mes` | Admin | Ventas y ganancia por periodo |
| GET | `/reportes/mas-vendidos` · `/reposicion` · `/inventario` · `/movimientos` | Admin | Reportes |

Ejemplo de producto (respuesta):
```json
{ "id": 1, "codigo": "P001", "nombre": "Arroz superior 5 kg", "categoria": "Abarrotes",
  "precio_compra": 15, "precio_venta": 18.5, "descuento": 0, "precio_final": 18.5,
  "stock": 40, "stock_minimo": 10, "stock_bajo": false, "perecible": false, "fecha_vencimiento": null, "activo": true }
```
