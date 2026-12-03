const { clean, toInt } = require('../utils/validate');
const { asyncHandler } = require('../middleware/errors');

module.exports = (svc, rules) => ({
  listar: asyncHandler(async (_req, res) => res.json(await svc.listar())),
  crear: asyncHandler(async (req, res) => res.status(201).json(await svc.crear(clean(req.body, rules)))),
  actualizar: asyncHandler(async (req, res) => res.json(await svc.actualizar(toInt(req.params.id), clean(req.body, rules)))),
  eliminar: asyncHandler(async (req, res) => { await svc.eliminar(toInt(req.params.id)); res.status(204).end(); }),
});
