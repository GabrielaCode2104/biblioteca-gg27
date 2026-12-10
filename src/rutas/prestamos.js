import {
  calcularDisponibles,
  crearError,
  errorDeCantidad,
  errorDeCodigoLibro,
  errorDeLector,
  normalizarTexto,
} from '../dominio.js';

function sinEjemplares(disponibles) {
  return {
    estado: 409,
    cuerpo: crearError(
      'EJEMPLARES_INSUFICIENTES',
      `No hay ejemplares suficientes. Disponibles: ${disponibles}.`,
    ),
  };
}

async function disponiblesDe(env, codigo) {
  const libro = await env.DB.prepare('SELECT ejemplares, prestados FROM libros WHERE codigo = ?')
    .bind(codigo)
    .first();
  return libro ? calcularDisponibles(libro) : 0;
}

// GET /api/prestamos: préstamos activos, del más reciente al más antiguo.
export async function listarPrestamos({ env }) {
  const { results } = await env.DB.prepare(
    `SELECT p.id, p.codigo_libro, l.titulo, p.lector, p.cantidad, p.fecha_prestamo,
            u.nombre AS registrado_por
       FROM prestamos p
       JOIN libros l ON l.codigo = p.codigo_libro
       LEFT JOIN usuarios u ON u.id = p.registrado_por
      WHERE p.estado = 'ACTIVO'
      ORDER BY p.fecha_prestamo DESC, p.id DESC`,
  ).all();
  return { estado: 200, cuerpo: { prestamos: results } };
}

// POST /api/prestamos
export async function registrarPrestamo({ env, sesion, leerJson }) {
  const datos = await leerJson();
  if (!datos) {
    return {
      estado: 400,
      cuerpo: crearError('SOLICITUD_INVALIDA', 'La solicitud no tiene el formato esperado.'),
    };
  }

  const codigo = normalizarTexto(datos.codigo_libro);
  const lector = normalizarTexto(datos.lector);
  const mensaje =
    errorDeCodigoLibro(codigo) || errorDeLector(lector) || errorDeCantidad(datos.cantidad);
  if (mensaje) {
    return { estado: 400, cuerpo: crearError('DATOS_INVALIDOS', mensaje) };
  }

  const libro = await env.DB.prepare(
    'SELECT codigo, titulo, ejemplares, prestados FROM libros WHERE codigo = ?',
  )
    .bind(codigo)
    .first();
  if (!libro) {
    return {
      estado: 404,
      cuerpo: crearError('LIBRO_NO_ENCONTRADO', 'No existe un libro con ese código.'),
    };
  }

  // RN01: la cantidad no puede superar los disponibles.
  const disponibles = calcularDisponibles(libro);
  if (datos.cantidad > disponibles) return sinEjemplares(disponibles);

  // El disparador suma a prestados. Si otra petición se llevó los ejemplares en el
  // medio, el CHECK de libros rechaza todo y se responde igual que arriba.
  let fila;
  try {
    fila = await env.DB.prepare(
      `INSERT INTO prestamos (codigo_libro, lector, cantidad, registrado_por)
       VALUES (?, ?, ?, ?) RETURNING id, fecha_prestamo`,
    )
      .bind(codigo, lector, datos.cantidad, sesion.usuarioId)
      .first();
  } catch (error) {
    if (String(error?.message).includes('CHECK')) {
      return sinEjemplares(await disponiblesDe(env, codigo));
    }
    throw error;
  }

  return {
    estado: 201,
    cuerpo: {
      id: fila.id,
      codigo_libro: codigo,
      titulo: libro.titulo,
      lector,
      cantidad: datos.cantidad,
      estado: 'ACTIVO',
      fecha_prestamo: fila.fecha_prestamo,
      registrado_por: sesion.nombre,
      disponibles: await disponiblesDe(env, codigo),
    },
  };
}

// POST /api/prestamos/{id}/devolucion
export async function devolverPrestamo({ env, sesion, params }) {
  const noExiste = {
    estado: 404,
    cuerpo: crearError('PRESTAMO_NO_ENCONTRADO', 'No existe un préstamo con ese número.'),
  };
  const yaDevuelto = {
    estado: 409,
    cuerpo: crearError('PRESTAMO_YA_DEVUELTO', 'Este préstamo ya fue devuelto.'),
  };

  const id = Number(params[0]);
  if (!Number.isSafeInteger(id)) return noExiste;

  const prestamo = await env.DB.prepare('SELECT codigo_libro, estado FROM prestamos WHERE id = ?')
    .bind(id)
    .first();
  if (!prestamo) return noExiste;
  if (prestamo.estado === 'DEVUELTO') return yaDevuelto;

  // El WHERE estado = 'ACTIVO' evita devolver dos veces si llegan dos peticiones a la vez.
  // El disparador devuelve los ejemplares al libro.
  const fila = await env.DB.prepare(
    `UPDATE prestamos
        SET estado = 'DEVUELTO', fecha_devolucion = datetime('now'), devuelto_por = ?
      WHERE id = ? AND estado = 'ACTIVO'
      RETURNING fecha_devolucion`,
  )
    .bind(sesion.usuarioId, id)
    .first();
  if (!fila) return yaDevuelto;

  return {
    estado: 200,
    cuerpo: {
      id,
      codigo_libro: prestamo.codigo_libro,
      estado: 'DEVUELTO',
      fecha_devolucion: fila.fecha_devolucion,
      disponibles: await disponiblesDe(env, prestamo.codigo_libro),
    },
  };
}
