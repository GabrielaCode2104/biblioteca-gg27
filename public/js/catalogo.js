import { listarLibros } from './api.js';

const formulario = document.getElementById('form-busqueda');
const entrada = document.getElementById('busqueda');
const estado = document.getElementById('estado');
const contenedorTabla = document.getElementById('contenedor-tabla');
const cuerpoTabla = document.getElementById('cuerpo-tabla');

let numeroSolicitud = 0;
let temporizador = null;
let hayDatos = false;

function mostrarEstado(tipo, mensaje, conReintento = false) {
  estado.replaceChildren();
  estado.className = tipo === 'error' ? 'estado estado-error' : 'estado';
  estado.setAttribute('role', tipo === 'error' ? 'alert' : 'status');

  const texto = document.createElement('p');
  texto.textContent = mensaje;
  estado.append(texto);

  if (conReintento) {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'boton boton-primario';
    boton.textContent = 'Reintentar';
    boton.addEventListener('click', cargar);
    estado.append(boton);
  }
  estado.hidden = false;
}

function ocultarEstado() {
  estado.hidden = true;
  estado.replaceChildren();
}

function celda(texto, clase) {
  const td = document.createElement('td');
  if (clase) td.className = clase;
  td.textContent = texto;
  return td;
}

function filaDeLibro(libro) {
  const fila = document.createElement('tr');
  fila.append(
    celda(libro.codigo, 'celda-codigo'),
    celda(libro.titulo, 'celda-titulo'),
    celda(libro.autor, 'celda-autor'),
    celda(String(libro.ejemplares), 'centrado'),
    celda(String(libro.prestados), 'centrado'),
  );

  const numero = document.createElement('strong');
  numero.textContent = String(libro.disponibles);

  const insignia = document.createElement('span');
  const hay = libro.disponibles > 0;
  insignia.className = `insignia ${hay ? 'insignia-disponible' : 'insignia-agotado'}`;
  insignia.textContent = hay ? 'Disponible' : 'Agotado';

  const contenido = document.createElement('div');
  contenido.className = 'celda-disponibles';
  contenido.append(numero, insignia);

  const td = document.createElement('td');
  td.append(contenido);
  fila.append(td);
  return fila;
}

function pintarResumen(resumen) {
  document.getElementById('resumen-titulos').textContent = String(resumen.titulos);
  document.getElementById('resumen-prestados').textContent = String(resumen.prestados);
  document.getElementById('resumen-disponibles').textContent = String(resumen.disponibles);
}

function pintarLibros(libros, texto) {
  if (libros.length === 0) {
    hayDatos = false;
    contenedorTabla.hidden = true;
    cuerpoTabla.replaceChildren();
    mostrarEstado(
      'vacio',
      texto
        ? 'No se encontraron libros que coincidan con tu búsqueda.'
        : 'Todavía no hay libros registrados en el catálogo.',
    );
    return;
  }
  hayDatos = true;
  ocultarEstado();
  cuerpoTabla.replaceChildren(...libros.map(filaDeLibro));
  contenedorTabla.hidden = false;
}

async function cargar() {
  const numero = ++numeroSolicitud;
  const texto = entrada.value.trim();

  // Si ya hay una tabla a la vista se deja mientras llega la nueva respuesta.
  if (!hayDatos) mostrarEstado('cargando', 'Cargando catálogo…');

  try {
    const datos = await listarLibros(texto);
    if (numero !== numeroSolicitud) return;
    pintarResumen(datos.resumen);
    pintarLibros(datos.libros, texto);
  } catch (error) {
    if (numero !== numeroSolicitud) return;
    hayDatos = false;
    contenedorTabla.hidden = true;
    mostrarEstado('error', error.message, true);
  }
}

formulario.addEventListener('submit', (evento) => {
  evento.preventDefault();
  clearTimeout(temporizador);
  cargar();
});

entrada.addEventListener('input', () => {
  clearTimeout(temporizador);
  temporizador = setTimeout(cargar, 300);
});

cargar();
