const svc = require('../services/auth.service');
const { clean } = require('../utils/validate');
const { asyncHandler } = require('../middleware/errors');

exports.login = asyncHandler(async (req, res) => {
  const d = clean(req.body, {
    email: { label: 'Correo', type: 'email', required: true },
    password: { label: 'Contraseña', type: 'string', required: true, max: 100 },
  });
  res.json(await svc.login(d.email, d.password));
});

exports.perfil = asyncHandler(async (req, res) => res.json(await svc.perfil(req.user.id)));

exports.cambiarPassword = asyncHandler(async (req, res) => {
  const d = clean(req.body, {
    actual: { label: 'Contraseña actual', type: 'string', required: true },
    nueva: { label: 'Contraseña nueva', type: 'string', required: true, min: 8, max: 100 },
  });
  await svc.cambiarPassword(req.user.id, d.actual, d.nueva);
  res.json({ mensaje: 'Contraseña actualizada.' });
});
