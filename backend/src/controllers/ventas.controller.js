const svc = require('../services/ventas.service');
const { clean, toInt } = require('../utils/validate');
const { asyncHandler } = require('../middleware/errors');

exports.crear = asyncHandler(async (req, res) => res.status(201).json(await svc.crear(req.user, req.body)));

exports.listar = asyncHandler(async (req, res) => {
  const f = clean(req.query, {
    desde: { label: 'Desde', type: 'date' },
    hasta: { label: 'Hasta', type: 'date' },
    estado: { label: 'Estado', type: 'enum', values: ['completada', 'cancelada'] },
  });
  res.json(await svc.listar(f, req.user));
});

exports.obtener = asyncHandler(async (req, res) => res.json(await svc.obtener(toInt(req.params.id), req.user)));

exports.cancelar = asyncHandler(async (req, res) => {
  const d = clean(req.body, { motivo: { label: 'Motivo', type: 'string', required: true, min: 3, max: 200 } });
  res.json(await svc.cancelar(toInt(req.params.id), req.user, d.motivo));
});
