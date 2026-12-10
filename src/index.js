import { crearError } from './dominio.js';
import { cerrarLaSesion, consultarSesion, crearUsuario, iniciarSesion } from './rutas/cuentas.js';
import { consultarDisponibilidad, listarLibros, registrarLibro } from './rutas/libros.js';
import { cambiarPassword, editarPerfil, obtenerPerfil } from './rutas/perfil.js';
import { devolverPrestamo, listarPrestamos, registrarPrestamo } from './rutas/prestamos.js';
import { leerSesion } from './sesion.js';

const CABECERAS_SEGURIDAD = {
  'Content-Security-Policy': "default-src 'self'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
};

// Cada ruta indica los métodos que acepta. Un método no listado responde 405.
// Las rutas con requiereSesion responden 401 si no hay una sesión válida.
const RUTAS = [
  {
    patron: /^\/api\/libros$/,
    metodos: {
      GET: { manejador: listarLibros },
      POST: { manejador: registrarLibro, requiereSesion: true },
    },
  },
  {
    patron: /^\/api\/libros\/([^/]+)\/disponibilidad$/,
    metodos: { GET: { manejador: consultarDisponibilidad } },
  },
  {
    patron: /^\/api\/prestamos$/,
    metodos: {
      GET: { manejador: listarPrestamos, requiereSesion: true },
      POST: { manejador: registrarPrestamo, requiereSesion: true },
    },
  },
  {
    patron: /^\/api\/prestamos\/(\d+)\/devolucion$/,
    metodos: { POST: { manejador: devolverPrestamo, requiereSesion: true } },
  },
  { patron: /^\/api\/usuarios$/, metodos: { POST: { manejador: crearUsuario } } },
  {
    patron: /^\/api\/sesion$/,
    metodos: {
      GET: { manejador: consultarSesion },
      POST: { manejador: iniciarSesion },
      DELETE: { manejador: cerrarLaSesion },
    },
  },
  {
    patron: /^\/api\/perfil$/,
    metodos: {
      GET: { manejador: obtenerPerfil, requiereSesion: true },
      PATCH: { manejador: editarPerfil, requiereSesion: true },
    },
  },
  {
    patron: /^\/api\/perfil\/password$/,
    metodos: { PUT: { manejador: cambiarPassword, requiereSesion: true } },
  },
];

function responder(estado, cuerpo, extra = {}) {
  const cabeceras = new Headers({ ...CABECERAS_SEGURIDAD, ...extra });
  if (cuerpo === undefined) {
    return new Response(null, { status: estado, headers: cabeceras });
  }
  cabeceras.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: cabeceras });
}

function noEncontrado() {
  return responder(404, crearError('NO_ENCONTRADO', 'La ruta solicitada no existe.'));
}

// Lee el cuerpo como JSON. Devuelve null si no es un objeto JSON válido o es muy grande.
async function leerJson(solicitud) {
  try {
    const texto = await solicitud.text();
    if (texto.length > 10000) return null;
    const dato = JSON.parse(texto);
    return dato !== null && typeof dato === 'object' && !Array.isArray(dato) ? dato : null;
  } catch {
    return null;
  }
}

async function atender(solicitud, env) {
  const url = new URL(solicitud.url);

  for (const ruta of RUTAS) {
    const coincidencia = ruta.patron.exec(url.pathname);
    if (!coincidencia) continue;

    const entrada = ruta.metodos[solicitud.method];
    if (!entrada) {
      return responder(
        405,
        crearError('METODO_NO_PERMITIDO', 'El método no está permitido en esta ruta.'),
        { Allow: Object.keys(ruta.metodos).join(', ') },
      );
    }

    let params;
    try {
      params = coincidencia.slice(1).map(decodeURIComponent);
    } catch {
      return noEncontrado();
    }

    let sesion = null;
    if (entrada.requiereSesion) {
      sesion = await leerSesion(solicitud, env);
      if (!sesion) {
        return responder(
          401,
          crearError('NO_AUTENTICADO', 'Debes iniciar sesión para continuar.'),
        );
      }
    }

    const { estado, cuerpo, cabeceras } = await entrada.manejador({
      solicitud,
      url,
      env,
      params,
      sesion,
      leerJson: () => leerJson(solicitud),
    });
    return responder(estado, cuerpo, cabeceras);
  }

  return noEncontrado();
}

export default {
  async fetch(solicitud, env) {
    const { pathname } = new URL(solicitud.url);
    if (!pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(solicitud);
    }

    try {
      return await atender(solicitud, env);
    } catch (error) {
      // El detalle queda solo en el registro del servidor, nunca en la respuesta.
      console.error('Error interno:', error?.message);
      return responder(
        500,
        crearError('ERROR_INTERNO', 'Ocurrió un error interno. Inténtalo de nuevo más tarde.'),
      );
    }
  },
};
