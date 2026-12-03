const svc = require('../services/usuarios.service');
const { clean, toInt } = require('../utils/validate');
const { asyncHandler } = require('../middleware/errors');

const base = {
  nombre: { label: 'Nombre', type: 'string', required: true, max: 100 },
  rol: { label: 'Rol', type: 'enum', values: ['admin', 'vendedor'], required: true },
};

exports.listar = asyncHandler(async (_req, res) => res.json(await svc.listar()));

exports.crear = asyncHandler(async (req, res) => {
  const d = clean(req.body, { ...base,
    email: { label: 'Correo', type: 'email', required: true, max: 120 },
    password: { label: 'Contraseña', type: 'string', required: true, min: 8, max: 100 } });
  res.status(201).json(await svc.crear(d));
});

exports.actualizar = asyncHandler(async (req, res) => {
  const d = clean(req.body, { ...base,
    activo: { label: 'Activo', type: 'boolean', default: true },
    password: { label: 'Contraseña', type: 'string', min: 8, max: 100 } });
  res.json(await svc.actualizar(toInt(req.params.id), req.user.id, d));
});
