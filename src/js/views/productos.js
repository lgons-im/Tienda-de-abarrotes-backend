import { api, qs } from '../api.js';
import { isAdmin } from '../auth.js';
import { $, esc, money, fmtDate, table, toast, openModal, confirmDialog, debounce, diasHasta } from '../ui.js';

const stockBadge = p => p.stock === 0 ? '<span class="badge b-bad">Agotado</span>'
  : p.stock_bajo ? `<span class="badge b-warn">${p.stock} · bajo</span>` : `<span class="badge b-ok">${p.stock}</span>`;

function venceCell(p) {
  if (!p.perecible || !p.fecha_vencimiento) return '<span class="muted">—</span>';
  const n = diasHasta(p.fecha_vencimiento);
  return `<span class="badge ${n < 0 ? 'b-bad' : n <= 30 ? 'b-warn' : 'b-gray'}">${fmtDate(p.fecha_vencimiento)}</span>`;
}

export async function productosView(root) {
  const admin = isAdmin();
  const [cats, provs] = await Promise.all([api('/categorias'), admin ? api('/proveedores') : []]);
  root.innerHTML = `
    <div class="page-head"><h2>Productos</h2>${admin ? '<button class="btn btn-primary" id="nuevo">+ Nuevo producto</button>' : ''}</div>
    <div class="card toolbar">
      <input id="q" type="search" placeholder="Buscar por nombre o código…">
      <select id="cat"><option value="">Todas las categorías</option>${cats.map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}</select>
      ${admin ? '<label class="check"><input type="checkbox" id="inact"> Mostrar desactivados</label>' : ''}
    </div>
    <div class="card" id="lista"></div>`;

  let items = [];
  async function cargar() {
    items = await api('/productos' + qs({ q: $('#q').value.trim(), categoria_id: $('#cat').value, inactivos: admin && $('#inact').checked ? 1 : '' }));
    pintar();
  }
  function pintar() {
    const heads = ['Código', 'Producto', 'Categoría', 'Precio', ...(admin ? ['Compra'] : []), 'Stock', 'Vence', ...(admin ? [''] : [])];
    $('#lista').innerHTML = table(heads, items.map(p => `
      <tr class="${p.activo ? '' : 'inactive'}">
        <td>${esc(p.codigo)}</td>
        <td><div class="prod">${p.imagen ? `<img class="thumb" src="${esc(p.imagen)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '<span class="thumb"></span>'}
          <div>${esc(p.nombre)}${p.descripcion ? `<div class="muted">${esc(p.descripcion)}</div>` : ''}</div></div></td>
        <td>${esc(p.categoria)}</td>
        <td>${p.descuento > 0 ? `<span class="old">${money(p.precio_venta)}</span>` : ''}${money(p.precio_final)}</td>
        ${admin ? `<td>${money(p.precio_compra)}</td>` : ''}
        <td>${stockBadge(p)}</td><td>${venceCell(p)}</td>
        ${admin ? `<td class="right" style="white-space:nowrap"><button class="btn btn-sm" data-edit="${p.id}">Editar</button>
          <button class="btn btn-sm ${p.activo ? 'btn-danger' : 'btn-ok'}" data-estado="${p.id}">${p.activo ? 'Desactivar' : 'Activar'}</button></td>` : ''}
      </tr>`), 'No se encontraron productos.');
  }

  $('#q').addEventListener('input', debounce(() => cargar().catch(e => toast(e.message, 'error'))));
  $('#cat').addEventListener('change', () => cargar().catch(e => toast(e.message, 'error')));
  $('#inact')?.addEventListener('change', () => cargar().catch(e => toast(e.message, 'error')));
  $('#nuevo')?.addEventListener('click', () => formulario(null));
  $('#lista').addEventListener('click', async e => {
    const ed = e.target.closest('[data-edit]'), es = e.target.closest('[data-estado]');
    try {
      if (ed) formulario(items.find(p => p.id === +ed.dataset.edit));
      if (es) {
        const p = items.find(x => x.id === +es.dataset.estado);
        if (p.activo && !(await confirmDialog(`¿Desactivar "${p.nombre}"? Ya no aparecerá para vender, pero se conserva su historial.`, { okText: 'Desactivar', danger: true }))) return;
        await api(`/productos/${p.id}/estado`, { method: 'PATCH', body: { activo: !p.activo } });
        toast(p.activo ? 'Producto desactivado.' : 'Producto activado.');
        await cargar();
      }
    } catch (err) { toast(err.message, 'error'); }
  });

  function formulario(p) {
    const v = p || { perecible: false, descuento: 0, stock: 0, stock_minimo: 5, precio_compra: 0 };
    const { el, close } = openModal(p ? 'Editar producto' : 'Nuevo producto', `
      <form id="pf" novalidate><div class="form-grid">
        <div><label>Código *</label><input name="codigo" value="${esc(v.codigo)}" required maxlength="40"></div>
        <div><label>Nombre *</label><input name="nombre" value="${esc(v.nombre)}" required maxlength="120"></div>
        <div><label>Categoría *</label><select name="categoria_id" required><option value="">Seleccionar</option>
          ${cats.map(c => `<option value="${c.id}" ${c.id === v.categoria_id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></div>
        <div><label>Proveedor</label><select name="proveedor_id"><option value="">— Sin proveedor —</option>
          ${provs.map(c => `<option value="${c.id}" ${c.id === v.proveedor_id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></div>
        <div><label>Precio de compra (S/) *</label><input name="precio_compra" type="number" step="0.01" min="0" value="${v.precio_compra ?? 0}" required></div>
        <div><label>Precio de venta (S/) *</label><input name="precio_venta" type="number" step="0.01" min="0" value="${v.precio_venta ?? ''}" required></div>
        <div><label>Stock *</label><input name="stock" type="number" step="1" min="0" value="${v.stock}" required></div>
        <div><label>Stock mínimo (alerta) *</label><input name="stock_minimo" type="number" step="1" min="0" value="${v.stock_minimo}" required></div>
        <div><label>Descuento (%)</label><input name="descuento" type="number" step="0.01" min="0" max="100" value="${v.descuento}"></div>
        <div><label class="check" style="margin-top:26px"><input type="checkbox" name="perecible" ${v.perecible ? 'checked' : ''}> Tiene fecha de vencimiento</label></div>
        <div class="full" id="vbox"><label>Fecha de vencimiento *</label><input name="fecha_vencimiento" type="date" value="${esc(v.fecha_vencimiento || '')}"></div>
        <div class="full"><label>URL de la imagen</label><input name="imagen" type="url" placeholder="https://…" value="${esc(v.imagen || '')}"></div>
        <div class="full"><label>Descripción</label><input name="descripcion" maxlength="500" value="${esc(v.descripcion || '')}"></div>
      </div><div class="form-error" id="ferr"></div>
      <div class="actions"><button type="button" class="btn" id="cancelar">Cancelar</button><button class="btn btn-primary" id="guardar" type="submit">Guardar</button></div></form>`, { wide: true });

    const f = $('#pf', el);
    const sync = () => $('#vbox', el).classList.toggle('hidden', !f.perecible.checked);
    f.perecible.addEventListener('change', sync); sync();
    $('#cancelar', el).onclick = close;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const g = n => f.elements[n].value.trim();
      const body = {
        codigo: g('codigo'), nombre: g('nombre'), categoria_id: +g('categoria_id') || null, proveedor_id: +g('proveedor_id') || null,
        precio_compra: g('precio_compra'), precio_venta: g('precio_venta'), stock: g('stock'), stock_minimo: g('stock_minimo'),
        descuento: g('descuento') || 0, perecible: f.perecible.checked,
        fecha_vencimiento: f.perecible.checked ? g('fecha_vencimiento') : null, imagen: g('imagen') || null, descripcion: g('descripcion') || null,
      };
      if (!body.codigo || !body.nombre || !body.categoria_id || body.precio_venta === '') { $('#ferr', el).textContent = 'Completa los campos marcados con *.'; return; }
      $('#guardar', el).disabled = true;
      try {
        await api(p ? `/productos/${p.id}` : '/productos', { method: p ? 'PUT' : 'POST', body });
        close(); toast(p ? 'Producto actualizado.' : 'Producto creado correctamente.'); await cargar();
      } catch (err) { $('#ferr', el).textContent = err.message; $('#guardar', el).disabled = false; }
    });
  }

  await cargar();
}
