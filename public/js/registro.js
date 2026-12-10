import { crearUsuario } from './api.js';
import {
  activarMostrarPassword,
  errorDeConfirmacion,
  errorDeNombre,
  errorDePassword,
  errorDeUsuario,
  marcarCampo,
  mostrarAviso,
  normalizar,
  ocultarAviso,
  requisitosDePassword,
} from './formularios.js';

const formulario = document.getElementById('formulario');
const aviso = document.getElementById('aviso');
const enviar = document.getElementById('enviar');
const nombre = document.getElementById('nombre');
const usuario = document.getElementById('usuario');
const password = document.getElementById('password');
const confirmacion = document.getElementById('confirmacion');
const codigo = document.getElementById('codigo');

activarMostrarPassword(document.getElementById('mostrar-password'), password);

// Cada campo con la función que devuelve su mensaje de error ('' si es válido).
const validadores = [
  [nombre, () => errorDeNombre(normalizar(nombre.value))],
  [usuario, () => errorDeUsuario(normalizar(usuario.value))],
  [password, () => errorDePassword(password.value)],
  [confirmacion, () => errorDeConfirmacion(password.value, confirmacion.value)],
  [codigo, () => (normalizar(codigo.value) === '' ? 'Ingresa el código de registro de la biblioteca.' : '')],
];

function validarCampo(campo, validar) {
  return marcarCampo(campo, validar());
}

function pintarRequisitos() {
  const cumplidos = requisitosDePassword(password.value);
  for (const item of document.querySelectorAll('#requisitos li')) {
    const cumplido = cumplidos[item.dataset.requisito];
    item.classList.toggle('requisito-cumplido', cumplido);
    item.querySelector('.requisito-marca').textContent = cumplido ? '✓' : '○';
    item.querySelector('.sr-only').textContent = cumplido ? ' (cumplido)' : ' (pendiente)';
  }
}

// Al salir de un campo se valida; si ya tenía error, se revalida mientras se escribe.
for (const [campo, validar] of validadores) {
  campo.addEventListener('blur', () => validarCampo(campo, validar));
  campo.addEventListener('input', () => {
    if (campo.hasAttribute('aria-invalid')) validarCampo(campo, validar);
  });
}
password.addEventListener('input', () => {
  pintarRequisitos();
  if (confirmacion.value !== '') validarCampo(confirmacion, validadores[3][1]);
});

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  ocultarAviso(aviso);

  const invalidos = validadores.filter(([campo, validar]) => !validarCampo(campo, validar));
  if (invalidos.length > 0) {
    invalidos[0][0].focus();
    return;
  }

  enviar.disabled = true;
  enviar.textContent = 'Creando cuenta…';
  try {
    await crearUsuario({
      nombre: normalizar(nombre.value),
      usuario: normalizar(usuario.value),
      password: password.value,
      confirmacion: confirmacion.value,
      codigo_registro: normalizar(codigo.value),
    });
    mostrarAviso(aviso, 'exito', 'Cuenta creada correctamente. Redirigiendo al acceso…');
    setTimeout(() => {
      location.href = 'acceso.html';
    }, 1500);
  } catch (error) {
    if (error.codigo === 'CODIGO_REGISTRO_INCORRECTO') {
      marcarCampo(codigo, error.message);
      codigo.focus();
    } else if (error.codigo === 'USUARIO_EXISTENTE') {
      marcarCampo(usuario, error.message);
      usuario.focus();
    } else {
      mostrarAviso(aviso, 'error', error.message);
    }
    enviar.disabled = false;
    enviar.textContent = 'Crear cuenta';
  }
});
