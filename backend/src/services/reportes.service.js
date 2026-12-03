const env = require('../config/env');
const { query } = require('../config/db');
const { badRequest } = require('../utils/errors');

const HOY = '(now() AT TIME ZONE $1)::date';

async function dashboard(usuario) {
  const [ventas, gan, prod] = await Promise.all([
    query(`SELECT COUNT(*) AS num_ventas, COALESCE(SUM(total), 0) AS total FROM ventas
           WHERE estado = 'completada' AND (fecha AT TIME ZONE $1)::date = ${HOY}`, [env.tz]),
    usuario.rol === 'admin'
      ? query(`SELECT COALESCE(SUM((d.precio_unitario - d.costo_unitario) * d.cantidad), 0) AS ganancia
               FROM detalle_ventas d JOIN ventas v ON v.id = d.venta_id
               WHERE v.estado = 'completada' AND (v.fecha AT TIME ZONE $1)::date = ${HOY}`, [env.tz])
      : Promise.resolve(null),
    query(`SELECT COUNT(*) FILTER (WHERE activo) AS activos,
                  COUNT(*) FILTER (WHERE activo AND stock <= stock_minimo) AS stock_bajo,
                  COUNT(*) FILTER (WHERE activo AND perecible AND fecha_vencimiento <= ${HOY} + 30) AS por_vencer
           FROM productos`, [env.tz]),
  ]);
  return {
    ventas_hoy: ventas.rows[0].num_ventas,
    total_hoy: ventas.rows[0].total,
    ganancia_hoy: gan ? gan.rows[0].ganancia : null, // el vendedor no ve ganancias
    productos_activos: prod.rows[0].activos,
    stock_bajo: prod.rows[0].stock_bajo,
    por_vencer: prod.rows[0].por_vencer,
  };
}

// RF-12: ventas por día, semana o mes
async function ventasResumen({ agrupar = 'dia', desde, hasta }) {
  const unidad = { dia: 'day', semana: 'week', mes: 'month' }[agrupar];
  if (!unidad) throw badRequest('Agrupa por "dia", "semana" o "mes".');
  const atras = { dia: 29, semana: 83, mes: 364 }[agrupar];
  const sql = `
    SELECT to_char(date_trunc($2, v.fecha AT TIME ZONE $1), 'YYYY-MM-DD') AS periodo,
           COUNT(DISTINCT v.id) AS num_ventas,
           SUM(d.subtotal) AS total,
           SUM((d.precio_unitario - d.costo_unitario) * d.cantidad) AS ganancia
    FROM ventas v JOIN detalle_ventas d ON d.venta_id = v.id
    WHERE v.estado = 'completada'
      AND (v.fecha AT TIME ZONE $1)::date BETWEEN COALESCE($3::date, ${HOY} - $5::int) AND COALESCE($4::date, ${HOY})
    GROUP BY 1 ORDER BY 1`;
  return (await query(sql, [env.tz, unidad, desde || null, hasta || null, atras])).rows;
}

// Objetivo 3: productos más vendidos
async function masVendidos({ dias = 30, limite = 10 }) {
  const sql = `
    SELECT p.id, p.codigo, p.nombre, SUM(d.cantidad) AS unidades, SUM(d.subtotal) AS ingresos
    FROM detalle_ventas d
    JOIN ventas v ON v.id = d.venta_id AND v.estado = 'completada'
    JOIN productos p ON p.id = d.producto_id
    WHERE (v.fecha AT TIME ZONE $1)::date >= ${HOY} - $2::int
    GROUP BY p.id ORDER BY unidades DESC, ingresos DESC LIMIT $3`;
  return (await query(sql, [env.tz, Number(dias) || 30, Math.min(Number(limite) || 10, 100)])).rows;
}

// Objetivo 3: qué hay que comprar (stock en el mínimo o menos), priorizando lo que más se vende
async function reposicion() {
  const sql = `
    SELECT p.id, p.codigo, p.nombre, p.stock, p.stock_minimo, pr.nombre AS proveedor,
           COALESCE(s.vendidos, 0) AS vendidos_30d,
           GREATEST(p.stock_minimo * 2 - p.stock, 1) AS sugerido
    FROM productos p
    LEFT JOIN proveedores pr ON pr.id = p.proveedor_id
    LEFT JOIN (
      SELECT d.producto_id, SUM(d.cantidad) AS vendidos
      FROM detalle_ventas d JOIN ventas v ON v.id = d.venta_id AND v.estado = 'completada'
      WHERE (v.fecha AT TIME ZONE $1)::date >= ${HOY} - 30
      GROUP BY d.producto_id) s ON s.producto_id = p.id
    WHERE p.activo AND p.stock <= p.stock_minimo
    ORDER BY vendidos_30d DESC, p.stock ASC LIMIT 100`;
  return (await query(sql, [env.tz])).rows;
}

async function inventario() {
  return (await query(`
    SELECT c.nombre AS categoria, COUNT(p.id) AS productos, COALESCE(SUM(p.stock), 0) AS unidades,
           COALESCE(SUM(p.stock * p.precio_compra), 0) AS valor_costo,
           COALESCE(SUM(p.stock * p.precio_venta), 0) AS valor_venta
    FROM categorias c LEFT JOIN productos p ON p.categoria_id = c.id AND p.activo
    GROUP BY c.id ORDER BY c.nombre`)).rows;
}

// Reporte de movimientos de productos
async function movimientos({ producto_id, tipo, limite = 100 }) {
  return (await query(`
    SELECT m.id, m.fecha, m.tipo, m.cantidad, m.stock_resultante, m.referencia_id,
           p.codigo, p.nombre AS producto, u.nombre AS usuario
    FROM movimientos_inventario m
    JOIN productos p ON p.id = m.producto_id
    LEFT JOIN usuarios u ON u.id = m.usuario_id
    WHERE ($1::int IS NULL OR m.producto_id = $1) AND ($2::text IS NULL OR m.tipo = $2)
    ORDER BY m.fecha DESC, m.id DESC LIMIT $3`,
  [producto_id || null, tipo || null, Math.min(Number(limite) || 100, 500)])).rows;
}

module.exports = { dashboard, ventasResumen, masVendidos, reposicion, inventario, movimientos };
