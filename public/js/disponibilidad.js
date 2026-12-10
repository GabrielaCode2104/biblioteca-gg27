import { consultarDisponibilidad, listarLibros } from './api.js';

const estado = document.getElementById('estado');
const formulario = document.getElementById('formulario');
const selector = document.getElementById('libro');
const autor = document.getElementById('autor');
const existencias = document.getElementById('existencias');
const cantidad = document.getElementById('cantidad');
const errorCantidad = document.getElementById('error-cantidad');
const botonVerificar = document.getElementById('verificar');
const resultado = document.getElementById('resultado');
const resultadoTitulo = document.getElementById('resultado-titulo');
const resultadoMensaje = document.getElementById('resultado-mensaje');

let libros = [];

const ejemplares = (n) => (n === 1 ? '1 ejemplar' : `${n} ejemplares`);
const disponibles = (n) => (n === 1 ? '1 disponible' : `${n} disponibles`);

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
    boton.addEventListener('click', cargarLibros);
    estado.append(boton);
  }
  estado.hidden = false;
}

function libroElegido() {
  return libros.find((libro) => libro.codigo === selector.value);
}

function mostrarDatosDelLibro() {
  const libro = libroElegido();
  autor.textContent = libro.autor;
  existencias.textContent = disponibles(libro.disponibles);
}

function limpiarResultado() {
  resultado.hidden = true;
  resultadoTitulo.textContent = '';
  resultadoMensaje.replaceChildren();
}

// partes: textos sueltos o { fuerte: 'texto' } para resaltar. Todo se inserta como texto.
function mostrarResultado(alcanza, titulo, partes) {
  resultado.className = alcanza ? 'resultado' : 'resultado resultado-no';
  resultadoTitulo.textContent = titulo;
  resultadoMensaje.replaceChildren(
    ...partes.map((parte) => {
      if (typeof parte === 'string') return document.createTextNode(parte);
      const fuerte = document.createElement('strong');
      fuerte.textContent = parte.fuerte;
      return fuerte;
    }),
  );
  resultado.hidden = false;
}

function mostrarErrorCantidad(mensaje) {
  errorCantidad.textContent = mensaje;
  errorCantidad.hidden = false;
  cantidad.setAttribute('aria-invalid', 'true');
}

function quitarErrorCantidad() {
  errorCantidad.hidden = true;
  errorCantidad.textContent = '';
  cantidad.removeAttribute('aria-invalid');
}

async function cargarLibros() {
  mostrarEstado('cargando', 'Cargando libros…');
  formulario.hidden = true;
  try {
    const datos = await listarLibros();
    libros = datos.libros;
    if (libros.length === 0) {
      mostrarEstado('vacio', 'Todavía no hay libros registrados en el catálogo.');
      return;
    }
    selector.replaceChildren(
      ...libros.map((libro) => {
        const opcion = document.createElement('option');
        opcion.value = libro.codigo;
        opcion.textContent = `${libro.titulo} (${libro.codigo})`;
        return opcion;
      }),
    );
    mostrarDatosDelLibro();
    estado.hidden = true;
    formulario.hidden = false;
  } catch (error) {
    mostrarEstado('error', error.message, true);
  }
}

async function verificar(evento) {
  evento.preventDefault();
  quitarErrorCantidad();
  limpiarResultado();

  const texto = cantidad.value.trim();
  if (!/^\d+$/.test(texto) || Number(texto) < 1) {
    mostrarErrorCantidad('Ingresa una cantidad entera mayor que cero.');
    cantidad.focus();
    return;
  }

  const libro = libroElegido();
  botonVerificar.disabled = true;
  botonVerificar.textContent = 'Consultando…';
  try {
    const datos = await consultarDisponibilidad(libro.codigo, texto);
    if (datos.alcanza) {
      mostrarResultado(true, '¡Alcanzan los ejemplares!', [
        'El préstamo de ',
        { fuerte: ejemplares(datos.cantidad) },
        ` de «${libro.titulo}» es viable. `,
        datos.restantes === 1 ? 'Quedaría ' : 'Quedarían ',
        { fuerte: ejemplares(datos.restantes) },
        datos.restantes === 1 ? ' disponible en la biblioteca.' : ' disponibles en la biblioteca.',
      ]);
    } else {
      mostrarResultado(false, 'No alcanzan los ejemplares', [
        `De «${libro.titulo}» hay `,
        { fuerte: disponibles(datos.disponibles) },
        ' y se solicitan ',
        { fuerte: String(datos.cantidad) },
        '. ',
        datos.faltan === 1 ? 'Falta ' : 'Faltan ',
        { fuerte: ejemplares(datos.faltan) },
        ' para cubrir la solicitud.',
      ]);
    }
  } catch (error) {
    mostrarResultado(false, 'No se pudo consultar', [error.message]);
  } finally {
    botonVerificar.disabled = false;
    botonVerificar.textContent = 'Verificar disponibilidad';
  }
}

function cambiarCantidad(paso) {
  const actual = Number(cantidad.value);
  const base = Number.isInteger(actual) && actual >= 1 ? actual : 1;
  cantidad.value = String(Math.max(1, base + paso));
  quitarErrorCantidad();
  limpiarResultado();
}

selector.addEventListener('change', () => {
  mostrarDatosDelLibro();
  limpiarResultado();
});
cantidad.addEventListener('input', () => {
  quitarErrorCantidad();
  limpiarResultado();
});
document.getElementById('menos').addEventListener('click', () => cambiarCantidad(-1));
document.getElementById('mas').addEventListener('click', () => cambiarCantidad(1));
formulario.addEventListener('submit', verificar);

cargarLibros();
