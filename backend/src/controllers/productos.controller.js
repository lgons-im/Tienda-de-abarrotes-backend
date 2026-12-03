const svc = require('../services/productos.service');
const { clean, toInt } = require('../utils/validate');
const { asyncHandler } = require('../middleware/errors');

const rules = {
  codigo: { label: 'Código', type: 'string', required: true, max: 40 },
  nombre: { label: 'Nombre', type: 'string', required: true, max: 120 },
  categoria_id: { label: 'Categoría', type: 'int', required: true, min: 1 },
  proveedor_id: { label: 'Proveedor', type: 'int', min: 1 },
  precio_compra: { label: 'Precio de compra', type: 'number', min: 0, default: 0 },
  precio_venta: { label: 'Precio de venta', type: 'number', required: true, min: 0 },
  stock: { label: 'Stock', type: 'int', min: 0, default: 0 },
  stock_minimo: { label: 'Stock mínimo', type: 'int', min: 0, default: 5 },
  perecible: { label: 'Perecible', type: 'boolean', default: false },
  fecha_vencimiento: { label: 'Fecha de vencimiento', type: 'date' },
  descuento: { label: 'Descuento', type: 'number', min: 0, max: 100, default: 0 },
  imagen: { label: 'Imagen', type: 'url', max: 500 },
  descripcion: { label: 'Descripción', type: 'string', max: 500 },
};

// El vendedor no ve el precio de compra
const filtrar = (req, p) => { if (req.user.rol !== 'admin') delete p.precio_compra; return p; };

exports.listar = asyncHandler(async (req, res) => {
  const rows = await svc.listar({
    q: String(req.query.q || '').trim(),
    categoria_id: req.query.categoria_id ? toInt(req.query.categoria_id, 'categoría') : null,
    incluirInactivos: req.user.rol === 'admin' && req.query.inactivos === '1',
    limit: req.query.limit,
  });
  res.json(rows.map(p => filtrar(req, p)));
});
exports.obtener = asyncHandler(async (req, res) => res.json(filtrar(req, await svc.obtener(toInt(req.params.id)))));
exports.crear = asyncHandler(async (req, res) => res.status(201).json(await svc.crear(clean(req.body, rules), req.user.id)));
exports.actualizar = asyncHandler(async (req, res) => res.json(await svc.actualizar(toInt(req.params.id), clean(req.body, rules), req.user.id)));
exports.estado = asyncHandler(async (req, res) => {
  const d = clean(req.body, { activo: { label: 'Activo', type: 'boolean', required: true } });
  res.json(await svc.cambiarEstado(toInt(req.params.id), d.activo));
});
exports.stockBajo = asyncHandler(async (req, res) => res.json((await svc.stockBajo()).map(p => filtrar(req, p))));
exports.porVencer = asyncHandler(async (req, res) => {
  const dias = Math.min(Math.max(parseInt(req.query.dias, 10) || 30, 0), 365);
  res.json((await svc.porVencer(dias)).map(p => filtrar(req, p)));
});
