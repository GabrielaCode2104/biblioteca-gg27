// Creación, lectura y cierre de sesiones. En la base solo se guarda el hash del token.
import { generarToken, hashearToken } from './seguridad.js';

const NOMBRE_COOKIE = 'sesion';
const DURACION_SEGUNDOS = 8 * 60 * 60; // 8 horas (RN05)
const FORMATO_TOKEN = /^[A-Za-z0-9_-]{43}$/;
const ATRIBUTOS = 'HttpOnly; Secure; SameSite=Strict; Path=/';

export function cookieDeSesion(token) {
  return `${NOMBRE_COOKIE}=${token}; ${ATRIBUTOS}; Max-Age=${DURACION_SEGUNDOS}`;
}

export function cookieBorrada() {
  return `${NOMBRE_COOKIE}=; ${ATRIBUTOS}; Max-Age=0`;
}

// Devuelve el token de la cookie o null si no hay uno con formato válido.
export function leerToken(solicitud) {
  const cabecera = solicitud.headers.get('Cookie');
  if (!cabecera) return null;
  for (const par of cabecera.split(';')) {
    const posicion = par.indexOf('=');
    if (posicion < 0) continue;
    if (par.slice(0, posicion).trim() !== NOMBRE_COOKIE) continue;
    const valor = par.slice(posicion + 1).trim();
    return FORMATO_TOKEN.test(valor) ? valor : null;
  }
  return null;
}

// Crea la sesión y devuelve el token. También elimina las sesiones ya vencidas.
// `sentenciasPrevias` permite ejecutar otras sentencias en la misma operación.
export async function crearSesion(env, usuarioId, sentenciasPrevias = []) {
  const token = generarToken();
  const tokenHash = await hashearToken(token);
  await env.DB.batch([
    ...sentenciasPrevias,
    env.DB.prepare("DELETE FROM sesiones WHERE expira_en <= datetime('now')"),
    env.DB.prepare(
      "INSERT INTO sesiones (token_hash, usuario_id, expira_en) VALUES (?, ?, datetime('now', '+8 hours'))",
    ).bind(tokenHash, usuarioId),
  ]);
  return token;
}

// Lee la sesión de la cookie. Si venció, la elimina y la rechaza.
export async function leerSesion(solicitud, env) {
  const token = leerToken(solicitud);
  if (!token) return null;

  const tokenHash = await hashearToken(token);
  const fila = await env.DB.prepare(
    `SELECT s.expira_en <= datetime('now') AS vencida,
            u.id AS usuarioId, u.nombre, u.usuario
       FROM sesiones s
       JOIN usuarios u ON u.id = s.usuario_id
      WHERE s.token_hash = ?`,
  )
    .bind(tokenHash)
    .first();

  if (!fila) return null;
  if (fila.vencida) {
    await env.DB.prepare('DELETE FROM sesiones WHERE token_hash = ?').bind(tokenHash).run();
    return null;
  }
  return { tokenHash, usuarioId: fila.usuarioId, nombre: fila.nombre, usuario: fila.usuario };
}

// Elimina en la base la sesión de la cookie, si existe.
export async function cerrarSesion(solicitud, env) {
  const token = leerToken(solicitud);
  if (!token) return;
  const tokenHash = await hashearToken(token);
  await env.DB.prepare('DELETE FROM sesiones WHERE token_hash = ?').bind(tokenHash).run();
}
