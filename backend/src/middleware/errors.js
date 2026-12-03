const { HttpError } = require('../utils/errors');

const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const notFoundHandler = (req, _res, next) => next(new HttpError(404, `La ruta ${req.method} ${req.originalUrl} no existe.`));

// RNF-09: mensajes claros, sin códigos raros
// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido.' });

  // Errores de PostgreSQL
  if (err.code === '23505') return res.status(409).json({ error: 'Ya existe un registro con ese valor (código, correo o nombre repetido).' });
  if (err.code === '23503') return res.status(409).json({ error: 'No se puede completar la acción porque el registro está relacionado con otros datos.' });
  if (err.code === '23514') return res.status(400).json({ error: 'Alguno de los datos no cumple las reglas del sistema (por ejemplo: un producto perecible necesita fecha de vencimiento).' });
  if (err.code === '22P02' || err.code === '22007') return res.status(400).json({ error: 'Algún dato tiene un formato incorrecto.' });

  console.error('Error no controlado:', err);
  res.status(500).json({ error: 'Ocurrió un problema en el servidor. Intenta de nuevo en un momento.' });
}

module.exports = { asyncHandler, notFoundHandler, errorHandler };
