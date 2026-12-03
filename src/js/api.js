import { getToken, clearSession } from './auth.js';
import { toast } from './ui.js';

export const API_URL = (import.meta.env.VITE_API_URL || 'https://productos-5.onrender.com/api').replace(/\/$/, '');

export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth && getToken()) headers.Authorization = 'Bearer ' + getToken();

  const aviso = setTimeout(() => toast('Esperar la API DESPIERTA ZZz', 'info'), 6000);
  let res;
  try {
    res = await fetch(API_URL + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('No se pudo conectar con el servidor. Revisa tu internet o inténtalo de nuevo en unos segundos.');
  } finally { clearTimeout(aviso); }

  let data = null;
  try { data = await res.json(); } catch { /* respuesta sin cuerpo */ }
  if (res.status === 401 && auth) {
    clearSession();
    location.hash = '#/login';
    throw new Error(data?.error || 'Tu sesión venció. Inicia sesión otra vez.');
  }
  if (!res.ok) throw new Error(data?.error || 'Ocurrió un error inesperado.');
  return data;
}

export const qs = obj => {
  const p = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => { if (v !== '' && v !== null && v !== undefined) p.set(k, v); });
  const s = p.toString();
  return s ? '?' + s : '';
};