// Validaciones y ayudas comunes de los formularios. Repiten las reglas del servidor
// (SPEC.md sección 8) para dar mensajes inmediatos; la validación que cuenta es la del servidor.

export const normalizar = (texto) => texto.trim();

export function errorDeNombre(nombre) {
  return nombre.length >= 3 && nombre.length <= 80
    ? ''
    : 'El nombre debe tener entre 3 y 80 caracteres.';
}

export function errorDeUsuario(usuario) {
  return /^[a-z0-9._]{4,30}$/.test(usuario)
    ? ''
    : 'El usuario debe tener de 4 a 30 caracteres: letras minúsculas, números, punto o guion bajo.';
}

// Cada requisito de la contraseña por separado, para mostrar el avance mientras se escribe.
export function requisitosDePassword(password) {
  return {
    longitud: password.length >= 8 && password.length <= 72,
    letra: /\p{L}/u.test(password),
    numero: /\d/.test(password),
  };
}

export function errorDePassword(password) {
  const { longitud, letra, numero } = requisitosDePassword(password);
  return longitud && letra && numero
    ? ''
    : 'La contraseña debe tener de 8 a 72 caracteres, con al menos una letra y un número.';
}

export function errorDeConfirmacion(password, confirmacion) {
  return password === confirmacion ? '' : 'La confirmación no coincide con la contraseña.';
}

// ---- Libros y préstamos (los campos numéricos llegan como texto) ----

export function errorDeCodigoLibro(codigo) {
  return /^[A-Z]{3}-\d{3}$/.test(codigo)
    ? ''
    : 'El código debe tener tres letras mayúsculas, un guion y tres dígitos, por ejemplo LIT-001.';
}

export function errorDeTitulo(titulo) {
  return titulo.length >= 1 && titulo.length <= 150
    ? ''
    : 'El título debe tener entre 1 y 150 caracteres.';
}

export function errorDeAutor(autor) {
  return autor.length >= 1 && autor.length <= 100
    ? ''
    : 'El autor debe tener entre 1 y 100 caracteres.';
}

export function errorDeEjemplares(texto) {
  return /^\d+$/.test(texto) && Number(texto) >= 1 && Number(texto) <= 999
    ? ''
    : 'Los ejemplares deben ser un número entero de 1 a 999.';
}

export function errorDeLector(lector) {
  return lector.length >= 3 && lector.length <= 80
    ? ''
    : 'El nombre del lector debe tener entre 3 y 80 caracteres.';
}

export function errorDeCantidad(texto) {
  return /^\d+$/.test(texto) && Number(texto) >= 1 && Number.isSafeInteger(Number(texto))
    ? ''
    : 'La cantidad debe ser un número entero mayor que cero.';
}

// Las fechas llegan de la base en UTC con el formato "2026-12-09 14:20:08".
export function aFecha(texto) {
  return new Date(`${texto.replace(' ', 'T')}Z`);
}

export function fechaLarga(texto) {
  return aFecha(texto).toLocaleDateString('es', { dateStyle: 'long' });
}

export function fechaYHora(texto) {
  return aFecha(texto).toLocaleString('es', { dateStyle: 'long', timeStyle: 'short' });
}

// Muestra u oculta el mensaje de error de un campo y marca el campo como inválido.
export function marcarCampo(campo, mensaje) {
  const error = document.getElementById(`error-${campo.id}`);
  if (mensaje) {
    error.textContent = mensaje;
    error.hidden = false;
    campo.setAttribute('aria-invalid', 'true');
  } else {
    error.textContent = '';
    error.hidden = true;
    campo.removeAttribute('aria-invalid');
  }
  return mensaje === '';
}

// Aviso general del formulario. tipo: 'error' o 'exito'.
export function mostrarAviso(aviso, tipo, mensaje) {
  aviso.className = `aviso aviso-${tipo}`;
  aviso.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
  aviso.textContent = mensaje;
  aviso.hidden = false;
}

export function ocultarAviso(aviso) {
  aviso.hidden = true;
  aviso.textContent = '';
}

// Botón "Mostrar" / "Ocultar" de un campo de contraseña.
export function activarMostrarPassword(boton, campo) {
  boton.addEventListener('click', () => {
    const visible = campo.type === 'text';
    campo.type = visible ? 'password' : 'text';
    boton.textContent = visible ? 'Mostrar' : 'Ocultar';
    boton.setAttribute('aria-label', visible ? 'Mostrar contraseña' : 'Ocultar contraseña');
    boton.setAttribute('aria-pressed', String(!visible));
  });
}
