// Sesión guardada en el navegador (RF-01)
const K_TOKEN = 'abarrotes_token', K_USER = 'abarrotes_user';
export const getToken = () => localStorage.getItem(K_TOKEN);
export const getUser = () => { try { return JSON.parse(localStorage.getItem(K_USER)); } catch { return null; } };
export const isAdmin = () => getUser()?.rol === 'admin';
export function saveSession({ token, usuario }) { localStorage.setItem(K_TOKEN, token); localStorage.setItem(K_USER, JSON.stringify(usuario)); }
export function clearSession() { localStorage.removeItem(K_TOKEN); localStorage.removeItem(K_USER); }
