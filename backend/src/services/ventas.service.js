const env = require('../config/env');
const { query, tx } = require('../config/db');
const { notFound, conflict, badRequest, forbidden } = require('../utils/errors');
const { toInt } = require('../utils/validate');

const round2 = n => Math.round(n * 100) / 100;

// Junta líneas repetidas y revisa cantidades
function normalizarItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw badRequest('Agrega al menos un producto a la venta.');
  if (items.length > 100) throw badRequest('Una venta no puede tener más de 100 líneas.');
  const mapa = new Map();
  for (const it of items) {
    const id = toInt(it?.producto_id, 'producto');
    const cant = Number(it?.cantidad);
    if (!Number.isInteger(cant) || cant < 1 || cant > 10000) throw badRequest('Las cantidades deben ser números enteros mayores a 0.');
    mapa.set(id, (mapa.get(id) || 0) + cant);
  }
  return [...mapa].map(([producto_id, cantidad]) => ({ producto_id, cantidad })).sort((a, b) => a.producto_id - b.producto_id);
}

// RN-03, RN-04, RN-05, RF-08, RF-09
async function crear(usuario, body) {
  const items = normalizarItems(body?.items);
  const alertas = [];
  const ventaId = await tx(async c => {
    const { rows: [v] } = await c.query('INSERT INTO ventas (usuario_id) VALUES ($1) RETURNING id', [usuario.id]);
    let total = 0;
    for (const it of items) {
      const { rows: [p] } = await c.query(
        `SELECT id, nombre, stock, stock_minimo, activo, precio_compra, precio_venta, descuento
         FROM productos WHERE id = $1 FOR UPDATE`, [it.producto_id]);
      if (!p) throw notFound(`El producto con id ${it.producto_id} no existe.`);
      if (!p.activo) throw conflict(`El producto "${p.nombre}" está desactivado y no se puede vender.`);
      if (p.stock < it.cantidad) {
        throw conflict(`No hay stock suficiente de "${p.nombre}": disponible ${p.stock}, solicitado ${it.cantidad}.`); // RN-05
      }
      const precio = round2(p.precio_venta * (1 - p.descuento / 100));
      const subtotal = round2(precio * it.cantidad);
      const nuevoStock = p.stock - it.cantidad;
      await c.query(
        `INSERT INTO detalle_ventas (venta_id, producto_id, cantidad, precio_unitario, costo_unitario, subtotal)
         VALUES ($1,$2,$3,$4,$5,$6)`, [v.id, p.id, it.cantidad, precio, p.precio_compra, subtotal]);
      await c.query('UPDATE productos SET stock = $1, actualizado_en = now() WHERE id = $2', [nuevoStock, p.id]); // RN-04
      await c.query(
        `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, referencia_id, usuario_id)
         VALUES ($1, 'venta', $2, $3, $4, $5)`, [p.id, -it.cantidad, nuevoStock, v.id, usuario.id]);
      if (nuevoStock <= p.stock_minimo) alertas.push({ id: p.id, nombre: p.nombre, stock: nuevoStock, stock_minimo: p.stock_minimo });
      total += subtotal;
    }
    await c.query('UPDATE ventas SET total = $1 WHERE id = $2', [round2(total), v.id]);
    return v.id;
  });
  return { ...(await obtener(ventaId, usuario)), alertas };
}

// RF-13: historial de ventas (por defecto, las de hoy)
async function listar({ desde, hasta, estado }, usuario) {
  const sql = `
    SELECT v.id, v.fecha, v.total, v.estado, v.motivo_cancelacion, u.nombre AS vendedor,
           (SELECT COALESCE(SUM(d.cantidad), 0) FROM detalle_ventas d WHERE d.venta_id = v.id) AS unidades
    FROM ventas v JOIN usuarios u ON u.id = v.usuario_id
    WHERE (v.fecha AT TIME ZONE $1)::date BETWEEN COALESCE($2::date, (now() AT TIME ZONE $1)::date)
                                              AND COALESCE($3::date, (now() AT TIME ZONE $1)::date)
      AND ($4::int IS NULL OR v.usuario_id = $4)
      AND ($5::text IS NULL OR v.estado = $5)
    ORDER BY v.fecha DESC, v.id DESC LIMIT 500`;
  const soloPropias = usuario.rol === 'vendedor' ? usuario.id : null; // el vendedor ve solo lo suyo
  return (await query(sql, [env.tz, desde || null, hasta || null, soloPropias, estado || null])).rows;
}

async function obtener(id, usuario) {
  const { rows: [v] } = await query(
    `SELECT v.*, u.nombre AS vendedor FROM ventas v JOIN usuarios u ON u.id = v.usuario_id WHERE v.id = $1`, [id]);
  if (!v) throw notFound('La venta no existe.');
  if (usuario.rol === 'vendedor' && v.usuario_id !== usuario.id) throw forbidden('Solo puedes ver tus propias ventas.');
  const { rows: detalle } = await query(
    `SELECT d.producto_id, p.codigo, p.nombre, d.cantidad, d.precio_unitario, d.subtotal
     FROM detalle_ventas d JOIN productos p ON p.id = d.producto_id WHERE d.venta_id = $1 ORDER BY d.id`, [id]);
  return { ...v, detalle };
}

// RN-09, RF-14: cancelar devuelve el stock y deja el historial
async function cancelar(id, usuario, motivo) {
  await tx(async c => {
    const { rows: [v] } = await c.query('SELECT id, estado FROM ventas WHERE id = $1 FOR UPDATE', [id]);
    if (!v) throw notFound('La venta no existe.');
    if (v.estado === 'cancelada') throw conflict('Esta venta ya fue cancelada.');
    const { rows: detalle } = await c.query('SELECT producto_id, cantidad FROM detalle_ventas WHERE venta_id = $1 ORDER BY producto_id', [id]);
    for (const d of detalle) {
      const { rows: [p] } = await c.query(
        'UPDATE productos SET stock = stock + $1, actualizado_en = now() WHERE id = $2 RETURNING stock', [d.cantidad, d.producto_id]);
      await c.query(
        `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, referencia_id, usuario_id)
         VALUES ($1, 'cancelacion', $2, $3, $4, $5)`, [d.producto_id, d.cantidad, p.stock, id, usuario.id]);
    }
    await c.query(
      `UPDATE ventas SET estado = 'cancelada', motivo_cancelacion = $1, cancelada_por = $2, cancelada_en = now() WHERE id = $3`,
      [motivo, usuario.id, id]);
  });
  return obtener(id, usuario);
}

module.exports = { crear, listar, obtener, cancelar };
