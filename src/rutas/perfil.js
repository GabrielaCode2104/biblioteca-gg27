import {
  crearError,
  errorDeConfirmacion,
  errorDeNombre,
  errorDePassword,
  normalizarTexto,
} from '../dominio.js';
import { hashearPassword, verificarPassword } from '../seguridad.js';

function datosInvalidos(mensaje) {
  return { estado: 400, cuerpo: crearError('DATOS_INVALIDOS', mensaje) };
}

// GET /api/perfil
export async function obtenerPerfil({ env, sesion }) {
  const perfil = await env.DB.prepare(
    `SELECT nombre, usuario, creado_en, ultimo_acceso,
            (SELECT COUNT(*) FROM prestamos WHERE registrado_por = usuarios.id) AS prestamos_registrados
       FROM usuarios WHERE id = ?`,
  )
    .bind(sesion.usuarioId)
    .first();
  return { estado: 200, cuerpo: perfil };
}

// PATCH /api/perfil
export async function editarPerfil({ env, sesion, leerJson }) {
  const datos = await leerJson();
  if (!datos) return datosInvalidos('La solicitud no tiene el formato esperado.');

  const nombre = normalizarTexto(datos.nombre);
  const mensaje = errorDeNombre(nombre);
  if (mensaje) return datosInvalidos(mensaje);

  await env.DB.prepare('UPDATE usuarios SET nombre = ? WHERE id = ?')
    .bind(nombre, sesion.usuarioId)
    .run();
  return { estado: 200, cuerpo: { nombre, usuario: sesion.usuario } };
}

// PUT /api/perfil/password
export async function cambiarPassword({ env, sesion, leerJson }) {
  const datos = await leerJson();
  if (!datos) return datosInvalidos('La solicitud no tiene el formato esperado.');

  const actual = typeof datos.actual === 'string' ? datos.actual : '';
  const nueva = typeof datos.nueva === 'string' ? datos.nueva : '';
  const confirmacion = typeof datos.confirmacion === 'string' ? datos.confirmacion : '';

  const mensaje =
    (actual === '' ? 'Ingresa tu contraseña actual.' : '') ||
    errorDePassword(nueva) ||
    errorDeConfirmacion(nueva, confirmacion);
  if (mensaje) return datosInvalidos(mensaje);

  const fila = await env.DB.prepare('SELECT password_hash, password_sal FROM usuarios WHERE id = ?')
    .bind(sesion.usuarioId)
    .first();
  if (!(await verificarPassword(actual, fila.password_hash, fila.password_sal))) {
    return {
      estado: 401,
      cuerpo: crearError('PASSWORD_ACTUAL_INCORRECTA', 'La contraseña actual es incorrecta.'),
    };
  }

  // Se guarda la nueva contraseña y se cierran las demás sesiones, en una sola operación.
  const { hash, sal } = await hashearPassword(nueva);
  await env.DB.batch([
    env.DB.prepare('UPDATE usuarios SET password_hash = ?, password_sal = ? WHERE id = ?').bind(
      hash,
      sal,
      sesion.usuarioId,
    ),
    env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ? AND token_hash <> ?').bind(
      sesion.usuarioId,
      sesion.tokenHash,
    ),
  ]);
  return { estado: 204 };
}
