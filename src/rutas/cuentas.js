import {
  crearError,
  errorDeConfirmacion,
  errorDeNombre,
  errorDePassword,
  errorDeUsuario,
  normalizarTexto,
} from '../dominio.js';
import {
  HASH_FALSO,
  SAL_FALSA,
  compararTiempoConstante,
  hashearPassword,
  verificarPassword,
} from '../seguridad.js';
import { cerrarSesion, cookieBorrada, cookieDeSesion, crearSesion, leerSesion } from '../sesion.js';

const MENSAJE_CREDENCIALES = 'Usuario o contraseña incorrectos';
const MAXIMO_INTENTOS = 5;

function solicitudInvalida(mensaje = 'La solicitud no tiene el formato esperado.') {
  return { estado: 400, cuerpo: crearError('SOLICITUD_INVALIDA', mensaje) };
}

// POST /api/usuarios
export async function crearUsuario({ env, leerJson }) {
  const datos = await leerJson();
  if (!datos) return solicitudInvalida();

  const nombre = normalizarTexto(datos.nombre);
  const usuario = normalizarTexto(datos.usuario);
  const password = typeof datos.password === 'string' ? datos.password : '';
  const confirmacion = typeof datos.confirmacion === 'string' ? datos.confirmacion : '';
  const codigoRegistro = normalizarTexto(datos.codigo_registro);

  const mensaje =
    errorDeNombre(nombre) ||
    errorDeUsuario(usuario) ||
    errorDePassword(password) ||
    errorDeConfirmacion(password, confirmacion) ||
    (codigoRegistro === '' ? 'Ingresa el código de registro de la biblioteca.' : '');
  if (mensaje) {
    return { estado: 400, cuerpo: crearError('DATOS_INVALIDOS', mensaje) };
  }

  // Si el secreto no está configurado, nunca se acepta una cuenta.
  if (!env.CODIGO_REGISTRO) {
    throw new Error('El secreto CODIGO_REGISTRO no está configurado.');
  }
  if (!(await compararTiempoConstante(codigoRegistro, env.CODIGO_REGISTRO))) {
    return {
      estado: 403,
      cuerpo: crearError('CODIGO_REGISTRO_INCORRECTO', 'El código de registro es incorrecto.'),
    };
  }

  const usuarioExistente = { estado: 409, cuerpo: crearError('USUARIO_EXISTENTE', 'Ya existe una cuenta con ese usuario.') };
  const existe = await env.DB.prepare('SELECT 1 AS existe FROM usuarios WHERE usuario = ?')
    .bind(usuario)
    .first();
  if (existe) return usuarioExistente;

  const { hash, sal } = await hashearPassword(password);
  try {
    await env.DB.prepare(
      'INSERT INTO usuarios (nombre, usuario, password_hash, password_sal) VALUES (?, ?, ?, ?)',
    )
      .bind(nombre, usuario, hash, sal)
      .run();
  } catch (error) {
    // Otra petición pudo crear el mismo usuario entre la consulta y el insert.
    if (String(error?.message).includes('UNIQUE')) return usuarioExistente;
    throw error;
  }

  return { estado: 201, cuerpo: { nombre, usuario } };
}

// POST /api/sesion
export async function iniciarSesion({ env, leerJson }) {
  const datos = await leerJson();
  if (!datos || typeof datos.usuario !== 'string' || typeof datos.password !== 'string') {
    return solicitudInvalida();
  }

  const usuario = datos.usuario.trim().toLowerCase();
  const fila = await env.DB.prepare(
    `SELECT id, nombre, usuario, password_hash, password_sal,
            (bloqueado_hasta IS NOT NULL AND bloqueado_hasta > datetime('now')) AS bloqueada
       FROM usuarios WHERE usuario = ?`,
  )
    .bind(usuario)
    .first();

  const credencialesIncorrectas = {
    estado: 401,
    cuerpo: crearError('CREDENCIALES_INCORRECTAS', MENSAJE_CREDENCIALES),
  };

  // Si el usuario no existe se gasta el mismo trabajo y se da el mismo mensaje.
  if (!fila) {
    await verificarPassword(datos.password, HASH_FALSO, SAL_FALSA);
    return credencialesIncorrectas;
  }

  // Una cuenta bloqueada no entra aunque la contraseña sea correcta (RN04).
  if (fila.bloqueada) {
    return {
      estado: 429,
      cuerpo: crearError(
        'CUENTA_BLOQUEADA',
        'La cuenta está bloqueada por demasiados intentos fallidos. Inténtalo de nuevo en 15 minutos.',
      ),
    };
  }

  const correcta = await verificarPassword(datos.password, fila.password_hash, fila.password_sal);
  if (!correcta) {
    // Al llegar al quinto fallo se bloquea 15 minutos y el contador vuelve a cero.
    await env.DB.prepare(
      `UPDATE usuarios
          SET intentos_fallidos = CASE WHEN intentos_fallidos + 1 >= ? THEN 0 ELSE intentos_fallidos + 1 END,
              bloqueado_hasta = CASE WHEN intentos_fallidos + 1 >= ? THEN datetime('now', '+15 minutes') ELSE bloqueado_hasta END
        WHERE id = ?`,
    )
      .bind(MAXIMO_INTENTOS, MAXIMO_INTENTOS, fila.id)
      .run();
    return credencialesIncorrectas;
  }

  // Éxito: se reinicia el contador, se anota el acceso y se abre la sesión.
  const token = await crearSesion(env, fila.id, [
    env.DB.prepare(
      "UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL, ultimo_acceso = datetime('now') WHERE id = ?",
    ).bind(fila.id),
  ]);

  return {
    estado: 200,
    cuerpo: { nombre: fila.nombre, usuario: fila.usuario },
    cabeceras: { 'Set-Cookie': cookieDeSesion(token) },
  };
}

// GET /api/sesion
export async function consultarSesion({ solicitud, env }) {
  const sesion = await leerSesion(solicitud, env);
  if (!sesion) return { estado: 200, cuerpo: { autenticado: false } };
  return {
    estado: 200,
    cuerpo: { autenticado: true, nombre: sesion.nombre, usuario: sesion.usuario },
  };
}

// DELETE /api/sesion
export async function cerrarLaSesion({ solicitud, env }) {
  await cerrarSesion(solicitud, env);
  return { estado: 204, cabeceras: { 'Set-Cookie': cookieBorrada() } };
}
