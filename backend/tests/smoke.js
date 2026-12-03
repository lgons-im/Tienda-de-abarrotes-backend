// Prueba de humo de la API: npm run test:smoke
// Funciona contra la API local o la publicada:  API_URL=https://tu-api.onrender.com/api npm run test:smoke
const API = (process.env.API_URL || 'http://localhost:4000/api').replace(/\/$/, '');
const ADMIN = { email: process.env.ADMIN_EMAIL || 'admin@abarrotes.com', password: process.env.ADMIN_PASSWORD || 'Admin123!' };

let ok = 0, fail = 0;
const check = (nombre, cond, extra = '') => {
  if (cond) { ok++; console.log('  ✔', nombre); } else { fail++; console.log('  ✘', nombre, extra); }
};
async function http(method, path, body, token) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null; try { data = await res.json(); } catch {}
  return { status: res.status, data };
}

(async () => {
  const sufijo = Date.now().toString().slice(-7);
  console.log(`\nProbando ${API}\n`);

  console.log('Sesión y permisos');
  check('La API responde', (await http('GET', '/health')).status === 200);
  check('Contraseña incorrecta -> 401', (await http('POST', '/auth/login', { email: ADMIN.email, password: 'mala' })).status === 401);
  check('Sin sesión no se accede a productos -> 401', (await http('GET', '/productos')).status === 401);
  const login = await http('POST', '/auth/login', ADMIN);
  check('Administrador inicia sesión', login.status === 200 && !!login.data?.token, JSON.stringify(login.data));
  const A = login.data?.token;
  if (!A) { console.log('\nNo se pudo iniciar sesión como administrador. Revisa ADMIN_EMAIL / ADMIN_PASSWORD.'); process.exit(1); }

  const emailV = `vend${sufijo}@prueba.com`;
  const nuevoV = await http('POST', '/usuarios', { nombre: 'Vendedor Prueba', email: emailV, password: 'Clave12345', rol: 'vendedor' }, A);
  check('Admin crea un vendedor', nuevoV.status === 201, JSON.stringify(nuevoV.data));
  const V = (await http('POST', '/auth/login', { email: emailV, password: 'Clave12345' })).data?.token;
  check('Vendedor inicia sesión', !!V);

  console.log('\nProductos (RN-01, RN-02, RN-08)');
  const cat = await http('POST', '/categorias', { nombre: 'Prueba ' + sufijo }, A);
  check('Se crea una categoría', cat.status === 201, JSON.stringify(cat.data));
  const base = { codigo: 'T' + sufijo, nombre: 'Producto de prueba', categoria_id: cat.data?.id, precio_compra: 2, precio_venta: 3.5, stock: 10, stock_minimo: 3, descuento: 0 };
  check('Perecible sin fecha de vencimiento -> 400', (await http('POST', '/productos', { ...base, codigo: 'X' + sufijo, perecible: true }, A)).status === 400);
  check('Precio negativo -> 400', (await http('POST', '/productos', { ...base, codigo: 'Y' + sufijo, precio_venta: -1 }, A)).status === 400);
  const prod = await http('POST', '/productos', base, A);
  check('Se crea un producto', prod.status === 201 && prod.data?.stock === 10, JSON.stringify(prod.data));
  const pid = prod.data?.id;
  check('Código repetido -> 409', (await http('POST', '/productos', base, A)).status === 409);
  check('Vendedor no puede crear productos -> 403', (await http('POST', '/productos', { ...base, codigo: 'Z' + sufijo }, V)).status === 403);
  const lv = await http('GET', '/productos?q=' + base.codigo, null, V);
  check('Vendedor busca por código y no ve el precio de compra', lv.status === 200 && lv.data.length === 1 && !('precio_compra' in lv.data[0]));

  console.log('\nVentas (RN-03, RN-04, RN-05, RN-06, RN-09)');
  const v1 = await http('POST', '/ventas', { items: [{ producto_id: pid, cantidad: 4 }] }, V);
  check('Vendedor registra una venta de 4 unidades', v1.status === 201 && v1.data?.total === 14, JSON.stringify(v1.data));
  check('El stock bajó a 6 (RN-04)', (await http('GET', '/productos/' + pid, null, A)).data?.stock === 6);
  const v2 = await http('POST', '/ventas', { items: [{ producto_id: pid, cantidad: 20 }] }, V);
  check('No deja vender más de lo disponible -> 409 (RN-05)', v2.status === 409 && /stock/i.test(v2.data?.error || ''), JSON.stringify(v2.data));
  const v3 = await http('POST', '/ventas', { items: [{ producto_id: pid, cantidad: 3 }] }, V);
  check('Al llegar al mínimo, la venta avisa (RN-06)', v3.status === 201 && v3.data?.alertas?.length === 1);
  const sb = await http('GET', '/productos/alertas/stock-bajo', null, V);
  check('El producto aparece en stock bajo', sb.data?.some(p => p.id === pid));
  check('Vendedor no puede cancelar -> 403', (await http('POST', `/ventas/${v1.data?.id}/cancelar`, { motivo: 'prueba' }, V)).status === 403);
  const c1 = await http('POST', `/ventas/${v1.data?.id}/cancelar`, { motivo: 'Venta equivocada' }, A);
  check('Admin cancela la venta', c1.status === 200 && c1.data?.estado === 'cancelada', JSON.stringify(c1.data));
  check('Al cancelar, el stock se devuelve (RN-09)', (await http('GET', '/productos/' + pid, null, A)).data?.stock === 7);
  check('Cancelar dos veces -> 409', (await http('POST', `/ventas/${v1.data?.id}/cancelar`, { motivo: 'otra vez' }, A)).status === 409);
  const hist = await http('GET', '/ventas', null, V);
  check('El vendedor ve el historial de sus ventas (RF-13)', hist.status === 200 && hist.data.some(x => x.id === v1.data?.id));

  console.log('\nCompras (RN-07)');
  const co = await http('POST', '/compras', { items: [{ producto_id: pid, cantidad: 10, precio_compra: 2.2 }] }, A);
  check('Admin registra una compra de 10 unidades', co.status === 201 && co.data?.total === 22, JSON.stringify(co.data));
  check('La compra sumó al stock (7 + 10 = 17)', (await http('GET', '/productos/' + pid, null, A)).data?.stock === 17);
  check('Vendedor no puede registrar compras -> 403', (await http('POST', '/compras', { items: [] }, V)).status === 403);

  console.log('\nReportes (RF-12, RF-15)');
  const dash = await http('GET', '/reportes/dashboard', null, A);
  check('Panel inicial', dash.status === 200 && dash.data.ventas_hoy >= 1 && dash.data.ganancia_hoy !== null, JSON.stringify(dash.data));
  check('El vendedor no ve ganancias', (await http('GET', '/reportes/dashboard', null, V)).data?.ganancia_hoy === null);
  for (const g of ['dia', 'semana', 'mes']) {
    const r = await http('GET', '/reportes/ventas?agrupar=' + g, null, A);
    check(`Ventas por ${g}`, r.status === 200 && r.data.length >= 1, JSON.stringify(r.data));
  }
  check('Más vendidos', (await http('GET', '/reportes/mas-vendidos', null, A)).status === 200);
  check('Reposición sugerida', (await http('GET', '/reportes/reposicion', null, A)).status === 200);
  check('Inventario valorizado', (await http('GET', '/reportes/inventario', null, A)).status === 200);
  const mv = await http('GET', `/reportes/movimientos?producto_id=${pid}`, null, A);
  check('Movimientos del producto (ajuste, venta, cancelación, compra)', ['ajuste', 'venta', 'cancelacion', 'compra'].every(t => mv.data?.some(m => m.tipo === t)));
  check('Vendedor no accede a reportes -> 403', (await http('GET', '/reportes/ventas', null, V)).status === 403);
  check('Por vencer responde', (await http('GET', '/productos/alertas/por-vencer?dias=30', null, A)).status === 200);

  console.log('\nLimpieza');
  await http('PATCH', `/productos/${pid}/estado`, { activo: false }, A);
  check('Producto desactivado ya no se vende (409)', (await http('POST', '/ventas', { items: [{ producto_id: pid, cantidad: 1 }] }, V)).status === 409);
  const uid = (await http('GET', '/usuarios', null, A)).data?.find(u => u.email === emailV)?.id;
  await http('PUT', '/usuarios/' + uid, { nombre: 'Vendedor Prueba', rol: 'vendedor', activo: false }, A);
  check('Usuario de prueba desactivado ya no entra', (await http('POST', '/auth/login', { email: emailV, password: 'Clave12345' })).status === 401);

  console.log(`\nResultado: ${ok} correctas, ${fail} con error.\n`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('La prueba se detuvo:', e.message); process.exit(1); });
