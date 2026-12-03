const { query, tx } = require('../config/db');
const { notFound, badRequest } = require('../utils/errors');
const { toInt } = require('../utils/validate');

const round2 = n => Math.round(n * 100) / 100;

// RF-05, RF-06, RN-07: la compra suma las unidades al stock
async function crear(usuario, { proveedor_id, nota, items }) {
  if (!Array.isArray(items) || items.length === 0) throw badRequest('Agrega al menos un producto a la compra.');
  const lineas = items.map(it => {
    const cantidad = Number(it?.cantidad), precio = Number(it?.precio_compra);
    if (!Number.isInteger(cantidad) || cantidad < 1) throw badRequest('Las cantidades deben ser números enteros mayores a 0.');
    if (!Number.isFinite(precio) || precio < 0) throw badRequest('El precio de compra no puede ser negativo.');
    return { producto_id: toInt(it?.producto_id, 'producto'), cantidad, precio_compra: precio };
  }).sort((a, b) => a.producto_id - b.producto_id);

  const id = await tx(async c => {
    if (proveedor_id) {
      const r = await c.query('SELECT 1 FROM proveedores WHERE id = $1', [proveedor_id]);
      if (!r.rowCount) throw badRequest('El proveedor seleccionado no existe.');
    }
    const { rows: [co] } = await c.query(
      'INSERT INTO compras (proveedor_id, usuario_id, nota) VALUES ($1,$2,$3) RETURNING id', [proveedor_id || null, usuario.id, nota || null]);
    let total = 0;
    for (const l of lineas) {
      const { rows: [p] } = await c.query(
        `UPDATE productos SET stock = stock + $1, precio_compra = $2, actualizado_en = now()
         WHERE id = $3 RETURNING stock`, [l.cantidad, l.precio_compra, l.producto_id]);
      if (!p) throw notFound(`El producto con id ${l.producto_id} no existe.`);
      const subtotal = round2(l.cantidad * l.precio_compra);
      await c.query(
        `INSERT INTO detalle_compras (compra_id, producto_id, cantidad, precio_compra, subtotal) VALUES ($1,$2,$3,$4,$5)`,
        [co.id, l.producto_id, l.cantidad, l.precio_compra, subtotal]);
      await c.query(
        `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, referencia_id, usuario_id)
         VALUES ($1, 'compra', $2, $3, $4, $5)`, [l.producto_id, l.cantidad, p.stock, co.id, usuario.id]);
      total += subtotal;
    }
    await c.query('UPDATE compras SET total = $1 WHERE id = $2', [round2(total), co.id]);
    return co.id;
  });
  return obtener(id);
}

async function listar() {
  return (await query(
    `SELECT c.id, c.fecha, c.total, c.nota, pr.nombre AS proveedor, u.nombre AS usuario,
            (SELECT COALESCE(SUM(d.cantidad), 0) FROM detalle_compras d WHERE d.compra_id = c.id) AS unidades
     FROM compras c LEFT JOIN proveedores pr ON pr.id = c.proveedor_id JOIN usuarios u ON u.id = c.usuario_id
     ORDER BY c.fecha DESC, c.id DESC LIMIT 200`)).rows;
}

async function obtener(id) {
  const { rows: [c] } = await query(
    `SELECT c.*, pr.nombre AS proveedor, u.nombre AS usuario
     FROM compras c LEFT JOIN proveedores pr ON pr.id = c.proveedor_id JOIN usuarios u ON u.id = c.usuario_id WHERE c.id = $1`, [id]);
  if (!c) throw notFound('La compra no existe.');
  const { rows: detalle } = await query(
    `SELECT d.producto_id, p.codigo, p.nombre, d.cantidad, d.precio_compra, d.subtotal
     FROM detalle_compras d JOIN productos p ON p.id = d.producto_id WHERE d.compra_id = $1 ORDER BY d.id`, [id]);
  return { ...c, detalle };
}

module.exports = { crear, listar, obtener };
