// Importa los productos de tu API anterior (Render) a Neon: npm run db:import-render
// Los datos que esa API no tenía (stock, precio de compra) se rellenan con valores
// de partida que debes revisar: stock 20, stock mínimo 5 y precio de compra = 80 % del precio de venta.
const { pool } = require('../src/config/db');

const URL_API = process.env.RENDER_API_URL || 'https://productos-1-m810.onrender.com/api/productos';
const nombreCategoria = c => {
  const t = String(c || 'general').trim().toLowerCase();
  const mapa = { lacteos: 'Lácteos' };
  return mapa[t] || t.charAt(0).toUpperCase() + t.slice(1);
};

(async () => {
  console.log('Descargando productos de', URL_API, '(si Render estaba dormido, puede tardar hasta 1 minuto)...');
  const res = await fetch(URL_API);
  if (!res.ok) throw new Error(`La API respondió con estado ${res.status}`);
  const lista = await res.json();
  let nuevos = 0, repetidos = 0;
  for (const p of lista) {
    const cat = nombreCategoria(p.categoria);
    await pool.query('INSERT INTO categorias (nombre) VALUES ($1) ON CONFLICT (nombre) DO NOTHING', [cat]);
    const precio = Number(p.precio) || 0;
    const r = await pool.query(
      `INSERT INTO productos (codigo, nombre, categoria_id, precio_compra, precio_venta, stock, stock_minimo, imagen, descripcion)
       VALUES ($1,$2,(SELECT id FROM categorias WHERE nombre = $3),$4,$5,20,5,$6,$7)
       ON CONFLICT (codigo) DO NOTHING RETURNING id`,
      [String(p.codigo || `IMP-${p.id}`), p.nombre, cat, Math.round(precio * 80) / 100, precio, p.img || null, p.presentacion || null]);
    if (r.rowCount) {
      nuevos++;
      await pool.query(`INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_resultante) VALUES ($1,'ajuste',20,20)`, [r.rows[0].id]);
    } else repetidos++;
  }
  console.log(`Importación lista: ${nuevos} productos nuevos, ${repetidos} que ya existían.`);
  await pool.end();
})().catch(e => { console.error('Error en la importación:', e.message); process.exit(1); });
