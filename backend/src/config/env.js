require('dotenv').config();

const env = {
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpires: process.env.JWT_EXPIRES || '8h',
  tz: process.env.TZ_NEGOCIO || 'America/Lima',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:4173')
    .split(',').map(s => s.trim()).filter(Boolean),
};

if (!env.databaseUrl) throw new Error('Falta DATABASE_URL en el archivo .env (cadena de conexión de Neon).');
if (!env.jwtSecret || env.jwtSecret.length < 16) throw new Error('Falta JWT_SECRET en el archivo .env (mínimo 16 caracteres).');

module.exports = env;
