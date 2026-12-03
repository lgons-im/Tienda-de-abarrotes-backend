-- Productos de prueba (ejecútalo en el SQL Editor de Neon DESPUÉS de crear las tablas y las categorías).
-- Alternativa más completa: "npm run db:seed" en la carpeta backend.
INSERT INTO categorias (nombre) VALUES ('Abarrotes'), ('Lácteos'), ('Bebidas') ON CONFLICT (nombre) DO NOTHING;

INSERT INTO productos (codigo, nombre, categoria_id, precio_compra, precio_venta, stock, stock_minimo)
VALUES
  ('P001', 'Arroz superior 5 kg', (SELECT id FROM categorias WHERE nombre = 'Abarrotes'), 15.00, 18.50, 40, 10),
  ('P002', 'Azúcar rubia 1 kg',   (SELECT id FROM categorias WHERE nombre = 'Abarrotes'),  3.20,  4.20, 60, 15),
  ('P012', 'Gaseosa 1.5 L',       (SELECT id FROM categorias WHERE nombre = 'Bebidas'),    4.50,  6.50, 36, 12)
ON CONFLICT (codigo) DO NOTHING;

-- Un producto perecible (RN-08: la fecha de vencimiento es obligatoria)
INSERT INTO productos (codigo, nombre, categoria_id, precio_compra, precio_venta, stock, stock_minimo, perecible, fecha_vencimiento)
VALUES ('P006', 'Yogurt natural 1 L', (SELECT id FROM categorias WHERE nombre = 'Lácteos'), 5.50, 7.20, 8, 10, TRUE, CURRENT_DATE + 10)
ON CONFLICT (codigo) DO NOTHING;
