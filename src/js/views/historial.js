import { api, qs } from '../api.js';
import { isAdmin } from '../auth.js';
import { $, esc, money, fmtDateTime, table, toast, openModal, hoyISO } from '../ui.js';

export async function historialView(root) {
  const admin = isAdmin();
  root.innerHTML = `
    <div class="page-head"><h2>Historial de ventas</h2></div>
    <div class="card toolbar">
      <div><label>Desde</label><input id="d" type="date" value="${hoyISO()}"></div>
      <div><label>Hasta</label><input id="h" type="date" value="${hoyISO()}"></div>
      <div><label>Estado</label><select id="e"><option value="">Todas</option><option value="completada">Completadas</option><option value="cancelada">Canceladas</option></select></div>
      <button class="btn btn-primary" id="ver" style="margin-top:20px">Buscar</button>
    </div>
    <div class="card" id="lista"></div>`;
  let ventas = [];
  async function cargar() {
    ventas = await api('/ventas' + qs({ desde: $('#d').value, hasta: $('#h').value, estado: $('#e').value }));
    const suma = ventas.filter(v => v.estado === 'completada').reduce((s, v) => s + v.total, 0);
    $('#lista').innerHTML = `<p><strong>${ventas.length}</strong> venta(s) · Total cobrado: <strong>${money(suma)}</strong></p>` +
      table(['N.º', 'Fecha', 'Vendedor', 'Unidades', 'Total', 'Estado', ''], ventas.map(v => `
        <tr class="${v.estado === 'cancelada' ? 'inactive' : ''}"><td>${v.id}</td><td>${fmtDateTime(v.fecha)}</td><td>${esc(v.vendedor)}</td><td>${v.unidades}</td><td>${money(v.total)}</td>
          <td><span class="badge ${v.estado === 'completada' ? 'b-ok' : 'b-bad'}">${v.estado}</span></td>
          <td class="right"><button class="btn btn-sm" data-ver="${v.id}">Ver detalle</button></td></tr>`), 'No hay ventas en ese rango.');
  }
  $('#ver').onclick = () => cargar().catch(e => toast(e.message, 'error'));
  $('#e').onchange = $('#ver').onclick;

  $('#lista').addEventListener('click', async e => {
    const b = e.target.closest('[data-ver]'); if (!b) return;
    try {
      const v = await api('/ventas/' + b.dataset.ver);
      const { el, close } = openModal(`Venta N.º ${v.id}`, `
        <p class="muted">${fmtDateTime(v.fecha)} · Vendedor: ${esc(v.vendedor)}</p>
        ${table(['Producto', 'Cant.', 'Precio', 'Subtotal'], v.detalle.map(d => `<tr><td>${esc(d.nombre)}<div class="muted">${esc(d.codigo)}</div></td><td>${d.cantidad}</td><td>${money(d.precio_unitario)}</td><td>${money(d.subtotal)}</td></tr>`))}
        <p class="right"><strong>Total: ${money(v.total)}</strong></p>
        ${v.estado === 'cancelada' ? `<div class="errorbox">Venta cancelada. Motivo: ${esc(v.motivo_cancelacion)}</div>` : ''}
        ${admin && v.estado === 'completada' ? `<div class="form-error" id="ce"></div><label>Motivo para cancelar</label><input id="motivo" maxlength="200" placeholder="Ej. Venta registrada por error">` : ''}
        <div class="actions"><button class="btn" id="cerrar">Cerrar</button>${admin && v.estado === 'completada' ? '<button class="btn btn-danger" id="cancelar">Cancelar venta</button>' : ''}</div>`, { wide: true });
      $('#cerrar', el).onclick = close;
      $('#cancelar', el)?.addEventListener('click', async () => {
        try {
          await api(`/ventas/${v.id}/cancelar`, { method: 'POST', body: { motivo: $('#motivo', el).value.trim() } });
          close(); toast('Venta cancelada. El stock volvió al inventario.'); await cargar();
        } catch (err) { $('#ce', el).textContent = err.message; }
      });
    } catch (err) { toast(err.message, 'error'); }
  });
  await cargar();
}
