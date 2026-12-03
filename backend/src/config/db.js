const { Pool, types } = require('pg');
const env = require('./env');

// Devolver números y fechas como el frontend los espera
types.setTypeParser(1700, parseFloat);               // NUMERIC  -> número
types.setTypeParser(20, v => parseInt(v, 10));       // BIGINT (COUNT) -> número
types.setTypeParser(1082, v => v);                   // DATE     -> 'AAAA-MM-DD'

// La conexión a Neon se hace SOLO desde el backend (las credenciales no llegan al navegador)
const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000, // Neon puede tardar unos segundos si estaba "dormido"
});
pool.on('error', err => console.error('Error inesperado en la conexión a la base de datos:', err.message));

const query = (text, params) => pool.query(text, params);

// Ejecuta varias consultas como una sola operación: o se guardan todas o ninguna
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, tx };
