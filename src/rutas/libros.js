import {
  calcularDisponibilidad,
  calcularDisponibles,
  crearError,
  errorDeAutor,
  errorDeCodigoLibro,
  errorDeEjemplares,
  errorDeTitulo,
  filtrarLibros,
  leerEnteroPositivo,
  normalizarTexto,
  resumirCatalogo,
} from '../dominio.js';

// POST /api/libros (requiere sesión)
export async function registrarLibro({ env, sesion, leerJson }) {
  const datos = await leerJson();
  if (!datos) {
    return {
      estado: 400,
      cuerpo: crearError('SOLICITUD_INVALIDA', 'La solicitud no tiene el formato esperado.'),
    };
  }

  const codigo = normalizarTexto(datos.codigo);
  const titulo = normalizarTexto(datos.titulo);
  const autor = normalizarTexto(datos.autor);
  const mensaje =
    errorDeCodigoLibro(codigo) ||
    errorDeTitulo(titulo) ||
    errorDeAutor(autor) ||
    errorDeEjemplares(datos.ejemplares);
  if (mensaje) {
    return { estado: 400, cuerpo: crearError('DATOS_INVALIDOS', mensaje) };
  }

  const yaExiste = {
    estado: 409,
    cuerpo: crearError('LIBRO_EXISTENTE', 'Ya existe un libro con ese código.'),
  };
  const existe = await env.DB.prepare('SELECT 1 AS existe FROM libros WHERE codigo = ?')
    .bind(codigo)
    .first();
  if (existe) return yaExiste;

  try {
    await env.DB.prepare(
      'INSERT INTO libros (codigo, titulo, autor, ejemplares, creado_por) VALUES (?, ?, ?, ?, ?)',
    )
      .bind(codigo, titulo, autor, datos.ejemplares, sesion.usuarioId)
      .run();
  } catch (error) {
    // Otra petición pudo registrar el mismo código entre la consulta y el insert.
    if (String(error?.message).includes('UNIQUE')) return yaExiste;
    throw error;
  }

  return {
    estado: 201,
    cuerpo: {
      codigo,
      titulo,
      autor,
      ejemplares: datos.ejemplares,
      prestados: 0,
      disponibles: datos.ejemplares,
    },
  };
}

// GET /api/libros?q=texto
export async function listarLibros({ url, env }) {
  const { results } = await env.DB.prepare(
    'SELECT codigo, titulo, autor, ejemplares, prestados FROM libros ORDER BY codigo',
  ).all();

  const todos = results.map((libro) => ({
    ...libro,
    disponibles: calcularDisponibles(libro),
  }));

  const libros = filtrarLibros(todos, url.searchParams.get('q'));
  return { estado: 200, cuerpo: { libros, resumen: resumirCatalogo(todos) } };
}

// GET /api/libros/{codigo}/disponibilidad?cantidad=N  (no modifica datos)
export async function consultarDisponibilidad({ url, env, params }) {
  const cantidad = leerEnteroPositivo(url.searchParams.get('cantidad'));
  if (cantidad === null) {
    return {
      estado: 400,
      cuerpo: crearError('CANTIDAD_INVALIDA', 'La cantidad debe ser un número entero mayor que cero.'),
    };
  }

  const libro = await env.DB.prepare(
    'SELECT codigo, ejemplares, prestados FROM libros WHERE codigo = ?',
  )
    .bind(params[0])
    .first();

  if (!libro) {
    return {
      estado: 404,
      cuerpo: crearError('LIBRO_NO_ENCONTRADO', 'No existe un libro con ese código.'),
    };
  }

  const disponibles = calcularDisponibles(libro);
  return {
    estado: 200,
    cuerpo: {
      codigo: libro.codigo,
      disponibles,
      cantidad,
      ...calcularDisponibilidad(disponibles, cantidad),
    },
  };
}
