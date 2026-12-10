// Menú de la cabecera. Consulta la sesión y, si hay una, muestra el menú del bibliotecario.
// Las pantallas con sesión llevan data-requiere-sesion en el body: sin sesión van a acceso.html.
// La protección real está en la API.
import { cerrarSesion, consultarSesion } from './api.js';

const ENLACES = [
  { pagina: 'catalogo', texto: 'Catálogo', href: 'index.html' },
  { pagina: 'disponibilidad', texto: 'Disponibilidad', href: 'disponibilidad.html' },
  { pagina: 'nuevo-libro', texto: 'Nuevo libro', href: 'nuevo-libro.html' },
  { pagina: 'prestamos', texto: 'Préstamos', href: 'prestamos.html' },
];

function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

// Iniciales para el círculo del menú: primera letra de las dos primeras palabras,
// o las dos primeras letras si el nombre es de una sola palabra.
function iniciales(nombre) {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  const letras = (texto) => Array.from(texto);
  const resultado =
    palabras.length >= 2
      ? letras(palabras[0])[0] + letras(palabras[1])[0]
      : letras(palabras[0] ?? '').slice(0, 2).join('');
  return resultado.toLocaleUpperCase('es');
}

function construirNavegacion(paginaActual) {
  const navegacion = crear('nav', 'navegacion');
  navegacion.setAttribute('aria-label', 'Navegación principal');
  for (const enlace of ENLACES) {
    const a = crear('a', '', enlace.texto);
    a.href = enlace.href;
    if (enlace.pagina === paginaActual) a.setAttribute('aria-current', 'page');
    navegacion.append(a);
  }
  return navegacion;
}

function construirMenuUsuario(nombre) {
  const contenedor = crear('div', 'menu-usuario');

  const boton = crear('button', 'menu-usuario-boton');
  boton.type = 'button';
  boton.setAttribute('aria-expanded', 'false');
  boton.setAttribute('aria-controls', 'menu-usuario-lista');
  const avatar = crear('span', 'avatar', iniciales(nombre));
  avatar.setAttribute('aria-hidden', 'true');
  const textoNombre = crear('span', 'menu-usuario-nombre', nombre);
  textoNombre.title = nombre;
  boton.append(avatar, textoNombre);

  const lista = crear('div', 'menu-usuario-lista');
  lista.id = 'menu-usuario-lista';
  lista.hidden = true;

  const perfil = crear('a', 'menu-usuario-item', 'Mi perfil');
  perfil.href = 'perfil.html';

  const salir = crear('button', 'menu-usuario-item', 'Cerrar sesión');
  salir.type = 'button';

  const problema = crear('p', 'menu-usuario-error');
  problema.hidden = true;

  lista.append(perfil, salir, problema);
  contenedor.append(boton, lista);

  function abrir(abierto) {
    lista.hidden = !abierto;
    boton.setAttribute('aria-expanded', String(abierto));
  }

  boton.addEventListener('click', () => abrir(lista.hidden));
  document.addEventListener('click', (evento) => {
    if (!contenedor.contains(evento.target)) abrir(false);
  });
  contenedor.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && !lista.hidden) {
      abrir(false);
      boton.focus();
    }
  });
  contenedor.addEventListener('focusout', (evento) => {
    if (evento.relatedTarget && !contenedor.contains(evento.relatedTarget)) abrir(false);
  });

  salir.addEventListener('click', async () => {
    salir.disabled = true;
    problema.hidden = true;
    try {
      await cerrarSesion();
      location.href = 'acceso.html';
    } catch (error) {
      problema.textContent = error.message;
      problema.hidden = false;
      salir.disabled = false;
    }
  });

  // Cuando el bibliotecario cambia su nombre en Mi perfil, el menú se actualiza.
  document.addEventListener('nombre-actualizado', (evento) => {
    textoNombre.textContent = evento.detail;
    textoNombre.title = evento.detail;
    avatar.textContent = iniciales(evento.detail);
  });

  return contenedor;
}

function mostrarMenuConSesion(sesion) {
  const interior = document.querySelector('.cabecera-interior');
  if (!interior) return;

  const marca = crear('a', 'marca', 'Biblioteca Comunitaria GG27');
  marca.href = 'index.html';

  interior.classList.add('cabecera-sesion');
  interior.replaceChildren(
    marca,
    construirNavegacion(document.body.dataset.pagina),
    construirMenuUsuario(sesion.nombre),
  );
}

async function iniciar() {
  let sesion = { autenticado: false };
  try {
    sesion = await consultarSesion();
  } catch {
    // Sin respuesta del servidor se trata como sin sesión.
  }

  if (sesion.autenticado) {
    mostrarMenuConSesion(sesion);
  } else if ('requiereSesion' in document.body.dataset) {
    location.replace('acceso.html');
  }
}

iniciar();
