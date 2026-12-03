const env = require('../config/env');
const { query, tx } = require('../config/db');
const { notFound, badRequest } = require('../utils/errors');

const SELECT = `
  SELECT p.id, p.codigo, p.nombre, p.categoria_id, c.nombre AS categoria,
         p.proveedor_id, pr.nombre AS proveedor,
         p.precio_compra, p.precio_venta, p.descuento,
         ROUND(p.precio_venta * (1 - p.descuento / 100), 2) AS precio_final,
         p.stock, p.stock_minimo, (p.stock <= p.stock_minimo) AS stock_bajo,
         p.perecible, p.fecha_vencimiento, p.imagen, p.descripcion, p.activo
  FROM productos p
  JOIN categorias c ON c.id = p.categoria_id
  LEFT JOIN proveedores pr ON pr.id = p.proveedor_id`;

// RF-07: buscar por nombre o por código
async function listar({ q, categoria_id, incluirInactivos, limit }) {
  const where = [];
  const params = [];
  if (!incluirInactivos) where.push('p.activo');
  if (q) { params.push(`%${q}%`); where.push(`(p.nombre ILIKE $${params.length} OR p.codigo ILIKE $${params.length})`); }
  if (categoria_id) { params.push(categoria_id); where.push(`p.categoria_id = $${params.length}`); }
  params.push(Math.min(Number(limit) || 500, 1000));
  const sql = `${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY p.nombre LIMIT $${params.length}`;
  return (await query(sql, params)).rows;
}

async function obtener(id) {
  const { rows: [p] } = await query(`${SELECT} WHERE p.id = $1`, [id]);
  if (!p) throw notFound('El producto no existe.');
  return p;
}

async function validarRelaciones(c, d) {
  const { rowCount } = await c.query('SELECT 1 FROM categorias WHERE id = $1', [d.categoria_id]);
  if (!rowCount) throw badRequest('La categoría seleccionada no existe.');
  if (d.proveedor_id) {
    const r = await c.query('SELECT 1 FROM proveedores WHERE id = $1', [d.proveedor_id]);
    if (!r.rowCount) throw badRequest('El proveedor seleccionado no existe.');
  }
}

function reglasNegocio(d) {
  // RN-08: si es perecible, la fecha de vencimiento es obligatoria
  if (d.perecible && !d.fecha_vencimiento) throw badRequest('Un producto perecible necesita su fecha de vencimiento.');
  if (!d.perecible) d.fecha_vencimiento = null;
}

const COLS = ['codigo', 'nombre', 'categoria_id', 'proveedor_id', 'precio_compra', 'precio_venta', 'stock', 'stock_minimo',
  'perecible', 'fecha_vencimiento', 'descuento', 'imagen', 'descripcion'];
const vals = d => COLS.map(c => d[c] ?? null);

async function crear(d, usuarioId) {
  reglasNegocio(d);
  const id = await tx(async c => {
    await validarRelaciones(c, d);
    const { rows: [p] } = await c.query(
      `INSERT INTO productos (${COLS.join(',')}) VALUES (${COLS.map((_, i) => `$${i + 1}`).join(',')}) RETURNING id`, vals(d));
    if (d.stock > 0) {
      await c.query(`INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, usuario_id)
                     VALUES ($1, 'ajuste', $2, $2, $3)`, [p.id, d.stock, usuarioId]);
    }
    return p.id;
  });
  return obtener(id);
}

async function actualizar(id, d, usuarioId) {
  reglasNegocio(d);
  await tx(async c => {
    const { rows: [actual] } = await c.query('SELECT stock FROM productos WHERE id = $1 FOR UPDATE', [id]);
    if (!actual) throw notFound('El producto no existe.');
    await validarRelaciones(c, d);
    await c.query(
      `UPDATE productos SET ${COLS.map((col, i) => `${col} = $${i + 1}`).join(', ')}, actualizado_en = now() WHERE id = $${COLS.length + 1}`,
      [...vals(d), id]);
    if (d.stock !== actual.stock) {
      await c.query(`INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, usuario_id)
                     VALUES ($1, 'ajuste', $2, $3, $4)`, [id, d.stock - actual.stock, d.stock, usuarioId]);
    }
  });
  return obtener(id);
}

async function cambiarEstado(id, activo) {
  const { rowCount } = await query('UPDATE productos SET activo = $1, actualizado_en = now() WHERE id = $2', [activo, id]);
  if (!rowCount) throw notFound('El producto no existe.');
  return obtener(id);
}

// RN-06 / RF-10: productos con stock en el mínimo o por debajo
async function stockBajo() {
  return (await query(`${SELECT} WHERE p.activo AND p.stock <= p.stock_minimo ORDER BY (p.stock - p.stock_minimo), p.nombre`)).rows;
}

// RF-11: productos que vencen pronto (o ya vencieron)
async function porVencer(dias = 30) {
  const sql = `SELECT x.*, (x.fecha_vencimiento::date - (now() AT TIME ZONE $1)::date) AS dias_restantes
               FROM (${SELECT} WHERE p.activo AND p.perecible) x
               WHERE x.fecha_vencimiento::date <= (now() AT TIME ZONE $1)::date + $2::int
               ORDER BY x.fecha_vencimiento`;
  return (await query(sql, [env.tz, dias])).rows;
}

module.exports = { listar, obtener, crear, actualizar, cambiarEstado, stockBajo, porVencer };
