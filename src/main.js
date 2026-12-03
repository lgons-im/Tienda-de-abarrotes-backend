import './css/styles.css';
import { bindInstallButton } from './pwa.js';
import { $, $$, esc, toast, loading, errorBox } from './js/ui.js';
import { getToken, getUser, isAdmin, clearSession } from './js/auth.js';
import { loginView } from './js/views/login.js';
import { dashboardView } from './js/views/dashboard.js';
import { productosView } from './js/views/productos.js';
import { posView } from './js/views/pos.js';
import { historialView } from './js/views/historial.js';
import { comprasView } from './js/views/compras.js';
import { catalogoView } from './js/views/catalogo.js';
import { reportesView } from './js/views/reportes.js';
import { usuariosView } from './js/views/usuarios.js';
import { passwordModal } from './js/views/usuarios.js';

const app = $('#app');

const proveedoresView = r => catalogoView(r, {
  titulo: 'Proveedores', endpoint: '/proveedores', singular: 'proveedor',
  campos: [
    { id: 'nombre', label: 'Nombre', required: true },
    { id: 'ruc', label: 'RUC' }, { id: 'telefono', label: 'Teléfono' },
    { id: 'email', label: 'Correo', type: 'email' }, { id: 'direccion', label: 'Dirección', full: true },
  ],
});
const categoriasView = r => catalogoView(r, {
  titulo: 'Categorías', endpoint: '/categorias', singular: 'categoría',
  campos: [{ id: 'nombre', label: 'Nombre', required: true }, { id: 'descripcion', label: 'Descripción', full: true }],
});

// ruta -> pantalla (admin: true = solo administrador, RN-10)
const rutas = {
  '#/dashboard': { texto: 'Inicio', view: dashboardView },
  '#/vender': { texto: 'Vender', view: posView },
  '#/historial': { texto: 'Ventas', view: historialView },
  '#/productos': { texto: 'Productos', view: productosView },
  '#/compras': { texto: 'Compras', view: comprasView, admin: true },
  '#/proveedores': { texto: 'Proveedores', view: proveedoresView, admin: true },
  '#/categorias': { texto: 'Categorías', view: categoriasView, admin: true },
  '#/reportes': { texto: 'Reportes', view: reportesView, admin: true },
  '#/usuarios': { texto: 'Usuarios', view: usuariosView, admin: true },
};

function dibujarLayout() {
  if ($('#view')) return;
  const u = getUser();
  const links = Object.entries(rutas).filter(([, r]) => !r.admin || isAdmin())
    .map(([h, r]) => `<a href="${h}" data-h="${h}">${r.texto}</a>`).join('');
  app.innerHTML = `
    <header class="header">
      <div class="header-top">
        <div class="brand"><img src="/icons/icon-192.png" alt=""> Abarrotes</div>
        <div class="user-box">
          <button class="btn btn-sm btn-primary hidden" id="btnInstalar" type="button">Instalar aplicación</button>
          <span>${esc(u?.nombre)} <span class="rol">${esc(u?.rol)}</span></span>
          <button class="btn btn-sm" id="btnClave" type="button">Contraseña</button>
          <button class="btn btn-sm" id="btnSalir" type="button">Cerrar sesión</button>
        </div>
      </div>
      <nav class="nav">${links}</nav>
    </header>
    <main id="view"></main>`;
  bindInstallButton($('#btnInstalar'));
  $('#btnSalir').onclick = () => { clearSession(); app.innerHTML = ''; location.hash = '#/login'; };
  $('#btnClave').onclick = passwordModal;
}

async function navegar() {
  const hash = location.hash || '#/dashboard';
  if (!getToken()) {
    if (hash !== '#/login') { location.hash = '#/login'; return; }
    app.innerHTML = '';
    return loginView(app, () => { location.hash = '#/dashboard'; });
  }
  if (hash === '#/login') { location.hash = '#/dashboard'; return; }
  const ruta = rutas[hash];
  if (!ruta) { location.hash = '#/dashboard'; return; }
  if (ruta.admin && !isAdmin()) { toast('Esta sección es solo para el administrador.', 'error'); location.hash = '#/dashboard'; return; }

  dibujarLayout();
  $$('.nav a').forEach(a => a.classList.toggle('active', a.dataset.h === hash));
  const root = $('#view');
  loading(root);
  try { await ruta.view(root); } catch (e) { errorBox(root, e, navegar); }
}

window.addEventListener('hashchange', navegar);
navegar();
