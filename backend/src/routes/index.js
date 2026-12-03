const express = require('express');
const rateLimit = require('express-rate-limit');
const { authRequired, requireRole } = require('../middleware/auth');
const catalogo = require('../controllers/catalogo.controller');
const catalogoService = require('../services/catalogo.service');
const auth = require('../controllers/auth.controller');
const usuarios = require('../controllers/usuarios.controller');
const productos = require('../controllers/productos.controller');
const ventas = require('../controllers/ventas.controller');
const compras = require('../controllers/compras.controller');
const reportes = require('../controllers/reportes.controller');

const admin = requireRole('admin');
const router = express.Router();

router.get('/health', (_req, res) => res.json({ ok: true, servicio: 'abarrotes-api' }));

// ---- Autenticación (RF-01)
const limitarLogin = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Demasiados intentos. Espera unos minutos e inténtalo otra vez.' } });
router.post('/auth/login', limitarLogin, auth.login);
router.get('/auth/me', authRequired, auth.perfil);
router.post('/auth/cambiar-password', authRequired, auth.cambiarPassword);

// Todo lo de abajo necesita sesión
router.use(authRequired);

// ---- Usuarios (solo admin)
router.get('/usuarios', admin, usuarios.listar);
router.post('/usuarios', admin, usuarios.crear);
router.put('/usuarios/:id', admin, usuarios.actualizar);

// ---- Categorías (RF-03) y proveedores (RF-04)
const cat = catalogo(catalogoService({ table: 'categorias', orderBy: 'nombre', label: 'La categoría' }), {
  nombre: { label: 'Nombre', type: 'string', required: true, max: 60 },
  descripcion: { label: 'Descripción', type: 'string', max: 300 },
});
router.get('/categorias', cat.listar);
router.post('/categorias', admin, cat.crear);
router.put('/categorias/:id', admin, cat.actualizar);
router.delete('/categorias/:id', admin, cat.eliminar);

const prov = catalogo(catalogoService({ table: 'proveedores', orderBy: 'nombre', label: 'El proveedor' }), {
  nombre: { label: 'Nombre', type: 'string', required: true, max: 120 },
  ruc: { label: 'RUC', type: 'string', max: 11 },
  telefono: { label: 'Teléfono', type: 'string', max: 20 },
  email: { label: 'Correo', type: 'email', max: 120 },
  direccion: { label: 'Dirección', type: 'string', max: 200 },
});
router.get('/proveedores', admin, prov.listar);
router.post('/proveedores', admin, prov.crear);
router.put('/proveedores/:id', admin, prov.actualizar);
router.delete('/proveedores/:id', admin, prov.eliminar);

// ---- Productos (RF-02, RF-07, RF-10, RF-11)
router.get('/productos/alertas/stock-bajo', productos.stockBajo);
router.get('/productos/alertas/por-vencer', productos.porVencer);
router.get('/productos', productos.listar);
router.get('/productos/:id', productos.obtener);
router.post('/productos', admin, productos.crear);
router.put('/productos/:id', admin, productos.actualizar);
router.patch('/productos/:id/estado', admin, productos.estado);

// ---- Ventas (RF-08, RF-09, RF-13, RF-14)
router.post('/ventas', ventas.crear);
router.get('/ventas', ventas.listar);
router.get('/ventas/:id', ventas.obtener);
router.post('/ventas/:id/cancelar', admin, ventas.cancelar);

// ---- Compras (RF-05, RF-06)
router.get('/compras', admin, compras.listar);
router.get('/compras/:id', admin, compras.obtener);
router.post('/compras', admin, compras.crear);

// ---- Reportes (RF-12, RF-15)
router.get('/reportes/dashboard', reportes.dashboard);
router.get('/reportes/ventas', admin, reportes.ventas);
router.get('/reportes/mas-vendidos', admin, reportes.masVendidos);
router.get('/reportes/reposicion', admin, reportes.reposicion);
router.get('/reportes/inventario', admin, reportes.inventario);
router.get('/reportes/movimientos', admin, reportes.movimientos);

module.exports = router;
