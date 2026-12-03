import { api, qs } from '../api.js';
import { $, esc, money, table, toast, openModal, debounce } from '../ui.js';

// Carrito en memoria (se conserva mientras no recargues la página)
const carrito = new Map();

export async function posView(root) {
  root.innerHTML = `
    <div class="page-head"><h2>Nueva venta</h2></div>
    <div class="pos">
      <div class="card">
        <label for="buscar">Buscar producto (nombre o código) — Enter para agregar</label>
        <input id="buscar" type="search" autocomplete="off" placeholder="Escribe o escanea el código…" autofocus>
        <div class="pos-results" id="resultados"></div>
      </div>
      <div class="card"><h3>Detalle de la venta</h3><div id="carrito"></div></div>
    </div>`;

  let encontrados = [];
  const buscar = debounce(async () => {
    const q = $('#buscar').value.trim();
    if (!q) { encontrados = []; return pintarResultados(); }
    try { encontrados = await api('/productos' + qs({ q, limit: 12 })); pintarResultados(); } catch (e) { toast(e.message, 'error'); }
  }, 250);

  function pintarResultados() {
    $('#resultados').innerHTML = encontrados.length ? encontrados.map(p => `
      <button class="pos-item" data-id="${p.id}" ${p.stock === 0 ? 'disabled' : ''}>
        ${p.imagen ? `<img class="thumb" src="${esc(p.imagen)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '<span class="thumb"></span>'}
        <span class="info"><strong>${esc(p.nombre)}</strong><br><span class="muted">${esc(p.codigo)} · Stock: ${p.stock}${p.stock === 0 ? ' (agotado)' : ''}</span></span>
        <strong>${money(p.precio_final)}</strong>
      </button>`).join('') : ($('#buscar').value ? '<div class="empty">Sin resultados.</div>' : '');
  }

  function agregar(p) {
    const actual = carrito.get(p.id);
    const cantidad = (actual?.cantidad || 0) + 1;
    if (cantidad > p.stock) return toast(`Solo quedan ${p.stock} unidad(es) de "${p.nombre}".`, 'error');
    carrito.set(p.id, { id: p.id, nombre: p.nombre, codigo: p.codigo, precio: p.precio_final, stock: p.stock, cantidad });
    $('#buscar').value = ''; encontrados = []; pintarResultados(); pintarCarrito(); $('#buscar').focus();
  }

  $('#buscar').addEventListener('input', buscar);
  $('#buscar').addEventListener('keydown', async e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const q = $('#buscar').value.trim().toLowerCase();
    if (!q) return;
    try {
      const lista = await api('/productos' + qs({ q, limit: 12 }));
      const exacto = lista.find(p => p.codigo.toLowerCase() === q) || (lista.length === 1 ? lista[0] : null);
      if (!exacto) return toast(lista.length ? 'Hay varios resultados: elige uno de la lista.' : 'No se encontró ese producto.', 'error');
      if (exacto.stock === 0) return toast(`"${exacto.nombre}" está agotado.`, 'error');
      agregar(exacto);
    } catch (err) { toast(err.message, 'error'); }
  });
  $('#resultados').addEventListener('click', e => {
    const b = e.target.closest('[data-id]');
    if (b) agregar(encontrados.find(p => p.id === +b.dataset.id));
  });

  function pintarCarrito() {
    const lineas = [...carrito.values()];
    const total = lineas.reduce((s, l) => s + Math.round(l.precio * l.cantidad * 100) / 100, 0);
    $('#carrito').innerHTML = (lineas.length ? table(['Producto', 'Precio', 'Cant.', 'Subtotal', ''], lineas.map(l => `
      <tr><td>${esc(l.nombre)}<div class="muted">${esc(l.codigo)}</div></td><td>${money(l.precio)}</td>
        <td><div class="qty"><button data-dec="${l.id}">−</button><input type="number" min="1" max="${l.stock}" value="${l.cantidad}" data-qty="${l.id}"><button data-inc="${l.id}">+</button></div></td>
        <td>${money(l.precio * l.cantidad)}</td><td><button class="btn btn-sm" data-del="${l.id}" title="Quitar">✕</button></td></tr>`))
      : '<div class="empty">Busca un producto para empezar.</div>') + `
      <div class="total-box"><span>Total</span><span>${money(total)}</span></div>
      <button class="btn btn-ok" id="cobrar" style="width:100%;padding:12px" ${lineas.length ? '' : 'disabled'}>Cobrar venta</button>
      ${lineas.length ? '<button class="btn" id="vaciar" style="width:100%;margin-top:8px">Vaciar</button>' : ''}`;
  }

  const fijar = (id, n) => {
    const l = carrito.get(id); if (!l) return;
    if (n > l.stock) { toast(`Solo hay ${l.stock} unidad(es) disponibles.`, 'error'); n = l.stock; }
    if (n < 1) carrito.delete(id); else l.cantidad = n;
    pintarCarrito();
  };
  $('#carrito').addEventListener('click', async e => {
    const t = e.target;
    if (t.dataset.inc) fijar(+t.dataset.inc, carrito.get(+t.dataset.inc).cantidad + 1);
    if (t.dataset.dec) fijar(+t.dataset.dec, carrito.get(+t.dataset.dec).cantidad - 1);
    if (t.dataset.del) { carrito.delete(+t.dataset.del); pintarCarrito(); }
    if (t.id === 'vaciar') { carrito.clear(); pintarCarrito(); }
    if (t.id === 'cobrar') {
      t.disabled = true; t.textContent = 'Procesando…';
      try {
        const v = await api('/ventas', { method: 'POST', body: { items: [...carrito.values()].map(l => ({ producto_id: l.id, cantidad: l.cantidad })) } });
        carrito.clear(); pintarCarrito();
        const { el, close } = openModal('Venta registrada', `
          <p>Venta <strong>N.º ${v.id}</strong> por <strong>${money(v.total)}</strong>.</p>
          ${v.alertas.length ? `<div class="errorbox" style="text-align:left;margin:10px 0"><strong>Aviso de stock bajo:</strong><ul>${v.alertas.map(a => `<li>${esc(a.nombre)}: quedan ${a.stock}</li>`).join('')}</ul></div>` : ''}
          <div class="actions"><button class="btn btn-primary" id="ok">Nueva venta</button></div>`);
        $('#ok', el).onclick = () => { close(); $('#buscar')?.focus(); };
      } catch (err) { toast(err.message, 'error'); pintarCarrito(); }
    }
  });
  $('#carrito').addEventListener('change', e => { if (e.target.dataset.qty) fijar(+e.target.dataset.qty, parseInt(e.target.value, 10) || 1); });
  pintarCarrito();
}
