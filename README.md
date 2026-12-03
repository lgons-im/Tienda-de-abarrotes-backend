# Abarrotes · Sistema de gestión para una tienda de abarrotes

Aplicación web (PWA instalable) con **inicio de sesión**, inventario, ventas, compras, proveedores y reportes.
Los datos se guardan en **Neon PostgreSQL** a través de una **API REST** (Node + Express).

```
tienda-abarrotes/
├── src/ public/ index.html     Frontend (Vite + JavaScript) — consume la API
├── backend/                    API REST (rutas → controladores → servicios) + conexión a Neon
│   ├── sql/schema.sql          Tablas de la base de datos
│   ├── scripts/                migrate · seed · importRender
│   └── tests/smoke.js          Prueba automática de la API
├── docs/                       API.md y CUMPLIMIENTO.md (requisitos del informe)
└── firebase.json               Publicación del frontend en Firebase Hosting
```

## 1. Crear la base de datos en Neon
1. Entra a <https://neon.tech>, crea un proyecto (por ejemplo `abarrotes`).
2. En el panel pulsa **Connect** y copia la **Connection string** (empieza con `postgresql://…`).

## 2. Levantar la API
```bash
cd backend
npm install
cp .env.example .env        # en Windows: copy .env.example .env
```
Abre `backend/.env` y completa **DATABASE_URL** (la cadena de Neon) y **JWT_SECRET** (un texto largo y secreto). Después:
```bash
npm run db:migrate          # crea las tablas en Neon
npm run db:seed             # usuarios y productos de ejemplo
npm run db:import-render    # (opcional) trae tus 52 productos de la API anterior de Render
npm start                   # API en http://localhost:4000
```
Usuarios de ejemplo (**cámbialos** antes de usarlo en serio):
| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@abarrotes.com | Admin123! |
| Vendedor | vendedor@abarrotes.com | Vendedor123! |

> En Windows PowerShell, si `npm` da error de scripts, usa `npm.cmd` en vez de `npm`.
> Los productos importados de Render no tenían stock ni precio de compra: se cargan con stock 20, mínimo 5 y compra = 80 % de la venta. Revísalos en la pantalla *Productos*.

## 3. Levantar el frontend
En otra terminal, en la carpeta principal:
```bash
npm install
npm run dev                 # http://localhost:5173
```
El frontend usa `http://localhost:4000/api` por defecto. Para otra dirección, crea `.env` con `VITE_API_URL=https://tu-api.onrender.com/api`.

## 4. Probar
```bash
cd backend && npm run test:smoke     # 39 comprobaciones de la API (guárdalas como evidencia)
```
Para la PWA instalable: `npm run build` y `npm run preview` (http://localhost:4173); el service worker solo se activa en la versión compilada.

## 5. Publicar
**API en Render** (reemplaza a la API anterior): New → Web Service → tu repositorio.
- Root Directory: `backend` · Build Command: `npm install` · Start Command: `npm start`
- Environment: `DATABASE_URL`, `JWT_SECRET`, `TZ_NEGOCIO=America/Lima` y
  `CORS_ORIGINS=https://TU-PROYECTO.web.app,https://TU-PROYECTO.firebaseapp.com`

**Frontend en Firebase Hosting:**
```bash
echo VITE_API_URL=https://TU-API.onrender.com/api > .env
npm run build
firebase login && firebase init hosting   # carpeta pública: dist · SPA: No · no sobrescribir dist/index.html
firebase deploy
```
El plan gratis de Render "duerme" la API: la primera petición puede tardar hasta 1 minuto (la app muestra un aviso).

## Seguridad
- Las credenciales de Neon viven solo en `backend/.env` (nunca en el navegador ni en GitHub: ya está en `.gitignore`).
- Las contraseñas se guardan cifradas (bcrypt); la sesión usa tokens JWT con vencimiento.
- El vendedor no puede ver precios de compra ni ganancias, ni crear productos, compras o cancelar ventas.
- Copias de seguridad (RNF-08): Neon guarda el historial de cambios y permite restaurar a un momento anterior desde su panel (*Branches / Restore*).
