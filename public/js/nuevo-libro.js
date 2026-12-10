import { registrarLibro } from './api.js';
import {
  errorDeAutor,
  errorDeCodigoLibro,
  errorDeEjemplares,
  errorDeTitulo,
  marcarCampo,
  mostrarAviso,
  normalizar,
  ocultarAviso,
} from './formularios.js';

const formulario = document.getElementById('formulario');
const aviso = document.getElementById('aviso');
const enviar = document.getElementById('enviar');
const codigo = document.getElementById('codigo');
const titulo = document.getElementById('titulo');
const autor = document.getElementById('autor');
const ejemplares = document.getElementById('ejemplares');

// Cada campo con la función que devuelve su mensaje de error ('' si es válido).
const validadores = [
  [codigo, () => errorDeCodigoLibro(normalizar(codigo.value))],
  [titulo, () => errorDeTitulo(normalizar(titulo.value))],
  [autor, () => errorDeAutor(normalizar(autor.value))],
  [ejemplares, () => errorDeEjemplares(ejemplares.value.trim())],
];

// Al salir de un campo se valida; si ya tenía error, se revalida mientras se escribe.
for (const [campo, validar] of validadores) {
  campo.addEventListener('blur', () => marcarCampo(campo, validar()));
  campo.addEventListener('input', () => {
    if (campo.hasAttribute('aria-invalid')) marcarCampo(campo, validar());
  });
}

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  ocultarAviso(aviso);

  const invalidos = validadores.filter(([campo, validar]) => !marcarCampo(campo, validar()));
  if (invalidos.length > 0) {
    mostrarAviso(aviso, 'error', 'Corrige los campos marcados antes de guardar el libro.');
    invalidos[0][0].focus();
    return;
  }

  enviar.disabled = true;
  enviar.textContent = 'Guardando…';
  try {
    const libro = await registrarLibro({
      codigo: normalizar(codigo.value),
      titulo: normalizar(titulo.value),
      autor: normalizar(autor.value),
      ejemplares: Number(ejemplares.value.trim()),
    });
    formulario.reset();
    mostrarAviso(
      aviso,
      'exito',
      `Libro registrado correctamente: ${libro.codigo}, «${libro.titulo}», ${libro.ejemplares} ${
        libro.ejemplares === 1 ? 'ejemplar' : 'ejemplares'
      }.`,
    );
    codigo.focus();
  } catch (error) {
    if (error.estado === 401) {
      location.replace('acceso.html');
      return;
    }
    if (error.codigo === 'LIBRO_EXISTENTE') {
      marcarCampo(codigo, error.message);
      codigo.focus();
    } else {
      mostrarAviso(aviso, 'error', error.message);
    }
  } finally {
    enviar.disabled = false;
    enviar.textContent = 'Guardar libro';
  }
});
