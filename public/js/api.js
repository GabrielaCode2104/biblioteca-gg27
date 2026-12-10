// Acceso a la API. Los mensajes de error siempre llegan en español.

export class ErrorApi extends Error {
  constructor(mensaje, estado, codigo) {
    super(mensaje);
    this.estado = estado;
    this.codigo = codigo;
  }
}

async function pedir(ruta, opciones = {}) {
  let respuesta;
  try {
    respuesta = await fetch(ruta, {
      ...opciones,
      headers: { Accept: 'application/json', ...opciones.headers },
    });
  } catch {
    throw new ErrorApi(
      'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
      0,
      'SIN_CONEXION',
    );
  }

  let cuerpo = null;
  try {
    cuerpo = await respuesta.json();
  } catch {
    // La respuesta no traía JSON.
  }

  if (!respuesta.ok) {
    throw new ErrorApi(
      cuerpo?.error?.mensaje ?? 'Ocurrió un error inesperado. Inténtalo de nuevo.',
      respuesta.status,
      cuerpo?.error?.codigo,
    );
  }
  return cuerpo;
}

export function listarLibros(texto = '') {
  const parametros = new URLSearchParams();
  if (texto) parametros.set('q', texto);
  const consulta = parametros.toString();
  return pedir(`/api/libros${consulta ? `?${consulta}` : ''}`);
}

export function consultarDisponibilidad(codigo, cantidad) {
  return pedir(
    `/api/libros/${encodeURIComponent(codigo)}/disponibilidad?cantidad=${encodeURIComponent(cantidad)}`,
  );
}

function enviar(metodo, ruta, cuerpo) {
  return pedir(ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });
}

// Cuentas y sesión
export const crearUsuario = (datos) => enviar('POST', '/api/usuarios', datos);
export const iniciarSesion = (usuario, password) => enviar('POST', '/api/sesion', { usuario, password });
export const consultarSesion = () => pedir('/api/sesion');
export const cerrarSesion = () => pedir('/api/sesion', { method: 'DELETE' });

// Libros y préstamos
export const registrarLibro = (datos) => enviar('POST', '/api/libros', datos);
export const listarPrestamos = () => pedir('/api/prestamos');
export const registrarPrestamo = (datos) => enviar('POST', '/api/prestamos', datos);
export const devolverPrestamo = (id) => pedir(`/api/prestamos/${encodeURIComponent(id)}/devolucion`, { method: 'POST' });

// Perfil
export const obtenerPerfil = () => pedir('/api/perfil');
export const actualizarNombre = (nombre) => enviar('PATCH', '/api/perfil', { nombre });
export const cambiarPassword = (datos) => enviar('PUT', '/api/perfil/password', datos);
