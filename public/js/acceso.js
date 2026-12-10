import { iniciarSesion } from './api.js';
import { activarMostrarPassword, mostrarAviso, ocultarAviso } from './formularios.js';

const formulario = document.getElementById('formulario');
const usuario = document.getElementById('usuario');
const password = document.getElementById('password');
const aviso = document.getElementById('aviso');
const enviar = document.getElementById('enviar');

activarMostrarPassword(document.getElementById('mostrar-password'), password);

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  ocultarAviso(aviso);

  if (usuario.value.trim() === '' || password.value === '') {
    mostrarAviso(aviso, 'error', 'Ingresa tu usuario y tu contraseña.');
    (usuario.value.trim() === '' ? usuario : password).focus();
    return;
  }

  enviar.disabled = true;
  enviar.textContent = 'Ingresando…';
  try {
    await iniciarSesion(usuario.value.trim(), password.value);
    location.href = 'index.html';
  } catch (error) {
    mostrarAviso(aviso, 'error', error.message);
    password.value = '';
    password.focus();
    enviar.disabled = false;
    enviar.textContent = 'Ingresar';
  }
});
