const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/db');
const { unauthorized, badRequest } = require('../utils/errors');

const publico = u => ({ id: u.id, nombre: u.nombre, email: u.email, rol: u.rol });

async function login(email, password) {
  const { rows: [u] } = await query('SELECT * FROM usuarios WHERE email = $1', [email]);
  // Mismo mensaje si falla el correo o la clave (no se da pistas)
  if (!u || !u.activo || !(await bcrypt.compare(password, u.password_hash))) {
    throw unauthorized('Correo o contraseña incorrectos.');
  }
  const token = jwt.sign({ rol: u.rol, nombre: u.nombre }, env.jwtSecret, { subject: String(u.id), expiresIn: env.jwtExpires });
  return { token, usuario: publico(u) };
}

async function perfil(id) {
  const { rows: [u] } = await query('SELECT * FROM usuarios WHERE id = $1 AND activo', [id]);
  if (!u) throw unauthorized('Tu cuenta ya no está activa.');
  return publico(u);
}

async function cambiarPassword(id, actual, nueva) {
  const { rows: [u] } = await query('SELECT * FROM usuarios WHERE id = $1', [id]);
  if (!u || !(await bcrypt.compare(actual, u.password_hash))) throw badRequest('La contraseña actual no es correcta.');
  await query('UPDATE usuarios SET password_hash = $1 WHERE id = $2', [await bcrypt.hash(nueva, 10), id]);
}

module.exports = { login, perfil, cambiarPassword, publico };
