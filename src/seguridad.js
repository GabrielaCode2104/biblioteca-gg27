// Contraseñas, tokens y comparaciones en tiempo constante. Usa solo la API estándar
// de WebCrypto, que existe tanto en Cloudflare Workers como en Node.

const ITERACIONES = 100000;
const BYTES_SAL = 16;
const BITS_HASH = 256;
const BYTES_TOKEN = 32;

const codificador = new TextEncoder();

function aBase64(bytes) {
  let texto = '';
  for (const byte of bytes) texto += String.fromCharCode(byte);
  return btoa(texto);
}

function deBase64(texto) {
  return Uint8Array.from(atob(texto), (caracter) => caracter.charCodeAt(0));
}

function aBase64Url(bytes) {
  return aBase64(bytes).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function aHexadecimal(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function sha256(texto) {
  const resumen = await crypto.subtle.digest('SHA-256', codificador.encode(texto));
  return new Uint8Array(resumen);
}

async function derivar(password, sal) {
  const clave = await crypto.subtle.importKey('raw', codificador.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: ITERACIONES },
    clave,
    BITS_HASH,
  );
  return new Uint8Array(bits);
}

// Compara dos arreglos de bytes recorriéndolos siempre completos.
export function sonIgualesBytes(a, b) {
  let diferencia = a.length ^ b.length;
  const largo = Math.max(a.length, b.length);
  for (let i = 0; i < largo; i++) {
    diferencia |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diferencia === 0;
}

// Compara dos textos en tiempo constante. Se comparan sus resúmenes SHA-256, que
// siempre miden lo mismo, para no revelar el largo del texto guardado.
export async function compararTiempoConstante(a, b) {
  const [resumenA, resumenB] = await Promise.all([sha256(String(a)), sha256(String(b))]);
  return sonIgualesBytes(resumenA, resumenB);
}

// PBKDF2 SHA-256, 100000 iteraciones, sal aleatoria de 16 bytes. Ambos en base64.
export async function hashearPassword(password) {
  const sal = crypto.getRandomValues(new Uint8Array(BYTES_SAL));
  const hash = await derivar(password, sal);
  return { hash: aBase64(hash), sal: aBase64(sal) };
}

export async function verificarPassword(password, hashGuardado, salGuardada) {
  const calculado = await derivar(password, deBase64(salGuardada));
  return sonIgualesBytes(calculado, deBase64(hashGuardado));
}

// Valores sin significado para gastar el mismo tiempo cuando el usuario no existe.
export const HASH_FALSO = aBase64(new Uint8Array(BITS_HASH / 8));
export const SAL_FALSA = aBase64(new Uint8Array(BYTES_SAL));

// Token de sesión: 32 bytes aleatorios en base64url (43 caracteres).
export function generarToken() {
  return aBase64Url(crypto.getRandomValues(new Uint8Array(BYTES_TOKEN)));
}

// En la base solo se guarda el SHA-256 del token, en hexadecimal.
export async function hashearToken(token) {
  return aHexadecimal(await sha256(token));
}
