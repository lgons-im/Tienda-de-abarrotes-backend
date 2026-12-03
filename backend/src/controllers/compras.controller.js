const svc = require('../services/compras.service');
const { clean, toInt } = require('../utils/validate');
const { asyncHandler } = require('../middleware/errors');

exports.crear = asyncHandler(async (req, res) => {
  const d = clean(req.body, {
    proveedor_id: { label: 'Proveedor', type: 'int', min: 1 },
    nota: { label: 'Nota', type: 'string', max: 300 },
  });
  res.status(201).json(await svc.crear(req.user, { ...d, items: req.body?.items }));
});
exports.listar = asyncHandler(async (_req, res) => res.json(await svc.listar()));
exports.obtener = asyncHandler(async (req, res) => res.json(await svc.obtener(toInt(req.params.id))));
