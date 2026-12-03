-- =====================================================================
-- ABARROTES - Esquema de base de datos (Neon PostgreSQL)
-- Es seguro ejecutarlo varias veces (usa IF NOT EXISTS).
-- =====================================================================

CREATE TABLE IF NOT EXISTS usuarios (
  id            SERIAL PRIMARY KEY,
  nombre        VARCHAR(100) NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  password_hash TEXT         NOT NULL,                 -- RNF-05: clave cifrada con hash (bcrypt)
  rol           VARCHAR(20)  NOT NULL CHECK (rol IN ('admin', 'vendedor')),  -- RN-10
  activo        BOOLEAN      NOT NULL DEFAULT TRUE,
  creado_en     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categorias (                -- RF-03
  id          SERIAL PRIMARY KEY,
  nombre      VARCHAR(60) NOT NULL UNIQUE,
  descripcion TEXT
);

CREATE TABLE IF NOT EXISTS proveedores (               -- RF-04
  id        SERIAL PRIMARY KEY,
  nombre    VARCHAR(120) NOT NULL,
  ruc       VARCHAR(11),
  telefono  VARCHAR(20),
  email     VARCHAR(120),
  direccion VARCHAR(200),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS productos (                 -- RN-01, RN-02, RN-06, RN-08
  id                SERIAL PRIMARY KEY,
  codigo            VARCHAR(40)   NOT NULL UNIQUE,     -- RN-02: código único
  nombre            VARCHAR(120)  NOT NULL,
  categoria_id      INT           NOT NULL REFERENCES categorias(id),
  proveedor_id      INT           REFERENCES proveedores(id) ON DELETE SET NULL,
  precio_compra     NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (precio_compra >= 0),
  precio_venta      NUMERIC(10,2) NOT NULL CHECK (precio_venta >= 0),
  stock             INT           NOT NULL DEFAULT 0 CHECK (stock >= 0),
  stock_minimo      INT           NOT NULL DEFAULT 5 CHECK (stock_minimo >= 0),
  perecible         BOOLEAN       NOT NULL DEFAULT FALSE,
  fecha_vencimiento DATE,
  descuento         NUMERIC(5,2)  NOT NULL DEFAULT 0 CHECK (descuento BETWEEN 0 AND 100),
  imagen            TEXT,
  descripcion       TEXT,
  activo            BOOLEAN       NOT NULL DEFAULT TRUE, -- RF-02: se desactiva, no se borra
  creado_en         TIMESTAMPTZ   NOT NULL DEFAULT now(),
  actualizado_en    TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT chk_vencimiento CHECK (NOT perecible OR fecha_vencimiento IS NOT NULL)  -- RN-08
);
CREATE INDEX IF NOT EXISTS idx_productos_nombre    ON productos (nombre);
CREATE INDEX IF NOT EXISTS idx_productos_categoria ON productos (categoria_id);
CREATE INDEX IF NOT EXISTS idx_productos_vence     ON productos (fecha_vencimiento) WHERE perecible;

CREATE TABLE IF NOT EXISTS ventas (                    -- RN-03
  id                 SERIAL PRIMARY KEY,
  usuario_id         INT           NOT NULL REFERENCES usuarios(id),
  fecha              TIMESTAMPTZ   NOT NULL DEFAULT now(),
  total              NUMERIC(12,2) NOT NULL DEFAULT 0,
  estado             VARCHAR(15)   NOT NULL DEFAULT 'completada' CHECK (estado IN ('completada', 'cancelada')),
  motivo_cancelacion TEXT,
  cancelada_por      INT           REFERENCES usuarios(id),
  cancelada_en       TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_ventas_fecha ON ventas (fecha);

CREATE TABLE IF NOT EXISTS detalle_ventas (
  id              SERIAL PRIMARY KEY,
  venta_id        INT           NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  producto_id     INT           NOT NULL REFERENCES productos(id),
  cantidad        INT           NOT NULL CHECK (cantidad > 0),
  precio_unitario NUMERIC(10,2) NOT NULL,              -- precio cobrado (con descuento)
  costo_unitario  NUMERIC(10,2) NOT NULL DEFAULT 0,    -- precio de compra de ese momento (para la ganancia)
  subtotal        NUMERIC(12,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_detalle_ventas_venta    ON detalle_ventas (venta_id);
CREATE INDEX IF NOT EXISTS idx_detalle_ventas_producto ON detalle_ventas (producto_id);

CREATE TABLE IF NOT EXISTS compras (                   -- RF-05
  id           SERIAL PRIMARY KEY,
  proveedor_id INT           REFERENCES proveedores(id) ON DELETE SET NULL,
  usuario_id   INT           NOT NULL REFERENCES usuarios(id),
  fecha        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  total        NUMERIC(12,2) NOT NULL DEFAULT 0,
  nota         TEXT
);

CREATE TABLE IF NOT EXISTS detalle_compras (
  id            SERIAL PRIMARY KEY,
  compra_id     INT           NOT NULL REFERENCES compras(id) ON DELETE CASCADE,
  producto_id   INT           NOT NULL REFERENCES productos(id),
  cantidad      INT           NOT NULL CHECK (cantidad > 0),
  precio_compra NUMERIC(10,2) NOT NULL CHECK (precio_compra >= 0),
  subtotal      NUMERIC(12,2) NOT NULL
);

-- Historial de todo lo que mueve el stock (reporte de movimientos de productos)
CREATE TABLE IF NOT EXISTS movimientos_inventario (
  id               SERIAL PRIMARY KEY,
  producto_id      INT         NOT NULL REFERENCES productos(id),
  tipo             VARCHAR(15) NOT NULL CHECK (tipo IN ('venta', 'compra', 'cancelacion', 'ajuste')),
  cantidad         INT         NOT NULL,               -- positivo entra, negativo sale
  stock_resultante INT         NOT NULL,
  referencia_id    INT,                                -- id de la venta o compra
  usuario_id       INT         REFERENCES usuarios(id),
  fecha            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mov_producto ON movimientos_inventario (producto_id, fecha DESC);
