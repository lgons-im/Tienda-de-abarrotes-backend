const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const routes = require('./routes');
const { notFoundHandler, errorHandler } = require('./middleware/errors');

const app = express();
app.set('trust proxy', 1); // Render está detrás de un proxy
app.use(helmet());
app.use(cors({
  origin(origin, cb) {
    // Sin "origin" = herramientas como Postman o pruebas del servidor
    if (!origin || env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) return cb(null, true);
    cb(null, false); // sin cabeceras CORS: el navegador lo bloquea
  },
}));
app.use(express.json({ limit: '100kb' }));

app.get('/', (_req, res) => res.json({ servicio: 'Abarrotes API', docs: '/api/health' }));
app.use('/api', routes);
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
