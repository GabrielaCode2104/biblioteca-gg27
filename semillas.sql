-- Datos de prueba (SPEC.md, sección 7). Se puede ejecutar varias veces sin duplicar.
-- No crea usuarios: las cuentas se crean desde la pantalla de registro.

INSERT OR IGNORE INTO libros (codigo, titulo, autor, ejemplares) VALUES
  ('LIT-001', 'Don Quijote de la Mancha', 'Miguel de Cervantes', 8),
  ('LIT-002', 'Cien años de soledad', 'Gabriel García Márquez', 6),
  ('LIT-003', 'La sombra del viento', 'Carlos Ruiz Zafón', 5),
  ('LIT-004', 'Pedro Páramo', 'Juan Rulfo', 4),
  ('LIT-005', 'Rayuela', 'Julio Cortázar', 3);

-- El disparador suma a prestados al insertar. Con OR IGNORE, si el id ya existe no se inserta
-- y el disparador no se ejecuta, por eso no se duplica.
INSERT OR IGNORE INTO prestamos (id, codigo_libro, lector, cantidad, registrado_por) VALUES
  (1, 'LIT-001', 'Lucía Fernández', 3, NULL),
  (2, 'LIT-002', 'Marcos Herrera', 6, NULL),
  (3, 'LIT-005', 'Elena Paredes', 3, NULL);
