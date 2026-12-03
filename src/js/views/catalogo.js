import { api } from '../api.js';
import { $, esc, table, toast, openModal, confirmDialog } from '../ui.js';

// Pantalla genérica para tablas sencillas (categorías y proveedores)
export async function catalogoView(root, { titulo, endpoint, singular, campos }) {
  root.innerHTML = `<div class="page-head"><h2>${esc(titulo)}</h2><button class="btn btn-primary" id="nuevo">+ Nueva ${esc(singular)}</button></div><div class="card" id="lista"></div>`;
  let datos = [];
  async function cargar() {
    datos = await api(endpoint);
    $('#lista').innerHTML = table([...campos.map(c => c.label), ''], datos.map(r => `
      <tr>${campos.map(c => `<td>${esc(r[c.id] ?? '—')}</td>`).join('')}
      <td class="right" style="white-space:nowrap"><button class="btn btn-sm" data-e="${r.id}">Editar</button> <button class="btn btn-sm btn-danger" data-x="${r.id}">Eliminar</button></td></tr>`),
      `Todavía no hay registros.`);
  }
  function form(r) {
    const { el, close } = openModal(r ? `Editar ${singular}` : `Nueva ${singular}`, `
      <form id="cf" novalidate><div class="form-grid">${campos.map(c => `<div class="${c.full ? 'full' : ''}"><label>${esc(c.label)}${c.required ? ' *' : ''}</label>
        <input name="${c.id}" type="${c.type || 'text'}" value="${esc(r?.[c.id] ?? '')}"></div>`).join('')}</div>
      <div class="form-error" id="ferr"></div><div class="actions"><button type="button" class="btn" id="c">Cancelar</button><button class="btn btn-primary" type="submit">Guardar</button></div></form>`);
    $('#c', el).onclick = close;
    $('#cf', el).onsubmit = async e => {
      e.preventDefault();
      const body = {}; campos.forEach(c => { body[c.id] = e.target.elements[c.id].value.trim() || null; });
      const falta = campos.find(c => c.required && !body[c.id]);
      if (falta) { $('#ferr', el).textContent = `El campo "${falta.label}" es obligatorio.`; return; }
      try { await api(r ? `${endpoint}/${r.id}` : endpoint, { method: r ? 'PUT' : 'POST', body }); close(); toast('Guardado correctamente.'); await cargar(); }
      catch (err) { $('#ferr', el).textContent = err.message; }
    };
  }
  $('#nuevo').onclick = () => form(null);
  $('#lista').onclick = async e => {
    const ed = e.target.closest('[data-e]'), del = e.target.closest('[data-x]');
    if (ed) form(datos.find(r => r.id === +ed.dataset.e));
    if (del && await confirmDialog('¿Eliminar este registro?', { okText: 'Eliminar', danger: true })) {
      try { await api(`${endpoint}/${del.dataset.x}`, { method: 'DELETE' }); toast('Eliminado.'); await cargar(); }
      catch (err) { toast(err.message, 'error'); }
    }
  };
  await cargar();
}
