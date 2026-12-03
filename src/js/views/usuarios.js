import { api } from '../api.js';
import { getUser } from '../auth.js';
import { $, esc, table, toast, openModal, fmtDate } from '../ui.js';

// Cambiar la contraseña propia (botón de la cabecera)
export function passwordModal() {
  const { el, close } = openModal('Cambiar contraseña', `<form id="pf" novalidate>
    <div style="margin-bottom:10px"><label>Contraseña actual</label><input name="a" type="password" autocomplete="current-password"></div>
    <div><label>Contraseña nueva (mínimo 8 caracteres)</label><input name="n" type="password" autocomplete="new-password"></div>
    <div class="form-error" id="e"></div><div class="actions"><button type="button" class="btn" id="c">Cancelar</button><button class="btn btn-primary" type="submit">Guardar</button></div></form>`);
  $('#c', el).onclick = close;
  $('#pf', el).onsubmit = async ev => {
    ev.preventDefault();
    try { await api('/auth/cambiar-password', { method: 'POST', body: { actual: ev.target.a.value, nueva: ev.target.n.value } }); close(); toast('Contraseña actualizada.'); }
    catch (err) { $('#e', el).textContent = err.message; }
  };
}

// RN-10: solo el administrador gestiona usuarios y roles
export async function usuariosView(root) {
  root.innerHTML = `<div class="page-head"><h2>Usuarios</h2><button class="btn btn-primary" id="nuevo">+ Nuevo usuario</button></div><div class="card" id="lista"></div>`;
  let datos = [];
  async function cargar() {
    datos = await api('/usuarios');
    $('#lista').innerHTML = table(['Nombre', 'Correo', 'Rol', 'Estado', 'Creado', ''], datos.map(u => `
      <tr class="${u.activo ? '' : 'inactive'}"><td>${esc(u.nombre)}</td><td>${esc(u.email)}</td><td><span class="badge b-gray">${u.rol}</span></td>
      <td><span class="badge ${u.activo ? 'b-ok' : 'b-bad'}">${u.activo ? 'Activo' : 'Inactivo'}</span></td><td>${fmtDate(u.creado_en)}</td>
      <td class="right"><button class="btn btn-sm" data-e="${u.id}">Editar</button></td></tr>`));
  }
  function form(u) {
    const yo = getUser()?.id === u?.id;
    const { el, close } = openModal(u ? 'Editar usuario' : 'Nuevo usuario', `<form id="uf" novalidate><div class="form-grid">
      <div><label>Nombre *</label><input name="nombre" value="${esc(u?.nombre || '')}" maxlength="100"></div>
      ${u ? `<div><label>Correo</label><input value="${esc(u.email)}" disabled></div>` : '<div><label>Correo *</label><input name="email" type="email" autocomplete="off"></div>'}
      <div><label>Rol *</label><select name="rol"><option value="vendedor" ${u?.rol === 'vendedor' ? 'selected' : ''}>Vendedor (cobra y consulta)</option><option value="admin" ${u?.rol === 'admin' ? 'selected' : ''}>Administrador (todo)</option></select></div>
      <div><label>${u ? 'Nueva contraseña (opcional)' : 'Contraseña * (mínimo 8)'}</label><input name="password" type="password" autocomplete="new-password"></div>
      ${u ? `<div class="full"><label class="check"><input type="checkbox" name="activo" ${u.activo ? 'checked' : ''} ${yo ? 'disabled' : ''}> Usuario activo</label></div>` : ''}
      </div><div class="form-error" id="e"></div><div class="actions"><button type="button" class="btn" id="c">Cancelar</button><button class="btn btn-primary" type="submit">Guardar</button></div></form>`);
    $('#c', el).onclick = close;
    $('#uf', el).onsubmit = async ev => {
      ev.preventDefault();
      const f = ev.target.elements;
      const body = { nombre: f.nombre.value.trim(), rol: f.rol.value, password: f.password.value || undefined };
      if (u) body.activo = yo ? true : f.activo.checked; else body.email = f.email.value.trim();
      if (!body.nombre || (!u && (!body.email || !body.password))) { $('#e', el).textContent = 'Completa los campos marcados con *.'; return; }
      try { await api(u ? `/usuarios/${u.id}` : '/usuarios', { method: u ? 'PUT' : 'POST', body }); close(); toast('Usuario guardado.'); await cargar(); }
      catch (err) { $('#e', el).textContent = err.message; }
    };
  }
  $('#nuevo').onclick = () => form(null);
  $('#lista').onclick = e => { const b = e.target.closest('[data-e]'); if (b) form(datos.find(u => u.id === +b.dataset.e)); };
  await cargar();
}
