# Especificación del sistema Biblioteca Comunitaria GG27

Versión 1.3, 9 de diciembre de 2026. Autora Angélica Gabriela Gómez Tineo.
Este documento es la fuente de verdad del proyecto. Todo lo que no figure aquí queda fuera del alcance.

## 1. Objetivo

Gestionar el catálogo y los préstamos de una biblioteca comunitaria pequeña. Los lectores consultan el catálogo y la disponibilidad de ejemplares sin iniciar sesión. Los bibliotecarios crean su cuenta, inician sesión con usuario y contraseña, administran su perfil y registran libros, préstamos y devoluciones. El sistema se despliega en Cloudflare Workers con base de datos D1.

## 2. Alcance

Incluye
- Catálogo público con búsqueda por título o autor y resumen de existencias.
- Consulta pública de disponibilidad de un libro para una cantidad dada.
- Registro de cuentas de bibliotecario con código de registro de la biblioteca.
- Inicio de sesión con usuario y contraseña, cierre de sesión y bloqueo por intentos fallidos.
- Perfil del bibliotecario con sus datos, edición del nombre y cambio de contraseña.
- Registro de libros nuevos.
- Registro de préstamos y devoluciones, y lista de préstamos activos.

No incluye
- Edición o eliminación de libros.
- Cuentas de lectores, reservas, multas o notificaciones.
- Recuperación de contraseña por correo.
- Roles distintos de bibliotecario.
- Imágenes de portadas.

## 3. Actores

- Lector. Persona sin sesión que consulta el catálogo y la disponibilidad.
- Bibliotecario. Persona con cuenta que registra libros, préstamos y devoluciones.

## 4. Requisitos funcionales

Catálogo y disponibilidad
- RF01. El catálogo muestra código, título, autor, ejemplares, prestados y disponibles de cada libro, ordenado por código.
- RF02. El catálogo permite filtrar por texto contenido en el título o el autor, sin distinguir mayúsculas.
- RF03. El catálogo muestra un resumen con el total de títulos, ejemplares prestados y ejemplares disponibles.
- RF04. La consulta de disponibilidad indica, para un libro y una cantidad, si los ejemplares alcanzan, y cuántos quedarían o cuántos faltan. No modifica datos.

Cuentas
- RF05. Una persona crea una cuenta de bibliotecario con nombre completo, usuario, contraseña, confirmación de contraseña y el código de registro de la biblioteca.
- RF06. El bibliotecario inicia sesión con usuario y contraseña.
- RF07. Tras 5 intentos fallidos consecutivos, la cuenta queda bloqueada durante 15 minutos.
- RF08. El bibliotecario consulta su perfil con nombre, usuario, fecha de alta, último acceso y cantidad de préstamos que registró.
- RF09. El bibliotecario edita su nombre completo.
- RF10. El bibliotecario cambia su contraseña indicando la actual. Al cambiarla se cierran sus demás sesiones.
- RF11. El bibliotecario cierra sesión y la sesión deja de ser válida en el servidor.

Gestión
- RF12. El bibliotecario registra un libro nuevo con código, título, autor y cantidad de ejemplares.
- RF13. El bibliotecario registra un préstamo indicando libro, nombre del lector y cantidad.
- RF14. El bibliotecario registra la devolución de un préstamo activo.
- RF15. El bibliotecario consulta los préstamos activos, del más reciente al más antiguo, con el nombre de quien los registró.

## 5. Requisitos no funcionales

- RNF01 Seguridad. Las operaciones de gestión y de perfil exigen una sesión válida, verificada en el servidor.
- RNF02 Seguridad. Las contraseñas se guardan como hash PBKDF2 SHA-256 con 100000 iteraciones y una sal aleatoria de 16 bytes por usuario. Nunca se guardan ni se registran en texto plano.
- RNF03 Seguridad. El código de registro se guarda como secreto de Cloudflare y nunca en el código ni en el repositorio.
- RNF04 Seguridad. El token de sesión es aleatorio de 32 bytes. En la base solo se guarda su hash SHA-256.
- RNF05 Seguridad. Ante un inicio de sesión fallido, el mensaje es el mismo exista o no el usuario.
- RNF06 Seguridad. Todas las consultas SQL usan sentencias preparadas con parámetros.
- RNF07 Seguridad. El frontend inserta datos con textContent y nunca con innerHTML.
- RNF08 Seguridad. Las respuestas incluyen Content-Security-Policy default-src 'self', X-Content-Type-Options nosniff y Referrer-Policy same-origin.
- RNF09 Integridad. El número de prestados nunca es negativo ni supera el de ejemplares, y lo garantiza la base de datos.
- RNF10 Usabilidad. La interfaz está en español, sigue el diseño aprobado en Stitch y muestra estados de carga, lista vacía y error.
- RNF11 Accesibilidad. Los campos tienen etiquetas asociadas, los botones tienen texto descriptivo y el contraste es suficiente.
- RNF12 Costo. El sistema funciona dentro del plan gratuito de Cloudflare.

## 6. Arquitectura

- Navegador. Páginas HTML, CSS y JavaScript sin framework, servidas como archivos estáticos.
- Worker de Cloudflare. Atiende las rutas /api/*, valida datos, gestiona cuentas y sesiones y consulta la base.
- Cloudflare D1. Base de datos SQLite con las tablas usuarios, sesiones, libros y prestamos.

Flujo. El navegador solicita la página, el Worker entrega los archivos estáticos y luego la página consulta la API. El Worker valida la petición y la sesión, ejecuta SQL en D1 y responde en JSON.

Configuración de wrangler.jsonc
- name biblioteca-gg27 y main src/index.js.
- assets con directory ./public, binding ASSETS y run_worker_first ["/api/*"].
- d1_databases con binding DB, database_name biblioteca-gg27 y el database_id real.
- Secreto CODIGO_REGISTRO. En local se define en .dev.vars, que se excluye del repositorio.

## 7. Modelo de datos

Tabla usuarios
- id INTEGER PRIMARY KEY AUTOINCREMENT.
- nombre TEXT NOT NULL.
- usuario TEXT NOT NULL UNIQUE, guardado en minúsculas.
- password_hash TEXT NOT NULL y password_sal TEXT NOT NULL, ambos en base64.
- intentos_fallidos INTEGER NOT NULL DEFAULT 0.
- bloqueado_hasta TEXT.
- creado_en TEXT NOT NULL DEFAULT (datetime('now')).
- ultimo_acceso TEXT.

Tabla sesiones
- token_hash TEXT PRIMARY KEY.
- usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE.
- expira_en TEXT NOT NULL.
- creado_en TEXT NOT NULL DEFAULT (datetime('now')).

Tabla libros
- codigo TEXT PRIMARY KEY, con formato tres letras mayúsculas, guion y tres dígitos, por ejemplo LIT-001.
- titulo TEXT NOT NULL.
- autor TEXT NOT NULL.
- ejemplares INTEGER NOT NULL CHECK (ejemplares > 0).
- prestados INTEGER NOT NULL DEFAULT 0 CHECK (prestados >= 0 AND prestados <= ejemplares).
- creado_en TEXT NOT NULL DEFAULT (datetime('now')).
- creado_por INTEGER REFERENCES usuarios(id).

Tabla prestamos
- id INTEGER PRIMARY KEY AUTOINCREMENT.
- codigo_libro TEXT NOT NULL REFERENCES libros(codigo).
- lector TEXT NOT NULL.
- cantidad INTEGER NOT NULL CHECK (cantidad > 0).
- estado TEXT NOT NULL DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'DEVUELTO')).
- fecha_prestamo TEXT NOT NULL DEFAULT (datetime('now')).
- fecha_devolucion TEXT.
- registrado_por INTEGER REFERENCES usuarios(id).
- devuelto_por INTEGER REFERENCES usuarios(id).

Disparadores
- Al insertar un préstamo, prestados del libro aumenta en la cantidad prestada. Si eso supera ejemplares, la restricción CHECK rechaza la operación completa.
- Al cambiar un préstamo de ACTIVO a DEVUELTO, prestados del libro disminuye en la cantidad prestada.

Disponibles es un valor calculado, igual a ejemplares menos prestados, y no se almacena.

Archivos SQL
- schema.sql crea tablas, índices y disparadores con IF NOT EXISTS y puede ejecutarse varias veces sin error.
- semillas.sql inserta datos de prueba con INSERT OR IGNORE y puede ejecutarse varias veces sin duplicar. No crea usuarios, porque las cuentas se crean desde la pantalla de registro.

Datos de prueba
- Libros LIT-001 Don Quijote de la Mancha, Miguel de Cervantes, 8 ejemplares. LIT-002 Cien años de soledad, Gabriel García Márquez, 6. LIT-003 La sombra del viento, Carlos Ruiz Zafón, 5. LIT-004 Pedro Páramo, Juan Rulfo, 4. LIT-005 Rayuela, Julio Cortázar, 3.
- Préstamos activos con id fijo y registrado_por nulo. Id 1, LIT-001, 3 ejemplares. Id 2, LIT-002, 6 ejemplares. Id 3, LIT-005, 3 ejemplares. Los lectores son nombres ficticios.
- Disponibles esperados después de las semillas. LIT-001 5, LIT-002 0, LIT-003 5, LIT-004 4, LIT-005 0.

## 8. Reglas de negocio y validaciones

- RN01. Un préstamo solo se registra si la cantidad no supera los disponibles.
- RN02. Un préstamo devuelto no puede devolverse otra vez.
- RN03. El código de libro y el usuario son únicos.
- RN04. Una cuenta bloqueada no puede iniciar sesión hasta que venza el bloqueo, aunque la contraseña sea correcta. Un inicio de sesión exitoso reinicia el contador de intentos.
- RN05. Las sesiones duran 8 horas. Las sesiones vencidas se rechazan y se eliminan.

Validaciones en el servidor
- Código de libro con formato AAA-000. Título de 1 a 150 caracteres. Autor de 1 a 100 caracteres. Ejemplares entero de 1 a 999.
- Lector de 3 a 80 caracteres. Cantidad entero mayor que cero.
- Ejemplares y cantidad deben llegar en el JSON como números enteros, no como texto. Si llegan como texto, la respuesta es 400.
- Nombre de 3 a 80 caracteres. Usuario de 4 a 30 caracteres con letras minúsculas, números, punto o guion bajo.
- Contraseña de 8 a 72 caracteres con al menos una letra y un número. La confirmación debe coincidir.
- Los textos se recortan antes de validar. El frontend repite las validaciones para dar mensajes inmediatos, pero la que cuenta es la del servidor.

## 9. API

Formato común
- Todas las respuestas son JSON.
- Los errores tienen la forma {"error": {"codigo": "TEXTO", "mensaje": "Texto para el usuario"}}.
- Una ruta /api desconocida responde 404. Un método no permitido responde 405 con la cabecera Allow. Un fallo interno responde 500 con un mensaje genérico, sin detalles técnicos.

Rutas públicas
- GET /api/libros con parámetro opcional q. Devuelve libros, con su campo disponibles, y resumen con titulos, prestados y disponibles. Respuesta 200.
- GET /api/libros/{codigo}/disponibilidad con parámetro cantidad. Devuelve codigo, disponibles, cantidad, alcanza, y restantes o faltan. Respuestas 200, 400 y 404.

Cuentas y sesión
- POST /api/usuarios con nombre, usuario, password, confirmacion y codigo_registro. Respuestas 201, 400 por datos inválidos, 403 si el código de registro es incorrecto y 409 si el usuario ya existe.
- POST /api/sesion con usuario y password. Si es correcto, responde 200 con nombre y usuario y crea la cookie. Responde 401 con el mensaje "Usuario o contraseña incorrectos" y 429 si la cuenta está bloqueada.
- GET /api/sesion. Responde 200 con autenticado verdadero o falso y, si lo está, nombre y usuario.
- DELETE /api/sesion. Elimina la sesión en la base, borra la cookie y responde 204.

Perfil, requiere sesión
- GET /api/perfil. Devuelve nombre, usuario, creado_en, ultimo_acceso y prestamos_registrados. Respuesta 200.
- PATCH /api/perfil con nombre. Respuestas 200 y 400.
- PUT /api/perfil/password con actual, nueva y confirmacion. Respuestas 204, 400 y 401 si la actual es incorrecta. Cierra las demás sesiones del usuario.

Gestión, requiere sesión
- POST /api/libros con codigo, titulo, autor y ejemplares. Respuestas 201, 400 y 409 si el código ya existe.
- GET /api/prestamos. Devuelve los préstamos activos con id, código y título del libro, lector, cantidad, fecha y nombre de quien lo registró. Respuesta 200 con la forma {"prestamos": [...]}, donde cada elemento tiene id, codigo_libro, titulo, lector, cantidad, fecha_prestamo y registrado_por. El campo registrado_por es el nombre de quien lo registró, o nulo si el préstamo no tiene quien lo registró.
- POST /api/prestamos con codigo_libro, lector y cantidad. Respuestas 201, 400, 404 si el libro no existe y 409 si no hay ejemplares suficientes.
- POST /api/prestamos/{id}/devolucion. Respuestas 200, 404 y 409 si ya fue devuelto.
- Toda ruta de perfil o gestión responde 401 sin sesión válida.

Cookie de sesión
- Se llama sesion y tiene los atributos HttpOnly, Secure, SameSite=Strict, Path=/ y Max-Age de 8 horas.
- Las contraseñas y los códigos se comparan en tiempo constante.

## 10. Pantallas

Públicas
- Catálogo, index.html. Tarjetas de resumen, buscador y tabla con etiquetas Disponible y Agotado.
- Consultar disponibilidad, disponibilidad.html. Selector de libro, cantidad y resultado.
- Acceso del bibliotecario, acceso.html. Usuario, contraseña con botón para mostrarla y enlace a crear cuenta. Tras iniciar sesión se redirige al catálogo.
- Crear cuenta, registro.html. Nombre, usuario, contraseña, confirmación y código de registro, con validación por campo y enlace a iniciar sesión.

Con sesión
- Mi perfil, perfil.html. Datos de la cuenta, formulario para editar el nombre y formulario para cambiar la contraseña.
- Nuevo libro, nuevo-libro.html. Formulario con validación por campo.
- Préstamos y devoluciones, prestamos.html. Formulario de préstamo y lista de préstamos activos con botón Devolver.

Navegación
- Menú público con Catálogo, Disponibilidad y Acceso bibliotecario.
- Menú con sesión con Catálogo, Disponibilidad, Nuevo libro, Préstamos y un menú de usuario con el nombre del bibliotecario, Mi perfil y Cerrar sesión.
- Las pantallas con sesión consultan GET /api/sesion al cargar y redirigen a acceso.html si no hay sesión. La protección real está en la API.
- Los estados de carga, lista vacía y error aparecen dentro de cada pantalla.

## 11. Estructura del proyecto

```
biblioteca-gg27/
  CLAUDE.md, SPEC.md, README.md, package.json, wrangler.jsonc
  schema.sql, semillas.sql, .dev.vars (excluido del repositorio), .gitignore
  src/
    index.js       enrutador y cabeceras de seguridad
    rutas/         libros.js, prestamos.js, cuentas.js, perfil.js
    dominio.js     validaciones y cálculos puros, sin dependencias de Cloudflare
    seguridad.js   hash de contraseñas, tokens y comparación en tiempo constante
    sesion.js      creación, lectura y cierre de sesiones
  public/
    index.html, disponibilidad.html, acceso.html, registro.html
    perfil.html, nuevo-libro.html, prestamos.html
    css/estilos.css
    js/api.js, js/menu.js, js/formularios.js y un archivo por pantalla
  pruebas/
    dominio.test.js, seguridad.test.js
```

## 12. Plan de pruebas

Pruebas unitarias con node --test
- PU01. Un código LIT-001 es válido y lit-1 no lo es.
- PU02. Ejemplares 0, 1000 o 2.5 son inválidos.
- PU03. Disponibilidad con 5 disponibles y cantidad 5 indica que alcanza y quedan 0. Con 0 disponibles y cantidad 1 indica que falta 1.
- PU04. Un usuario Ana o ana con espacios es inválido, y ana.gomez es válido.
- PU05. Una contraseña sin números o de menos de 8 caracteres es inválida.
- PU06. El hash de una contraseña se verifica con la misma contraseña y falla con otra, y dos hashes de la misma contraseña son distintos por la sal.

Pruebas de la API con curl en local y en producción
- PA01. GET /api/libros responde 200 y LIT-001 a LIT-005 tienen disponibles 5, 0, 5, 4 y 0.
- PA02. GET /api/libros/LIT-001/disponibilidad?cantidad=5 indica que alcanza y quedan 0.
- PA03. Crear cuenta con código de registro incorrecto responde 403. Con datos correctos responde 201. Repetir el mismo usuario responde 409.
- PA04. Iniciar sesión con contraseña incorrecta responde 401. Tras 5 fallos, incluso la correcta responde 429.
- PA05. GET /api/perfil sin sesión responde 401. Con sesión responde 200 con los datos de la cuenta.
- PA06. Con sesión, un préstamo de 2 ejemplares de LIT-003 responde 201 y sus disponibles bajan a 3. Un préstamo de 1 ejemplar de LIT-002 responde 409.
- PA07. Devolver el préstamo de PA06 responde 200 y LIT-003 vuelve a 5. Devolverlo otra vez responde 409.
- PA08. Registrar un libro con un código existente responde 409.
- PA09. Después de cerrar sesión, GET /api/perfil con la misma cookie responde 401.
- PA10. GET /api/inexistente responde 404 y DELETE /api/libros responde 405 con Allow.

Verificación por dos rutas
- PV01. Una consulta de lectura a D1 mediante el MCP de Cloudflare, el JSON de GET /api/libros en producción y la tabla del catálogo muestran los mismos disponibles. La misma consulta confirma que la tabla usuarios no contiene contraseñas en texto plano.

## 13. Etapas de implementación

Cada etapa termina con sus pruebas en verde y la aprobación de la autora antes de pasar a la siguiente.

- Etapa 1. Configuración, wrangler.jsonc, schema.sql, semillas.sql y carga en D1 local.
- Etapa 2. API pública, catálogo y consulta de disponibilidad, con PU01 a PU03, PA01, PA02 y PA10.
- Etapa 3. Cuentas, sesión y perfil, con sus pantallas de acceso, registro y perfil, con PU04 a PU06, PA03, PA04, PA05 y PA09.
- Etapa 4. Libros y préstamos protegidos, con sus pantallas, con PA06 a PA08.
- Etapa 5. Secreto en producción, despliegue, PA01 a PA10 en la URL pública, PV01 y README.