import { api, qs } from '../api.js';
import { $, esc, money, fmtDate, fmtDateTime, table, toast } from '../ui.js';

const TIPO = { venta: 'Venta', compra: 'Compra', cancelacion: 'Cancelación', ajuste: 'Ajuste' };

export async function reportesView(root) {
  root.innerHTML = `<div class="page-head"><h2>Reportes</h2></div>
    <div class="card"><div class="page-head" style="margin:0"><h3>Ventas</h3>
      <div class="tabs" id="tabs"><button data-g="dia" class="on">Por día</button><button data-g="semana">Por semana</button><button data-g="mes">Por mes</button></div></div>
      <div id="ventas"></div></div>
    <div class="grid grid-2"><div class="card"><h3>Productos más vendidos (30 días)</h3><div id="top"></div></div>
      <div class="card"><h3>Reposición sugerida</h3><p class="muted">Productos en su stock mínimo o menos, primero los que más se venden.</p><div id="repo"></div></div></div>
    <div class="card"><h3>Inventario por categoría</h3><div id="inv"></div></div>
    <div class="card"><h3>Últimos movimientos de productos</h3><div id="mov"></div></div>`;

  async function ventas(g) {
    const r = await api('/reportes/ventas' + qs({ agrupar: g }));
    const max = Math.max(1, ...r.map(x => x.total));
    const etiqueta = p => g === 'mes' ? p.slice(0, 7) : p.slice(5);
    $('#ventas').innerHTML = r.length ? `<div class="bars">${r.map(x => `<div class="bar" title="${esc(x.periodo)}: ${money(x.total)}"><i style="height:${Math.max(2, x.total / max * 100)}%"></i>${etiqueta(x.periodo)}</div>`).join('')}</div>` +
      table(['Periodo', 'Ventas', 'Total vendido', 'Ganancia estimada'], r.slice().reverse().map(x => `<tr><td>${fmtDate(x.periodo)}</td><td>${x.num_ventas}</td><td>${money(x.total)}</td><td>${money(x.ganancia)}</td></tr>`))
      : '<div class="empty">Aún no hay ventas en este periodo.</div>';
  }
  $('#tabs').onclick = e => {
    const b = e.target.closest('[data-g]'); if (!b) return;
    [...$('#tabs').children].forEach(x => x.classList.toggle('on', x === b));
    ventas(b.dataset.g).catch(err => toast(err.message, 'error'));
  };

  const [top, repo, inv, mov] = await Promise.all([api('/reportes/mas-vendidos'), api('/reportes/reposicion'), api('/reportes/inventario'), api('/reportes/movimientos?limite=40'), ventas('dia')]);
  $('#top').innerHTML = table(['Producto', 'Unidades', 'Ingresos'], top.map(p => `<tr><td>${esc(p.nombre)}</td><td>${p.unidades}</td><td>${money(p.ingresos)}</td></tr>`), 'Todavía no hay ventas.');
  $('#repo').innerHTML = table(['Producto', 'Stock', 'Vendidos 30d', 'Comprar'], repo.map(p => `<tr><td>${esc(p.nombre)}<div class="muted">${esc(p.proveedor || 'Sin proveedor')}</div></td><td><span class="badge b-warn">${p.stock}</span></td><td>${p.vendidos_30d}</td><td><strong>${p.sugerido}</strong></td></tr>`), 'No hace falta reponer nada por ahora.');
  const tot = inv.reduce((a, c) => ({ u: a.u + c.unidades, c: a.c + c.valor_costo, v: a.v + c.valor_venta }), { u: 0, c: 0, v: 0 });
  $('#inv').innerHTML = table(['Categoría', 'Productos', 'Unidades', 'Valor a costo', 'Valor a precio de venta'], [...inv.map(c => `<tr><td>${esc(c.categoria)}</td><td>${c.productos}</td><td>${c.unidades}</td><td>${money(c.valor_costo)}</td><td>${money(c.valor_venta)}</td></tr>`),
    `<tr><td><strong>Total</strong></td><td></td><td><strong>${tot.u}</strong></td><td><strong>${money(tot.c)}</strong></td><td><strong>${money(tot.v)}</strong></td></tr>`]);
  $('#mov').innerHTML = table(['Fecha', 'Producto', 'Tipo', 'Cantidad', 'Stock resultante', 'Usuario'], mov.map(m => `<tr><td>${fmtDateTime(m.fecha)}</td><td>${esc(m.producto)}</td>
    <td><span class="badge ${m.cantidad > 0 ? 'b-ok' : 'b-warn'}">${TIPO[m.tipo]}</span></td><td>${m.cantidad > 0 ? '+' : ''}${m.cantidad}</td><td>${m.stock_resultante}</td><td>${esc(m.usuario || '—')}</td></tr>`), 'Sin movimientos.');
}
