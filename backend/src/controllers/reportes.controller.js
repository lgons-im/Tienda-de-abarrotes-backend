const svc = require('../services/reportes.service');
const { clean } = require('../utils/validate');
const { asyncHandler } = require('../middleware/errors');

exports.dashboard = asyncHandler(async (req, res) => res.json(await svc.dashboard(req.user)));
exports.ventas = asyncHandler(async (req, res) => {
  const f = clean(req.query, {
    agrupar: { label: 'Agrupar', type: 'enum', values: ['dia', 'semana', 'mes'], default: 'dia' },
    desde: { label: 'Desde', type: 'date' }, hasta: { label: 'Hasta', type: 'date' },
  });
  res.json(await svc.ventasResumen(f));
});
exports.masVendidos = asyncHandler(async (req, res) => res.json(await svc.masVendidos(req.query)));
exports.reposicion = asyncHandler(async (_req, res) => res.json(await svc.reposicion()));
exports.inventario = asyncHandler(async (_req, res) => res.json(await svc.inventario()));
exports.movimientos = asyncHandler(async (req, res) => res.json(await svc.movimientos({
  producto_id: req.query.producto_id ? Number(req.query.producto_id) : null,
  tipo: ['venta', 'compra', 'cancelacion', 'ajuste'].includes(req.query.tipo) ? req.query.tipo : null,
  limite: req.query.limite,
})));
