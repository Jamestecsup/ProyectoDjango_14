# Prompt para ejecutar el Lab 14 (Comercio Electrónico) de punta a punta

Copia y pega el bloque siguiente en una sesión de opencode abierta en
`C:\Users\LENOVO IDEAPAD SLIM\Desktop\ProyectoDjango_14`.

---

Actúa como desarrollador full-stack senior y ejecuta el laboratorio **DAE Lab 14 – Comercio Electrónico** de forma autónoma, completa y verificada. No me hagas preguntas: toma decisiones razonables y documenta las que importen. Prioriza que funcione de punta a punta sobre perfeccionismo.

## Contexto obligatorio

- Directorio de trabajo (destino): `C:\Users\LENOVO IDEAPAD SLIM\Desktop\ProyectoDjango_14` (repo git vacío, sin commits).
- Proyecto base de la Semana 13 (origen): `C:\Users\LENOVO IDEAPAD SLIM\Downloads\ProyectoDjango_13`.
  - `backend/`: Django 6 + DRF, app `catalog` (Category, Product con stock/imagen), `config/settings.py` con `.env`, CORS y `AllowAny`.
  - `frontend/`: Vite + React 19 + react-router-dom 7 + axios. Ya existen `CatalogPage`, `ProductFormPage`, `ProductCard`, `CategoryFilter`, `ProductForm`, `apiClient`, `productService`, `categoryService`.
- No copies la carpeta `.git` del origen. Copia `backend/`, `frontend/`, `.gitignore` y `README.md` al destino, conservando el `.git` vacío del destino.
- Entorno: Windows 10+, Python 3.12+, Node.js 20+, Git y VS Code. Usa PowerShell.

## Objetivo

Implementar los 13 pasos del laboratorio:

1. Modelos `Order` (usuario, fecha, estado, total) y `OrderItem` (pedido, producto, cantidad, precio unitario del momento de la compra).
2. Migrar y registrar ambos en el admin, con las líneas del pedido como bloque inline dentro del formulario del pedido.
3. Serializadores de usuario y credenciales + vista de ingreso que valide con `django.contrib.auth.authenticate` y responda identidad + token (`rest_framework.authtoken`, instalado y migrado) o el error correspondiente.
4. Ruta del punto de ingreso, dos usuarios de prueba y pruebas de éxito/fallo desde cliente REST.
5. Servicio de ingreso en React + pantalla de login con formulario controlado y mensaje de error.
6. Guardar identidad y token en estado de la app y en el navegador; enviar `Authorization: Token <token>`; mostrar nombre de usuario y opción de salir en la cabecera.
7. Rutas de tienda: catálogo, detalle, carrito, ingreso y mis pedidos; proteger las que exigen identidad también en el servidor (`IsAuthenticated` en vistas de pedidos).
8. Carrito como estado compartido (agregar, cambiar cantidad, quitar), contador visible en cabecera y persistencia en el navegador.
9. Pantalla de carrito con líneas y total calculado, dejando claro que el total es provisional hasta que lo confirme el servidor.
10. Creación del pedido: el cliente envía líneas, el servidor calcula el total, descuenta existencias y devuelve el pedido creado con estado inicial; ruta que lista solo los pedidos del usuario identificado.
11. Comprobar el caso de la última unidad: dos pedidos seguidos del mismo producto cuando solo queda 1 unidad; documentar respuesta de la API y comportamiento de la interfaz.
12. Registrar en el entregable la tabla servidor/cliente y la justificación del momento en que se descuenta el stock y qué haría falta si dos pedidos llegaran a la vez.
13. Dejar ambos proyectos listos para subir al repositorio del equipo y el entregable listo para el campus.

## Reglas de código

- Código, variables y comentarios en inglés; entregables y explicaciones en español.
- Python según PEP 8 y estructura Django: una app por responsabilidad, modelos en singular, migraciones versionadas, `settings.py` sin credenciales escritas a mano (usa `.env`/`.env.example`).
- JavaScript/React: componentes en PascalCase, hooks con prefijo `use`, una carpeta por componente.
- No rompas lo que ya funciona del catálogo. Mantén el estilo y los patrones existentes.
- No hardcodees contraseñas ni tokens. Los usuarios de prueba se crean por CLI/management command y sus credenciales salen de variables de entorno o se documentan aparte.

## Implementación esperada

### Backend

- Crea la app `orders` (no metas pedidos dentro de `catalog`).
- `Order`: `user` FK a `AUTH_USER_MODEL`, `created_at`, `status` con choices (`pending` por defecto, `paid`, `cancelled`), `total` decimal persistido.
- `OrderItem`: `order` FK con `related_name="items"`, `product` FK `PROTECT`, `quantity` positivo, `unit_price` decimal (snapshot del precio al comprar).
- Admin: `OrderItemInline` (TabularInline) dentro de `OrderAdmin`; `OrderItem` también registrado.
- Auth:
  - Añade `rest_framework.authtoken` a `INSTALLED_APPS` y migra.
  - `UserSerializer` (id, username, email, first_name, last_name; sin password).
  - `LoginSerializer` (username, password) y vista `POST /api/auth/login/` con `AllowAny`; responde `200 {token, user}` o `400/401 {detail}` sin filtrar si el usuario existe.
  - Opcional recomendado: `GET /api/auth/me/` con `IsAuthenticated` para revalidar la identidad al recargar.
- Pedidos:
  - `POST /api/orders/` autenticado, body `{"items":[{"product": <id>, "quantity": <n>}]}`.
  - Dentro de `transaction.atomic()`, bloquea productos con `select_for_update()`, valida stock, toma `unit_price` actual, calcula `total` en el servidor, crea pedido + líneas, descuenta stock y devuelve `201` con el pedido y sus líneas.
  - Stock insuficiente: `400` con mensaje claro indicando producto y disponible, sin crear nada ni descontar nada.
  - `GET /api/orders/` autenticado y filtrado por `request.user`; `GET /api/orders/{id}/` solo si es del usuario.
  - Catálogo sigue público; pedidos con `IsAuthenticated`.
- Permisos DRF: `DEFAULT_PERMISSION_CLASSES` sigue `AllowAny` y cada vista de pedidos declara `IsAuthenticated` explícitamente (o usa la política que prefieras, pero justifícala).

### Frontend

- `AuthContext`/`useAuth`: estado `{user, token}`, login, logout; persiste en `localStorage`; al iniciar, rehidrata y opcionalmente valida con `/auth/me/`.
- Interceptor de axios que añade `Authorization: Token <token>`; ante `401`, limpia sesión y redirige a login.
- `CartContext`/`useCart`: estado compartido con `addItem`, `updateQuantity`, `removeItem`, `clearCart`, `count`, `total`; persiste en `localStorage`; se monta por encima del router/páginas.
- Rutas: `/` catálogo, `/products/:id` detalle, `/cart` carrito, `/login` ingreso, `/orders` mis pedidos (protegida). `ProtectedRoute` que redirige a `/login` conservando el destino.
- Cabecera: marca, navegación, contador del carrito, nombre del usuario y botón salir (o enlace Ingresar si no hay sesión).
- Login: formulario controlado, estados de carga y error visible; al éxito vuelve al destino pendiente o a `/`.
- Carrito: líneas con imagen/nombre/precio, control de cantidad, quitar, subtotal por línea, total provisional y aviso de que el servidor confirma el total; botón de confirmar pedido deshabilitado sin sesión (redirige a login).
- Creación de pedido: envía solo `product` y `quantity`; al `201` limpia carrito y navega a `/orders` con confirmación; al `400` muestra el mensaje del servidor sin perder el carrito.
- Mis pedidos: lista solo los del usuario, con fecha, estado, líneas, cantidades, precio unitario y total; estado vacío claro.

### Pruebas y verificación (ejecútalas tú)

- Backend: `python manage.py makemigrations`, `migrate`, `check`; crea los dos usuarios de prueba; levanta el servidor.
- Tests automáticos (DRF `APITestCase`) como mínimo:
  1. Login correcto devuelve token + usuario.
  2. Login incorrecto devuelve error y no token.
  3. `GET /api/orders/` sin token devuelve `401`.
  4. Crear pedido calcula total y descuenta stock.
  5. Última unidad: primer pedido `201`, segundo `400`, stock queda en 0.
  6. Un usuario no ve los pedidos de otro.
- Prueba manual/HTTP real con `Invoke-RestMethod` o `curl`: login éxito, login fallo, pedidos sin token, pedido válido, pedido sin stock. Guarda las respuestas reales.
- Frontend: `npm install`, `npm run build` sin errores; levanta `npm run dev` y verifica el flujo (si tienes herramientas de navegador, recórrelo y toma capturas; si no, deja la lista exacta de capturas a tomar).

### Entregable de evidencia

Crea `EVIDENCIA_LAB14.md` en la raíz, en español, con:

- Portada: actividad, semana 14, curso, sección, docente, integrantes (placeholder `[Nombre del alumno]`).
- Tabla servidor/cliente de todas las piezas implementadas (modelo, endpoint, vista, serializador, componente, contexto, servicio).
- Explicación de dónde vive el carrito y por qué ahí (estado global + `localStorage`), y por qué sobrevive a recargas y navegación.
- Justificación del momento en que se descuenta el stock (al crear el pedido) y qué haría falta si dos pedidos llegaran a la vez (`transaction.atomic` + `select_for_update`; nota sobre SQLite y producción con PostgreSQL).
- Tabla de casos de prueba con petición, respuesta real y resultado observado (incluye última unidad).
- Lista de capturas requeridas y qué debe verse en cada una (estructura del proyecto en VS Code, login éxito, login fallo, carrito con contador, carrito tras recargar, pedido creado, mis pedidos, segunda compra sin stock).
- Sección de conclusiones.
- Instrucciones de ejecución (backend y frontend) y usuarios de prueba (sin contraseñas reales en el repo).

Actualiza `README.md` con: requisitos, instalación, variables de entorno, migraciones, seed, cómo levantar ambos servidores y endpoints principales.

### Cierre

- Intenta dejar los servidores corriendo y dime las URLs.
- Resume al final: archivos creados/modificados, endpoints, resultados de tests y pruebas reales, qué quedó pendiente y qué debo hacer yo manualmente (capturas, credenciales acordadas en clase, push a GitHub).
- No hagas `git commit` ni `git push` salvo que te lo pida expresamente.
- Guarda un resumen de la sesión en el vault de Obsidian del proyecto.

## Criterios de aceptación (rúbrica de 20 pts)

1. **5 pts** – Base de datos, rutas, vistas y plantillas de la tienda implementadas y coherentes.
2. **5 pts** – Punto de ingreso publicado; el cliente conoce la identidad en todo momento sin consultarla de más.
3. **5 pts** – Carrito compartido entre pantallas y persistente tras recargar.
4. **5 pts** – Repositorio con la tienda y observaciones que expliquen dónde vive el carrito y por qué.

No consideres terminado hasta que: migraciones aplicadas, tests en verde, build de React sin errores, flujo login → carrito → pedido → mis pedidos verificado, y `EVIDENCIA_LAB14.md` completo.
