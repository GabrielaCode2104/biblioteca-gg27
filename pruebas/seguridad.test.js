import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  compararTiempoConstante,
  generarToken,
  hashearPassword,
  hashearToken,
  verificarPassword,
} from '../src/seguridad.js';

// PU06. El hash se verifica con la misma contraseña y falla con otra.
test('PU06 verificación del hash', async () => {
  const { hash, sal } = await hashearPassword('Clave12345');
  assert.equal(await verificarPassword('Clave12345', hash, sal), true);
  assert.equal(await verificarPassword('Clave12346', hash, sal), false);
});

// PU06. Dos hashes de la misma contraseña son distintos por la sal.
test('PU06 la sal hace distintos los hashes', async () => {
  const a = await hashearPassword('Clave12345');
  const b = await hashearPassword('Clave12345');
  assert.notEqual(a.sal, b.sal);
  assert.notEqual(a.hash, b.hash);
});

// Formato descrito en RNF02: sal de 16 bytes y hash SHA-256 de 32 bytes, ambos en base64.
test('PU06 tamaños de la sal y del hash', async () => {
  const { hash, sal } = await hashearPassword('Clave12345');
  assert.equal(Buffer.from(sal, 'base64').length, 16);
  assert.equal(Buffer.from(hash, 'base64').length, 32);
});

// RNF04. Token de 32 bytes y hash SHA-256 en hexadecimal.
test('token de sesión y su hash', async () => {
  const token = generarToken();
  assert.equal(Buffer.from(token, 'base64url').length, 32);
  assert.notEqual(token, generarToken());
  const hash = await hashearToken(token);
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.equal(await hashearToken(token), hash);
});

test('comparación en tiempo constante', async () => {
  assert.equal(await compararTiempoConstante('abc', 'abc'), true);
  assert.equal(await compararTiempoConstante('abc', 'abd'), false);
  assert.equal(await compararTiempoConstante('abc', 'abcd'), false);
});
