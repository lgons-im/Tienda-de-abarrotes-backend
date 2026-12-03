// Carga datos de ejemplo: npm run db:seed  (es seguro repetirlo: no duplica)
const bcrypt = require('bcryptjs');
const { pool } = require('../src/config/db');

const ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL || 'admin@abarrotes.com').toLowerCase();
const ADMIN_PASS = process.env.SEED_ADMIN_PASSWORD || 'Admin123!';

const categorias = ['Abarrotes', 'Lácteos', 'Frutas', 'Limpieza', 'Bebidas'];
const proveedores = [
  ['Distribuidora Andina SAC', '20123456789', '964000111', 'ventas@andina.example', 'Av. Real 123, Huancayo'],
  ['Lácteos del Valle', '20987654321', '964000222', 'pedidos@valle.example', 'Jr. Lima 456, Huancayo'],
];
// codigo, nombre, categoria, compra, venta, stock, minimo, dias para vencer (null = no perecible)
const productos = [
  ['P001', 'Arroz superior 5 kg', 'Abarrotes', 15.0, 18.5, 40, 10, null],
  ['P002', 'Azúcar rubia 1 kg', 'Abarrotes', 3.2, 4.2, 60, 15, null],
  ['P003', 'Fideos spaghetti 500 g', 'Abarrotes', 2.1, 3.2, 80, 20, null],
  ['P004', 'Aceite vegetal 1 L', 'Abarrotes', 7.5, 9.9, 30, 10, null],
  ['P005', 'Leche entera 400 g', 'Lácteos', 3.4, 4.5, 50, 12, 120],
  ['P006', 'Yogurt natural 1 L', 'Lácteos', 5.5, 7.2, 8, 10, 10],
  ['P007', 'Queso fresco 250 g', 'Lácteos', 6.0, 8.5, 12, 5, 6],
  ['P008', 'Plátano de seda (kg)', 'Frutas', 2.0, 3.0, 25, 10, 4],
  ['P009', 'Manzana delicia (kg)', 'Frutas', 3.5, 5.0, 20, 8, 12],
  ['P010', 'Detergente 800 g', 'Limpieza', 8.0, 11.5, 18, 6, null],
  ['P011', 'Lejía 1 L', 'Limpieza', 2.5, 3.8, 4, 8, null],
  ['P012', 'Gaseosa 1.5 L', 'Bebidas', 4.5, 6.5, 36, 12, null],
  ['P013', 'Agua mineral 625 ml', 'Bebidas', 1.0, 1.8, 70, 20, null],
  ['P014', 'Galletas de soda (paquete)', 'Abarrotes', 0.9, 1.5, 90, 25, null],
];

(async () => {
  const q = (t, p) => pool.query(t, p);
  await q(`INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ($1,$2,$3,'admin') ON CONFLICT (email) DO NOTHING`,
    ['Administrador', ADMIN_EMAIL, await bcrypt.hash(ADMIN_PASS, 10)]);
  await q(`INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ($1,$2,$3,'vendedor') ON CONFLICT (email) DO NOTHING`,
    ['Vendedor de prueba', 'vendedor@abarrotes.com', await bcrypt.hash('Vendedor123!', 10)]);
  for (const c of categorias) await q('INSERT INTO categorias (nombre) VALUES ($1) ON CONFLICT (nombre) DO NOTHING', [c]);
  for (const p of proveedores) {
    await q(`INSERT INTO proveedores (nombre, ruc, telefono, email, direccion)
             SELECT $1::text,$2::text,$3::text,$4::text,$5::text WHERE NOT EXISTS (SELECT 1 FROM proveedores WHERE nombre = $1::text)`, p);
  }
  for (const [codigo, nombre, cat, compra, venta, stock, minimo, dias] of productos) {
    const r = await q(
      `INSERT INTO productos (codigo, nombre, categoria_id, precio_compra, precio_venta, stock, stock_minimo, perecible, fecha_vencimiento, proveedor_id)
       VALUES ($1,$2,(SELECT id FROM categorias WHERE nombre = $3),$4,$5,$6,$7,$8,
               CASE WHEN $9::int IS NULL THEN NULL ELSE CURRENT_DATE + $9::int END,
               (SELECT id FROM proveedores ORDER BY id LIMIT 1))
       ON CONFLICT (codigo) DO NOTHING RETURNING id`,
      [codigo, nombre, cat, compra, venta, stock, minimo, dias !== null, dias]);
    if (r.rowCount) await q(`INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_resultante) VALUES ($1,'ajuste',$2,$2)`, [r.rows[0].id, stock]);
  }
  console.log('Datos de ejemplo listos.');
  console.log(`  Administrador: ${ADMIN_EMAIL}  /  ${ADMIN_PASS}`);
  console.log('  Vendedor:      vendedor@abarrotes.com  /  Vendedor123!');
  console.log('  IMPORTANTE: cambia estas contraseñas antes de usar el sistema en serio.');
  await pool.end();
})().catch(e => { console.error('Error al cargar datos:', e.message); process.exit(1); });
