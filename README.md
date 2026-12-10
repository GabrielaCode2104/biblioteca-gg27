# Biblioteca Comunitaria GG27

Aplicación web para que una biblioteca comunitaria publique su catálogo y para que sus bibliotecarios registren libros, préstamos y devoluciones.

- **Público (sin cuenta):** ver el catálogo y consultar si hay ejemplares suficientes de un libro.
- **Bibliotecarios (con cuenta):** registrar libros nuevos, registrar préstamos, registrar devoluciones y ver quién registró cada préstamo. También pueden editar su nombre y cambiar su contraseña.

La fuente de verdad del comportamiento es `SPEC.md` (versión 1.3). Este archivo solo resume cómo está hecho y cómo usarlo.

## URL pública

https://biblioteca-gg27.angelica-gomez-27.workers.dev

## Arquitectura

Sin frameworks. Todo corre en Cloudflare.

| Pieza | Qué hace |
|---|---|
| Cloudflare Worker (`src/index.js`) | Atiende solo las rutas `/api/*`. Tiene una tabla de rutas, y cada ruta dice qué métodos acepta y si exige sesión. |
| Archivos estáticos (`public/`) | Páginas HTML, CSS y JavaScript del navegador (módulos ES). Cloudflare los sirve directamente. |
| Base D1 (`biblioteca-gg27`) | SQLite administrado por Cloudflare: `libros`, `prestamos`, `usuarios` y `sesiones`. |

Estructura principal:

```
src/
  index.js          tabla de rutas y respuestas
  dominio.js        validaciones y cálculo de disponibles
  seguridad.js      hash de contraseñas y tokens
  sesion.js         lectura y creación de sesiones
  rutas/            libros, préstamos, cuentas, perfil
public/             páginas, css/, js/ y favicon.svg
pruebas/            pruebas unitarias (node:test)
schema.sql          tablas, restricciones y disparadores
semillas.sql        datos iniciales (5 libros y 3 préstamos)
wrangler.jsonc      configuración del Worker y de la D1
```

La disponibilidad no se guarda: se calcula como `ejemplares - prestados`. Los disparadores de la base mantienen `prestados` al día cuando se registra o se devuelve un préstamo, y una restricción impide que `prestados` supere a `ejemplares`, incluso si dos personas prestan a la vez.

## Cómo ejecutar en local

Requisitos: Node.js y una cuenta de Cloudflare solo para desplegar.

1. Instalar dependencias: `npm install`
2. Crear el archivo `.dev.vars` con una línea `CODIGO_REGISTRO=<código que tú elijas>`. Este archivo no se sube a ningún lado (está en `.gitignore`).
3. Crear las tablas y los datos en la D1 local:
   ```
   npx wrangler d1 execute biblioteca-gg27 --local --file=schema.sql
   npx wrangler d1 execute biblioteca-gg27 --local --file=semillas.sql
   ```
4. Levantar el servidor: `npm run dev` y abrir http://localhost:8787
5. Pruebas unitarias: `npm test`

## Cómo desplegar

1. Comprobar la cuenta conectada: `npx wrangler whoami` (si no hay sesión, `npx wrangler login`).
2. La primera vez, aplicar la estructura y los datos a la base remota:
   ```
   npx wrangler d1 execute biblioteca-gg27 --remote --file=schema.sql
   npx wrangler d1 execute biblioteca-gg27 --remote --file=semillas.sql
   ```
3. Cargar el código de registro como secreto del Worker (lo escribe el dueño, nunca se guarda en el proyecto):
   `npx wrangler secret put CODIGO_REGISTRO`
4. Desplegar: `npx wrangler deploy`

## Resumen de seguridad

- **Contraseñas:** nunca se guardan en texto plano. Se guarda un hash PBKDF2-SHA256 (100 000 iteraciones) con una sal aleatoria de 16 bytes por usuario. La comparación es en tiempo constante.
- **Sesiones:** la cookie `sesion` es `HttpOnly`, `Secure` y `SameSite=Strict`, y dura 8 horas. El token es aleatorio de 32 bytes; en la base solo se guarda su hash SHA-256.
- **Registro de cuentas:** exige un código de registro entregado por la biblioteca, guardado como secreto del Worker.
- **Inicio de sesión:** el mensaje de error es el mismo si el usuario no existe o la contraseña es incorrecta. Tras 5 intentos fallidos, la cuenta se bloquea 15 minutos.
- **Rutas protegidas:** registrar libros, préstamos y devoluciones, y el perfil, responden 401 sin sesión.
- **Navegador:** política de contenido `default-src 'self'` (sin scripts ni estilos en línea, sin recursos externos), `X-Content-Type-Options: nosniff` y `Referrer-Policy: same-origin`. La interfaz escribe con `textContent`, nunca con `innerHTML`.
- **Base de datos:** todas las consultas usan parámetros, no se arman con texto del usuario.
- **Errores:** las respuestas de error no revelan detalles internos.

## Limitaciones conocidas

- **Cambio de contraseña sin tope de intentos:** al cambiar la contraseña se pide la actual, pero no hay límite de intentos fallidos en esa operación. Alguien con una sesión abierta podría probar contraseñas sin que la cuenta se bloquee.
- **Bloqueo por intentos fallidos verificado solo en local:** la prueba de los 5 intentos y del bloqueo de 15 minutos se hizo contra el servidor local. En producción no se probó, para no bloquear cuentas reales.
- **Pruebas en producción acotadas:** solo se verificaron rutas de lectura y rechazos (sin sesión, código de registro incorrecto, usuario inexistente).
- **Sin recuperación de contraseña:** no existe un flujo para recuperarla.
- **Sin roles:** todas las cuentas de bibliotecario pueden hacer lo mismo.
- **Navegadores:** se probó en Chrome; no se probó en Edge ni en Firefox, ni solo con teclado.
- **Préstamos de las semillas:** los 3 préstamos iniciales no tienen a quien los registró y la tabla muestra «Sin registro».
