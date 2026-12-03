// Servicio genérico para tablas sencillas (categorías y proveedores)
const { query } = require('../config/db');
const { notFound } = require('../utils/errors');

module.exports = ({ table, orderBy, label }) => ({
  async listar() { return (await query(`SELECT * FROM ${table} ORDER BY ${orderBy}`)).rows; },
  async crear(data) {
    const cols = Object.keys(data);
    const { rows: [r] } = await query(
      `INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`,
      cols.map(c => data[c]));
    return r;
  },
  async actualizar(id, data) {
    const cols = Object.keys(data);
    const { rows: [r] } = await query(
      `UPDATE ${table} SET ${cols.map((c, i) => `${c} = $${i + 1}`).join(',')} WHERE id = $${cols.length + 1} RETURNING *`,
      [...cols.map(c => data[c]), id]);
    if (!r) throw notFound(`${label} no encontrado.`);
    return r;
  },
  async eliminar(id) {
    const { rowCount } = await query(`DELETE FROM ${table} WHERE id = $1`, [id]);
    if (!rowCount) throw notFound(`${label} no encontrado.`);
  },
});
