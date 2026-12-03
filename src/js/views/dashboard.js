import { api } from '../api.js';
import { esc, money, fmtDate, table, diasHasta } from '../ui.js';
import { isAdmin } from '../auth.js';

// RF-15: pantalla inicial con lo más importante del negocio
export async function dashboardView(root) {
  const [d, bajo, vence] = await Promise.all([
    api('/reportes/dashboard'), api('/productos/alertas/stock-bajo'), api('/productos/alertas/por-vencer?dias=30'),
  ]);
  const admin = isAdmin();
  root.innerHTML = `
    <div class="page-head"><h2>Inicio</h2><a class="btn btn-primary" href="#/vender">Nueva venta</a></div>
    <div class="grid grid-4" style="margin-bottom:16px">
      <div class="card stat ok"><div class="muted">Ventas de hoy</div><div class="n">${money(d.total_hoy)}</div><div class="muted">${d.ventas_hoy} venta(s)</div></div>
      ${admin ? `<div class="card stat"><div class="muted">Ganancia estimada de hoy</div><div class="n">${money(d.ganancia_hoy)}</div></div>` : ''}
      <div class="card stat"><div class="muted">Productos activos</div><div class="n">${d.productos_activos}</div></div>
      <div class="card stat ${d.stock_bajo ? 'warn' : ''}"><div class="muted">Stock bajo</div><div class="n">${d.stock_bajo}</div></div>
      <div class="card stat ${d.por_vencer ? 'bad' : ''}"><div class="muted">Por vencer (30 días)</div><div class="n">${d.por_vencer}</div></div>
    </div>
    <div class="grid grid-2">
      <div class="card"><h3>Productos por acabarse</h3>${table(['Producto', 'Stock', 'Mínimo'],
        bajo.slice(0, 8).map(p => `<tr><td>${esc(p.nombre)}<div class="muted">${esc(p.codigo)}</div></td>
          <td><span class="badge ${p.stock === 0 ? 'b-bad' : 'b-warn'}">${p.stock}</span></td><td>${p.stock_minimo}</td></tr>`),
        'Todo en orden: no hay productos por acabarse.')}</div>
      <div class="card"><h3>Próximos a vencer</h3>${table(['Producto', 'Vence', 'Stock'],
        vence.slice(0, 8).map(p => { const n = diasHasta(p.fecha_vencimiento);
          return `<tr><td>${esc(p.nombre)}</td><td><span class="badge ${n < 0 ? 'b-bad' : 'b-warn'}">${fmtDate(p.fecha_vencimiento)}</span>
          <div class="muted">${n < 0 ? 'Vencido' : n === 0 ? 'Vence hoy' : `en ${n} día(s)`}</div></td><td>${p.stock}</td></tr>`; }),
        'No hay productos próximos a vencer.')}</div>
    </div>`;
}
