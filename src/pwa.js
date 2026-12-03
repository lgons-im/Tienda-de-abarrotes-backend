// PWA: registro del service worker + botón "Instalar aplicación"
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js').catch(e => console.error('Error al registrar el Service Worker:', e));
  });
}

let deferredPrompt = null;
let boton = null;
const mostrar = () => { if (boton && deferredPrompt) boton.classList.remove('hidden'); };

window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; mostrar(); });
window.addEventListener('appinstalled', () => { deferredPrompt = null; boton?.classList.add('hidden'); });

// El botón vive en la cabecera, que se dibuja después de iniciar sesión
export function bindInstallButton(btn) {
  boton = btn;
  btn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    btn.classList.add('hidden');
  });
  mostrar();
}
