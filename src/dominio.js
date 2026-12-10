// Validaciones y cálculos puros. No depende de Cloudflare.

const FORMATO_CODIGO = /^[A-Z]{3}-\d{3}$/;

export function esCodigoLibroValido(codigo) {
  return typeof codigo === 'string' && FORMATO_CODIGO.test(codigo);
}

// Ejemplares: entero de 1 a 999.
export function sonEjemplaresValidos(valor) {
  return Number.isInteger(valor) && valor >= 1 && valor <= 999;
}

// Convierte un texto (por ejemplo, de la URL) en un entero mayor que cero.
// Devuelve null si el texto no es un entero positivo.
export function leerEnteroPositivo(texto) {
  if (typeof texto !== 'string') return null;
  const limpio = texto.trim();
  if (!/^\d+$/.test(limpio)) return null;
  const numero = Number(limpio);
  return Number.isSafeInteger(numero) && numero > 0 ? numero : null;
}

export function calcularDisponibles(libro) {
  return libro.ejemplares - libro.prestados;
}

// Para una cantidad pedida, indica si alcanza y cuántos quedan o cuántos faltan.
export function calcularDisponibilidad(disponibles, cantidad) {
  if (cantidad <= disponibles) {
    return { alcanza: true, restantes: disponibles - cantidad };
  }
  return { alcanza: false, faltan: cantidad - disponibles };
}

// Filtra por texto contenido en el título o el autor, sin distinguir mayúsculas.
export function filtrarLibros(libros, texto) {
  const buscado = String(texto ?? '').trim().toLowerCase();
  if (buscado === '') return libros;
  return libros.filter(
    (libro) =>
      libro.titulo.toLowerCase().includes(buscado) ||
      libro.autor.toLowerCase().includes(buscado),
  );
}

// Resumen: total de títulos, ejemplares prestados y ejemplares disponibles.
export function resumirCatalogo(libros) {
  let prestados = 0;
  let disponibles = 0;
  for (const libro of libros) {
    prestados += libro.prestados;
    disponibles += calcularDisponibles(libro);
  }
  return { titulos: libros.length, prestados, disponibles };
}

// ---- Cuentas ----

const FORMATO_USUARIO = /^[a-z0-9._]{4,30}$/;

// Los textos se recortan antes de validar. Las contraseñas no se recortan.
export function normalizarTexto(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}

// Nombre de 3 a 80 caracteres.
export function esNombreValido(nombre) {
  return typeof nombre === 'string' && nombre.length >= 3 && nombre.length <= 80;
}

// Usuario de 4 a 30 caracteres: letras minúsculas, números, punto o guion bajo.
export function esUsuarioValido(usuario) {
  return typeof usuario === 'string' && FORMATO_USUARIO.test(usuario);
}

// Contraseña de 8 a 72 caracteres con al menos una letra y un número.
export function esPasswordValida(password) {
  return (
    typeof password === 'string' &&
    password.length >= 8 &&
    password.length <= 72 &&
    /\p{L}/u.test(password) &&
    /\d/.test(password)
  );
}

// Mensajes de error para el usuario. Devuelven '' cuando el dato es válido.
export function errorDeNombre(nombre) {
  return esNombreValido(nombre) ? '' : 'El nombre debe tener entre 3 y 80 caracteres.';
}

export function errorDeUsuario(usuario) {
  return esUsuarioValido(usuario)
    ? ''
    : 'El usuario debe tener de 4 a 30 caracteres: letras minúsculas, números, punto o guion bajo.';
}

export function errorDePassword(password) {
  return esPasswordValida(password)
    ? ''
    : 'La contraseña debe tener de 8 a 72 caracteres, con al menos una letra y un número.';
}

export function errorDeConfirmacion(password, confirmacion) {
  return password === confirmacion ? '' : 'La confirmación no coincide con la contraseña.';
}

// ---- Libros y préstamos ----

// Título de 1 a 150 caracteres y autor de 1 a 100 (ya recortados).
export function esTituloValido(titulo) {
  return typeof titulo === 'string' && titulo.length >= 1 && titulo.length <= 150;
}

export function esAutorValido(autor) {
  return typeof autor === 'string' && autor.length >= 1 && autor.length <= 100;
}

// Lector de 3 a 80 caracteres (ya recortado).
export function esLectorValido(lector) {
  return typeof lector === 'string' && lector.length >= 3 && lector.length <= 80;
}

// Cantidad: entero mayor que cero. No hay otro máximo que los disponibles (RN01).
export function esCantidadValida(cantidad) {
  return Number.isSafeInteger(cantidad) && cantidad > 0;
}

export function errorDeCodigoLibro(codigo) {
  return esCodigoLibroValido(codigo)
    ? ''
    : 'El código debe tener tres letras mayúsculas, un guion y tres dígitos, por ejemplo LIT-001.';
}

export function errorDeTitulo(titulo) {
  return esTituloValido(titulo) ? '' : 'El título debe tener entre 1 y 150 caracteres.';
}

export function errorDeAutor(autor) {
  return esAutorValido(autor) ? '' : 'El autor debe tener entre 1 y 100 caracteres.';
}

export function errorDeEjemplares(ejemplares) {
  return sonEjemplaresValidos(ejemplares)
    ? ''
    : 'Los ejemplares deben ser un número entero de 1 a 999.';
}

export function errorDeLector(lector) {
  return esLectorValido(lector) ? '' : 'El nombre del lector debe tener entre 3 y 80 caracteres.';
}

export function errorDeCantidad(cantidad) {
  return esCantidadValida(cantidad) ? '' : 'La cantidad debe ser un número entero mayor que cero.';
}

// Forma común de los errores de la API.
export function crearError(codigo, mensaje) {
  return { error: { codigo, mensaje } };
}
