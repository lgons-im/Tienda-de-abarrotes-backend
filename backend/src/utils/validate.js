const { badRequest } = require('./errors');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Revisa y limpia los datos que llegan (RNF-06).
 * rules = { campo: { label, type, required, min, max, values, default } }
 * type: 'string' | 'email' | 'int' | 'number' | 'boolean' | 'date' | 'enum' | 'url'
 */
function clean(body, rules) {
  const src = body && typeof body === 'object' ? body : {};
  const out = {};
  for (const [key, r] of Object.entries(rules)) {
    let v = src[key];
    const label = r.label || key;
    const empty = v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

    if (empty) {
      if (r.required) throw badRequest(`El campo "${label}" es obligatorio.`);
      if (r.default !== undefined) out[key] = r.default;
      else if (v === null || v === '') out[key] = null;
      continue;
    }

    switch (r.type) {
      case 'string': case 'url': case 'email': case 'enum': {
        v = String(v).trim();
        if (r.type === 'email') { v = v.toLowerCase(); if (!EMAIL.test(v)) throw badRequest(`El campo "${label}" no es un correo válido.`); }
        if (r.type === 'url' && !/^https?:\/\/\S+$/i.test(v)) throw badRequest(`El campo "${label}" debe empezar con http:// o https://`);
        if (r.type === 'enum' && !r.values.includes(v)) throw badRequest(`El campo "${label}" debe ser uno de: ${r.values.join(', ')}.`);
        if (r.min && v.length < r.min) throw badRequest(`El campo "${label}" debe tener al menos ${r.min} caracteres.`);
        if (r.max && v.length > r.max) throw badRequest(`El campo "${label}" no puede pasar de ${r.max} caracteres.`);
        break;
      }
      case 'int': case 'number': {
        v = Number(v);
        if (!Number.isFinite(v)) throw badRequest(`El campo "${label}" debe ser un número.`);
        if (r.type === 'int' && !Number.isInteger(v)) throw badRequest(`El campo "${label}" debe ser un número entero.`);
        if (r.min !== undefined && v < r.min) throw badRequest(`El campo "${label}" no puede ser menor que ${r.min}.`);
        if (r.max !== undefined && v > r.max) throw badRequest(`El campo "${label}" no puede ser mayor que ${r.max}.`);
        break;
      }
      case 'boolean':
        v = v === true || v === 'true' || v === 1 || v === '1';
        break;
      case 'date':
        v = String(v).slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw badRequest(`El campo "${label}" debe ser una fecha válida (AAAA-MM-DD).`);
        break;
    }
    out[key] = v;
  }
  return out;
}

const toInt = (v, label = 'id') => {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw badRequest(`El ${label} no es válido.`);
  return n;
};

module.exports = { clean, toInt };
