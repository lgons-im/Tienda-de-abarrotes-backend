// Crea las tablas en Neon: npm run db:migrate
const fs = require('fs');
const path = require('path');
const { pool } = require('../src/config/db');

(async () => {
  const sql = fs.readFileSync(path.join(__dirname, '../sql/schema.sql'), 'utf8');
  await pool.query(sql);
  const { rows } = await pool.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1`);
  console.log('Tablas creadas/verificadas:', rows.map(r => r.table_name).join(', '));
  await pool.end();
})().catch(e => { console.error('Error al crear las tablas:', e.message); process.exit(1); });
