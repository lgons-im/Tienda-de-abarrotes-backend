const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { unauthorized, forbidden } = require('../utils/errors');

// RF-01: solo entra quien tenga una sesión válida
function authRequired(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(unauthorized('Debes iniciar sesión.'));
  try {
    const p = jwt.verify(token, env.jwtSecret);
    req.user = { id: Number(p.sub), rol: p.rol, nombre: p.nombre };
    next();
  } catch {
    next(unauthorized('Tu sesión venció. Inicia sesión otra vez.'));
  }
}

// RN-10: el admin gestiona todo; el vendedor solo cobra y consulta
const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user?.rol) ? next() : next(forbidden('No tienes permiso para hacer esta acción.'));

module.exports = { authRequired, requireRole };
