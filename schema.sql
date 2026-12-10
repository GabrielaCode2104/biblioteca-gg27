-- Esquema de la Biblioteca Comunitaria GG27 (SPEC.md, sección 7).
-- Se puede ejecutar varias veces sin error.

CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  usuario TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_sal TEXT NOT NULL,
  intentos_fallidos INTEGER NOT NULL DEFAULT 0,
  bloqueado_hasta TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  ultimo_acceso TEXT
);

CREATE TABLE IF NOT EXISTS sesiones (
  token_hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  expira_en TEXT NOT NULL,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS libros (
  codigo TEXT PRIMARY KEY,
  titulo TEXT NOT NULL,
  autor TEXT NOT NULL,
  ejemplares INTEGER NOT NULL CHECK (ejemplares > 0),
  prestados INTEGER NOT NULL DEFAULT 0 CHECK (prestados >= 0 AND prestados <= ejemplares),
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  creado_por INTEGER REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS prestamos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo_libro TEXT NOT NULL REFERENCES libros(codigo),
  lector TEXT NOT NULL,
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  estado TEXT NOT NULL DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'DEVUELTO')),
  fecha_prestamo TEXT NOT NULL DEFAULT (datetime('now')),
  fecha_devolucion TEXT,
  registrado_por INTEGER REFERENCES usuarios(id),
  devuelto_por INTEGER REFERENCES usuarios(id)
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_sesiones_usuario ON sesiones(usuario_id);
CREATE INDEX IF NOT EXISTS idx_prestamos_libro ON prestamos(codigo_libro);
CREATE INDEX IF NOT EXISTS idx_prestamos_estado ON prestamos(estado);

-- Disparadores
-- Al insertar un préstamo, prestados aumenta. Si supera ejemplares, el CHECK de libros rechaza todo.
CREATE TRIGGER IF NOT EXISTS trg_prestamo_insertar
AFTER INSERT ON prestamos
BEGIN
  UPDATE libros
     SET prestados = prestados + NEW.cantidad
   WHERE codigo = NEW.codigo_libro;
END;

-- Al pasar un préstamo de ACTIVO a DEVUELTO, prestados disminuye.
CREATE TRIGGER IF NOT EXISTS trg_prestamo_devolver
AFTER UPDATE OF estado ON prestamos
WHEN OLD.estado = 'ACTIVO' AND NEW.estado = 'DEVUELTO'
BEGIN
  UPDATE libros
     SET prestados = prestados - NEW.cantidad
   WHERE codigo = NEW.codigo_libro;
END;
