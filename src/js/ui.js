// Ayudas de interfaz compartidas
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = n => 'S/ ' + Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtDate = d => (d ? new Date(String(d).length === 10 ? d + 'T00:00:00' : d).toLocaleDateString('es-PE') : '—');
export const fmtDateTime = d => new Date(d).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
export const hoyISO = () => new Date().toLocaleDateString('en-CA'); // AAAA-MM-DD en la hora local
export const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const diasHasta = f => Math.ceil((new Date(f + 'T00:00:00') - new Date(hoyISO() + 'T00:00:00')) / 86400000);

export function toast(msg, tipo = 'ok') {
  let box = $('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + (tipo === 'ok' ? '' : tipo);
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.remove(), tipo === 'error' ? 6000 : 3500);
}

export function openModal(title, html, { wide = false } = {}) {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><h3>${esc(title)}</h3>${html}</div>`;
  const close = () => { back.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  back.addEventListener('mousedown', e => { if (e.target === back) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(back);
  return { el: back.firstElementChild, close };
}

export function confirmDialog(msg, { okText = 'Aceptar', danger = false } = {}) {
  return new Promise(resolve => {
    const { el, close } = openModal('Confirmar', `<p>${esc(msg)}</p>
      <div class="actions"><button class="btn" data-n>Cancelar</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-y>${esc(okText)}</button></div>`);
    el.querySelector('[data-n]').onclick = () => { close(); resolve(false); };
    el.querySelector('[data-y]').onclick = () => { close(); resolve(true); };
  });
}

export const loading = el => { el.innerHTML = '<div class="loading"><span class="spinner"></span> Cargando…</div>'; };
export function errorBox(el, err, retry) {
  el.innerHTML = `<div class="errorbox"><p>${esc(err.message || 'No se pudo cargar la información.')}</p>${retry ? '<button class="btn btn-primary" id="reintentar">Reintentar</button>' : ''}</div>`;
  if (retry) el.querySelector('#reintentar').onclick = retry;
}
export const table = (heads, rows, vacio = 'No hay datos para mostrar.') => rows.length
  ? `<div class="table-wrap"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
  : `<div class="empty">${esc(vacio)}</div>`;
