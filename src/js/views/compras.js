import { api } from '../api.js';
import { $, esc, money, fmtDateTime, table, toast, openModal } from '../ui.js';

// RF-05 y RF-06: registrar mercadería que llega y sumarla al stock
export async function comprasView(root) {
  const [provs, prods] = await Promise.all([api('/proveedores'), api('/productos?limit=1000')]);
  const lineas = [];
  root.innerHTML = `
    <div class="page-head"><h2>Compras de mercadería</h2></div>
    <div class="card"><h3>Nueva compra</h3>
      <div class="form-grid">
        <div><label>Proveedor</label><select id="prov"><option value="">— Sin proveedor —</option>${provs.map(p => `<option value="${p.id}">${esc(p.nombre)}</option>`).join('')}</select></div>
        <div><label>Nota</label><input id="nota" maxlength="300" placeholder="Ej. Factura F001-123"></div>
      </div>
      <div class="form-grid" style="margin-top:12px;align-items:end">
        <div class="full"><label>Producto</label><select id="prod"><option value="">Seleccionar…</option>${prods.map(p => `<option value="${p.id}" data-c="${p.precio_compra}">${esc(p.codigo)} · ${esc(p.nombre)} (stock ${p.stock})</option>`).join('')}</select></div>
        <div><label>Cantidad</label><input id="cant" type="number" min="1" step="1" value="1"></div>
        <div><label>Precio de compra (S/)</label><input id="pc" type="number" min="0" step="0.01"></div>
        <div><button class="btn" id="add" style="width:100%">Agregar a la compra</button></div>
      </div>
      <div id="lineas" style="margin-top:12px"></div><div class="form-error" id="err"></div>
      <div class="actions"><button class="btn btn-primary" id="guardar" disabled>Registrar compra</button></div>
    </div>
    <div class="card"><h3>Compras recientes</h3><div id="hist"></div></div>`;

  $('#prod').onchange = e => { $('#pc').value = e.target.selectedOptions[0]?.dataset.c ?? ''; };
  function pintar() {
    const total = lineas.reduce((s, l) => s + l.cantidad * l.precio_compra, 0);
    $('#lineas').innerHTML = lineas.length ? table(['Producto', 'Cant.', 'Precio', 'Subtotal', ''], lineas.map((l, i) => `
      <tr><td>${esc(l.nombre)}</td><td>${l.cantidad}</td><td>${money(l.precio_compra)}</td><td>${money(l.cantidad * l.precio_compra)}</td><td><button class="btn btn-sm" data-q="${i}">✕</button></td></tr>`)) +
      `<p class="right"><strong>Total: ${money(total)}</strong></p>` : '';
    $('#guardar').disabled = !lineas.length;
  }
  $('#add').onclick = () => {
    const id = +$('#prod').value, cantidad = parseInt($('#cant').value, 10), precio = parseFloat($('#pc').value);
    if (!id) return ($('#err').textContent = 'Elige un producto.');
    if (!(cantidad >= 1)) return ($('#err').textContent = 'La cantidad debe ser 1 o más.');
    if (!(precio >= 0)) return ($('#err').textContent = 'Escribe el precio de compra.');
    $('#err').textContent = '';
    lineas.push({ producto_id: id, nombre: $('#prod').selectedOptions[0].textContent, cantidad, precio_compra: precio });
    $('#prod').value = ''; $('#cant').value = 1; $('#pc').value = ''; pintar();
  };
  $('#lineas').onclick = e => { const b = e.target.closest('[data-q]'); if (b) { lineas.splice(+b.dataset.q, 1); pintar(); } };
  $('#guardar').onclick = async () => {
    $('#guardar').disabled = true;
    try {
      await api('/compras', { method: 'POST', body: { proveedor_id: +$('#prov').value || null, nota: $('#nota').value.trim() || null,
        items: lineas.map(l => ({ producto_id: l.producto_id, cantidad: l.cantidad, precio_compra: l.precio_compra })) } });
      toast('Compra registrada. El stock se actualizó.');
      await comprasView(root);
    } catch (err) { $('#err').textContent = err.message; $('#guardar').disabled = false; }
  };

  const hist = await api('/compras');
  $('#hist').innerHTML = table(['N.º', 'Fecha', 'Proveedor', 'Unidades', 'Total', ''], hist.map(c => `
    <tr><td>${c.id}</td><td>${fmtDateTime(c.fecha)}</td><td>${esc(c.proveedor || '—')}</td><td>${c.unidades}</td><td>${money(c.total)}</td>
    <td class="right"><button class="btn btn-sm" data-ver="${c.id}">Ver</button></td></tr>`), 'Todavía no hay compras registradas.');
  $('#hist').onclick = async e => {
    const b = e.target.closest('[data-ver]'); if (!b) return;
    try {
      const c = await api('/compras/' + b.dataset.ver);
      const { el, close } = openModal(`Compra N.º ${c.id}`, `<p class="muted">${fmtDateTime(c.fecha)} · ${esc(c.proveedor || 'Sin proveedor')}${c.nota ? ' · ' + esc(c.nota) : ''}</p>
        ${table(['Producto', 'Cant.', 'Precio', 'Subtotal'], c.detalle.map(d => `<tr><td>${esc(d.nombre)}</td><td>${d.cantidad}</td><td>${money(d.precio_compra)}</td><td>${money(d.subtotal)}</td></tr>`))}
        <p class="right"><strong>Total: ${money(c.total)}</strong></p><div class="actions"><button class="btn" id="x">Cerrar</button></div>`);
      $('#x', el).onclick = close;
    } catch (err) { toast(err.message, 'error'); }
  };
  pintar();
}
