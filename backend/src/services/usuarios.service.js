const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const { notFound, badRequest } = require('../utils/errors');

const COLS = 'id, nombre, email, rol, activo, creado_en';

const listar = async () => (await query(`SELECT ${COLS} FROM usuarios ORDER BY nombre`)).rows;

async function crear({ nombre, email, password, rol }) {
  const hash = await bcrypt.hash(password, 10);
  const { rows: [u] } = await query(
    `INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ($1,$2,$3,$4) RETURNING ${COLS}`,
    [nombre, email, hash, rol]);
  return u;
}

async function actualizar(id, actorId, { nombre, rol, activo, password }) {
  if (id === actorId && (activo === false || rol === 'vendedor')) {
    throw badRequest('No puedes desactivar tu propia cuenta ni quitarte el rol de administrador.');
  }
  const { rows: [u] } = await query(
    `UPDATE usuarios SET nombre = $1, rol = $2, activo = $3 WHERE id = $4 RETURNING ${COLS}`, [nombre, rol, activo, id]);
  if (!u) throw notFound('El usuario no existe.');
  if (password) await query('UPDATE usuarios SET password_hash = $1 WHERE id = $2', [await bcrypt.hash(password, 10), id]);
  return u;
}

module.exports = { listar, crear, actualizar };
