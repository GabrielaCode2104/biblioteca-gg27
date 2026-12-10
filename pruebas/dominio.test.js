import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularDisponibilidad,
  esCodigoLibroValido,
  esPasswordValida,
  esUsuarioValido,
  sonEjemplaresValidos,
} from '../src/dominio.js';

// PU01. Un código LIT-001 es válido y lit-1 no lo es.
test('PU01 código de libro', () => {
  assert.equal(esCodigoLibroValido('LIT-001'), true);
  assert.equal(esCodigoLibroValido('lit-1'), false);
});

// PU02. Ejemplares 0, 1000 o 2.5 son inválidos.
test('PU02 ejemplares', () => {
  assert.equal(sonEjemplaresValidos(0), false);
  assert.equal(sonEjemplaresValidos(1000), false);
  assert.equal(sonEjemplaresValidos(2.5), false);
  assert.equal(sonEjemplaresValidos(1), true);
  assert.equal(sonEjemplaresValidos(999), true);
});

// PU03. 5 disponibles y cantidad 5: alcanza y quedan 0. 0 disponibles y cantidad 1: falta 1.
test('PU03 disponibilidad', () => {
  assert.deepEqual(calcularDisponibilidad(5, 5), { alcanza: true, restantes: 0 });
  assert.deepEqual(calcularDisponibilidad(0, 1), { alcanza: false, faltan: 1 });
});

// PU04. Un usuario Ana o ana con espacios es inválido, y ana.gomez es válido.
test('PU04 usuario', () => {
  assert.equal(esUsuarioValido('Ana'), false);
  assert.equal(esUsuarioValido('ana gomez'), false);
  assert.equal(esUsuarioValido(' ana.gomez '), false);
  assert.equal(esUsuarioValido('ana.gomez'), true);
});

// PU05. Una contraseña sin números o de menos de 8 caracteres es inválida.
test('PU05 contraseña', () => {
  assert.equal(esPasswordValida('abcdefgh'), false); // sin números
  assert.equal(esPasswordValida('abc1234'), false); // 7 caracteres
  assert.equal(esPasswordValida('12345678'), false); // sin letras
  assert.equal(esPasswordValida('abcd1234'), true);
  assert.equal(esPasswordValida('a1'.repeat(36)), true); // 72 caracteres
  assert.equal(esPasswordValida(`${'a1'.repeat(36)}b`), false); // 73 caracteres
});
