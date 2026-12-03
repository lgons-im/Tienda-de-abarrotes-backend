import { api } from '../api.js';
import { saveSession } from '../auth.js';
import { $ } from '../ui.js';

export function loginView(root, onOk) {
  root.innerHTML = `
    <div class="login-wrap">
      <form class="login-card" id="f" novalidate>
        <img src="/icons/icon-192.png" alt="Abarrotes">
        <h1>Abarrotes</h1>
        <p class="muted">Inicia sesión para continuar</p>
        <div class="field"><label for="email">Correo</label><input id="email" type="email" autocomplete="username" required autofocus></div>
        <div class="field"><label for="password">Contraseña</label><input id="password" type="password" autocomplete="current-password" required></div>
        <div class="form-error" id="err"></div>
        <button class="btn btn-primary" id="go" type="submit">Entrar</button>
        <p class="muted" id="hint"></p>
      </form>
    </div>`;
  $('#f').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('#email').value.trim(), password = $('#password').value;
    $('#err').textContent = '';
    if (!email || !password) { $('#err').textContent = 'Escribe tu correo y tu contraseña.'; return; }
    $('#go').disabled = true; $('#go').textContent = 'Entrando…';
    const t = setTimeout(() => { $('#hint').textContent = 'El servidor puede tardar hasta 1 minuto en despertar la primera vez.'; }, 4000);
    try {
      saveSession(await api('/auth/login', { method: 'POST', body: { email, password }, auth: false }));
      onOk();
    } catch (err) {
      $('#err').textContent = err.message;
      $('#go').disabled = false; $('#go').textContent = 'Entrar';
    } finally { clearTimeout(t); }
  });
}
