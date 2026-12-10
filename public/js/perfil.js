import { actualizarNombre, cambiarPassword, obtenerPerfil } from './api.js';
import {
  errorDeConfirmacion,
  errorDeNombre,
  errorDePassword,
  fechaLarga,
  fechaYHora,
  marcarCampo,
  mostrarAviso,
  normalizar,
  ocultarAviso,
} from './formularios.js';

const estado = document.getElementById('estado');
const perfil = document.getElementById('perfil');

const formNombre = document.getElementById('form-nombre');
const nombre = document.getElementById('nombre');
const avisoNombre = document.getElementById('aviso-nombre');
const enviarNombre = document.getElementById('enviar-nombre');

const formPassword = document.getElementById('form-password');
const actual = document.getElementById('actual');
const nueva = document.getElementById('nueva');
const confirmacion = document.getElementById('confirmacion');
const avisoPassword = document.getElementById('aviso-password');
const enviarPassword = document.getElementById('enviar-password');

function mostrarEstado(tipo, mensaje, conReintento = false) {
  estado.replaceChildren();
  estado.className = tipo === 'error' ? 'panel-estado panel-estado-error' : 'panel-estado';
  estado.setAttribute('role', tipo === 'error' ? 'alert' : 'status');

  const texto = document.createElement('p');
  texto.textContent = mensaje;
  estado.append(texto);

  if (conReintento) {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'boton boton-primario';
    boton.textContent = 'Reintentar';
    boton.addEventListener('click', cargarPerfil);
    estado.append(boton);
  }
  estado.hidden = false;
}

function pintarNombre(texto) {
  document.getElementById('perfil-nombre').textContent = texto;
  nombre.value = texto;
}

function pintarPerfil(datos) {
  pintarNombre(datos.nombre);
  document.getElementById('perfil-usuario').textContent = `@${datos.usuario}`;
  document.getElementById('perfil-alta').textContent = fechaLarga(datos.creado_en);
  document.getElementById('perfil-acceso').textContent = datos.ultimo_acceso
    ? fechaYHora(datos.ultimo_acceso)
    : 'Sin registro';
  document.getElementById('perfil-prestamos').textContent = String(datos.prestamos_registrados);
}

async function cargarPerfil() {
  mostrarEstado('cargando', 'Cargando tu perfil…');
  perfil.hidden = true;
  try {
    pintarPerfil(await obtenerPerfil());
    estado.hidden = true;
    perfil.hidden = false;
  } catch (error) {
    if (error.estado === 401) {
      location.replace('acceso.html');
      return;
    }
    mostrarEstado('error', error.message, true);
  }
}

// Editar nombre
nombre.addEventListener('blur', () => marcarCampo(nombre, errorDeNombre(normalizar(nombre.value))));

formNombre.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  ocultarAviso(avisoNombre);

  const texto = normalizar(nombre.value);
  if (!marcarCampo(nombre, errorDeNombre(texto))) {
    nombre.focus();
    return;
  }

  enviarNombre.disabled = true;
  enviarNombre.textContent = 'Guardando…';
  try {
    const datos = await actualizarNombre(texto);
    pintarNombre(datos.nombre);
    document.dispatchEvent(new CustomEvent('nombre-actualizado', { detail: datos.nombre }));
    mostrarAviso(avisoNombre, 'exito', 'Nombre actualizado correctamente.');
  } catch (error) {
    if (error.estado === 401) {
      location.replace('acceso.html');
      return;
    }
    mostrarAviso(avisoNombre, 'error', error.message);
  } finally {
    enviarNombre.disabled = false;
    enviarNombre.textContent = 'Guardar cambios';
  }
});

// Cambiar contraseña
const validadoresPassword = [
  [actual, () => (actual.value === '' ? 'Ingresa tu contraseña actual.' : '')],
  [nueva, () => errorDePassword(nueva.value)],
  [confirmacion, () => errorDeConfirmacion(nueva.value, confirmacion.value)],
];

for (const [campo, validar] of validadoresPassword) {
  campo.addEventListener('blur', () => marcarCampo(campo, validar()));
  campo.addEventListener('input', () => {
    if (campo.hasAttribute('aria-invalid')) marcarCampo(campo, validar());
  });
}

formPassword.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  ocultarAviso(avisoPassword);

  const invalidos = validadoresPassword.filter(([campo, validar]) => !marcarCampo(campo, validar()));
  if (invalidos.length > 0) {
    invalidos[0][0].focus();
    return;
  }

  enviarPassword.disabled = true;
  enviarPassword.textContent = 'Actualizando…';
  try {
    await cambiarPassword({
      actual: actual.value,
      nueva: nueva.value,
      confirmacion: confirmacion.value,
    });
    formPassword.reset();
    mostrarAviso(
      avisoPassword,
      'exito',
      'Contraseña actualizada correctamente. Se cerraron tus otras sesiones.',
    );
  } catch (error) {
    if (error.codigo === 'PASSWORD_ACTUAL_INCORRECTA') {
      marcarCampo(actual, error.message);
      actual.focus();
    } else if (error.estado === 401) {
      location.replace('acceso.html');
      return;
    } else {
      mostrarAviso(avisoPassword, 'error', error.message);
    }
  } finally {
    enviarPassword.disabled = false;
    enviarPassword.textContent = 'Actualizar contraseña';
  }
});

cargarPerfil();
