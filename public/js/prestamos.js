import { devolverPrestamo, listarLibros, listarPrestamos, registrarPrestamo } from './api.js';
import {
  errorDeCantidad,
  errorDeLector,
  fechaLarga,
  marcarCampo,
  mostrarAviso,
  normalizar,
  ocultarAviso,
} from './formularios.js';

const formulario = document.getElementById('formulario');
const selector = document.getElementById('libro');
const lector = document.getElementById('lector');
const cantidad = document.getElementById('cantidad');
const enviar = document.getElementById('enviar');
const aviso = document.getElementById('aviso');
const avisoTabla = document.getElementById('aviso-tabla');
const contador = document.getElementById('contador');
const estado = document.getElementById('estado');
const contenedorTabla = document.getElementById('contenedor-tabla');
const cuerpoTabla = document.getElementById('cuerpo-tabla');

const ejemplares = (n) => (n === 1 ? '1 ejemplar' : `${n} ejemplares`);
const disponibles = (n) => (n === 1 ? '1 disponible' : `${n} disponibles`);

// Si la sesión venció, se vuelve al acceso. Devuelve true cuando redirige.
function sesionVencida(error) {
  if (error.estado !== 401) return false;
  location.replace('acceso.html');
  return true;
}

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
    boton.addEventListener('click', cargarPrestamos);
    estado.append(boton);
  }
  estado.hidden = false;
}

// ---- Selector de libros ----

async function cargarLibros() {
  try {
    const { libros } = await listarLibros();
    const elegido = selector.value;
    const opciones = libros.map((libro) => {
      const opcion = document.createElement('option');
      opcion.value = libro.codigo;
      opcion.textContent = `${libro.titulo} — ${libro.autor} (${disponibles(libro.disponibles)})`;
      return opcion;
    });
    const primera = document.createElement('option');
    primera.value = '';
    primera.textContent =
      libros.length === 0
        ? 'Todavía no hay libros en el catálogo'
        : 'Selecciona un libro del catálogo…';
    selector.replaceChildren(primera, ...opciones);
    selector.value = libros.some((libro) => libro.codigo === elegido) ? elegido : '';
  } catch (error) {
    if (sesionVencida(error)) return;
    const opcion = document.createElement('option');
    opcion.value = '';
    opcion.textContent = 'No se pudo cargar la lista de libros';
    selector.replaceChildren(opcion);
    mostrarAviso(aviso, 'error', `${error.message} Recarga la página para intentarlo de nuevo.`);
  }
}

// ---- Lista de préstamos activos ----

function celda(texto, clase) {
  const td = document.createElement('td');
  if (clase) td.className = clase;
  td.textContent = texto;
  return td;
}

function filaDePrestamo(prestamo) {
  const fila = document.createElement('tr');

  const celdaLibro = document.createElement('td');
  const titulo = document.createElement('span');
  titulo.className = 'celda-titulo';
  titulo.textContent = prestamo.titulo;
  const codigo = document.createElement('span');
  codigo.className = 'texto-secundario';
  codigo.textContent = prestamo.codigo_libro;
  celdaLibro.append(titulo, codigo);

  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'boton boton-contorno boton-devolver';
  boton.textContent = 'Devolver';
  boton.setAttribute(
    'aria-label',
    `Devolver ${ejemplares(prestamo.cantidad)} de «${prestamo.titulo}» prestados a ${prestamo.lector}`,
  );
  boton.addEventListener('click', () => devolver(prestamo, boton));
  const celdaAccion = document.createElement('td');
  celdaAccion.append(boton);

  fila.append(
    celdaLibro,
    celda(prestamo.lector, 'celda-autor'),
    celda(String(prestamo.cantidad), 'centrado'),
    celda(fechaLarga(prestamo.fecha_prestamo), 'celda-codigo'),
    celda(prestamo.registrado_por ?? 'Sin registro', 'celda-autor'),
    celdaAccion,
  );
  return fila;
}

async function cargarPrestamos() {
  mostrarEstado('cargando', 'Cargando préstamos…');
  contenedorTabla.hidden = true;
  contador.hidden = true;
  try {
    const { prestamos } = await listarPrestamos();
    contador.textContent =
      prestamos.length === 1 ? '1 préstamo en curso' : `${prestamos.length} préstamos en curso`;
    contador.hidden = false;

    if (prestamos.length === 0) {
      cuerpoTabla.replaceChildren();
      mostrarEstado('vacio', 'No hay préstamos activos en este momento.');
      return;
    }
    cuerpoTabla.replaceChildren(...prestamos.map(filaDePrestamo));
    estado.hidden = true;
    contenedorTabla.hidden = false;
  } catch (error) {
    if (sesionVencida(error)) return;
    mostrarEstado('error', error.message, true);
  }
}

async function devolver(prestamo, boton) {
  ocultarAviso(avisoTabla);
  boton.disabled = true;
  boton.textContent = 'Devolviendo…';
  try {
    const resultado = await devolverPrestamo(prestamo.id);
    mostrarAviso(
      avisoTabla,
      'exito',
      `Devolución registrada: ${ejemplares(prestamo.cantidad)} de «${prestamo.titulo}». Ahora hay ${disponibles(resultado.disponibles)}.`,
    );
  } catch (error) {
    if (sesionVencida(error)) return;
    mostrarAviso(avisoTabla, 'error', error.message);
  }
  // Se recargan ambas listas: así se ve el estado real aunque haya fallado.
  await Promise.all([cargarPrestamos(), cargarLibros()]);
}

// ---- Formulario de préstamo ----

const validadores = [
  [selector, () => (selector.value === '' ? 'Selecciona un libro del catálogo.' : '')],
  [lector, () => errorDeLector(normalizar(lector.value))],
  [cantidad, () => errorDeCantidad(cantidad.value.trim())],
];

for (const [campo, validar] of validadores) {
  campo.addEventListener('blur', () => marcarCampo(campo, validar()));
  campo.addEventListener('input', () => {
    if (campo.hasAttribute('aria-invalid')) marcarCampo(campo, validar());
  });
}
selector.addEventListener('change', () => {
  if (selector.hasAttribute('aria-invalid')) marcarCampo(selector, validadores[0][1]());
});

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  ocultarAviso(aviso);

  const invalidos = validadores.filter(([campo, validar]) => !marcarCampo(campo, validar()));
  if (invalidos.length > 0) {
    invalidos[0][0].focus();
    return;
  }

  enviar.disabled = true;
  enviar.textContent = 'Registrando…';
  try {
    const prestamo = await registrarPrestamo({
      codigo_libro: selector.value,
      lector: normalizar(lector.value),
      cantidad: Number(cantidad.value.trim()),
    });
    formulario.reset();
    cantidad.value = '1';
    mostrarAviso(
      aviso,
      'exito',
      `Préstamo registrado: ${ejemplares(prestamo.cantidad)} de «${prestamo.titulo}» para ${prestamo.lector}. Quedan ${disponibles(prestamo.disponibles)}.`,
    );
    await Promise.all([cargarPrestamos(), cargarLibros()]);
  } catch (error) {
    if (sesionVencida(error)) return;
    mostrarAviso(aviso, 'error', error.message);
    await cargarLibros();
  } finally {
    enviar.disabled = false;
    enviar.textContent = 'Registrar préstamo';
  }
});

cargarLibros();
cargarPrestamos();
