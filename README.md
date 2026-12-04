# Laboratorio 14 — Comercio electrónico (Django + React)

Proyecto acumulativo del Laboratorio 13. A la API de catálogo se le añaden
pedidos, autenticación por token, ingreso desde el cliente, carrito compartido
y persistente, y las pantallas de carrito y «mis pedidos».

## Estructura

```
backend/                       API (Django + DRF)
├── config/                    settings, urls, asgi, wsgi
├── catalog/                   categorías y productos (semana 13)
│   └── management/commands/seed_catalog.py
├── accounts/                  login, identidad y usuarios de prueba
│   └── management/commands/seed_users.py
├── orders/                    pedidos, líneas, stock y endpoints privados
└── requirements.txt
frontend/                      Cliente (React + Vite)
├── src/context/               AuthContext, CartContext
├── src/services/              apiClient, authService, orderService, catálogo
├── src/components/            Header, ProtectedRoute, ProductCard, ...
├── src/pages/                 catálogo, detalle, carrito, ingreso, pedidos
└── src/utils/                 formato de moneda e imagen de respaldo
```

## Requisitos

Python 3.12+, Node.js 20+, Git y un navegador.

## Arranque

**Backend** (desde `backend/`):

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env
# Edita .env: DJANGO_SECRET_KEY y las variables LAB_USER<n>_*
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_catalog
```

Crea los dos usuarios de prueba. Las contraseñas se pasan por variables de
entorno y no se versionan (`.env` está en `.gitignore`). Para esta entrega de
laboratorio se usan credenciales simples acordadas en clase:

| Usuario | Contraseña |
| --- | --- |
| `buyer1` | `1234` |
| `buyer2` | `1234` |

> Son credenciales de demostración. Cámbialas antes de publicar la tienda en
> cualquier entorno real.

```powershell
$env:LAB_USER1_USERNAME="buyer1"
$env:LAB_USER1_PASSWORD="1234"
$env:LAB_USER2_USERNAME="buyer2"
$env:LAB_USER2_PASSWORD="1234"
.\.venv\Scripts\python.exe manage.py seed_users
```

```powershell
.\.venv\Scripts\python.exe manage.py createsuperuser
.\.venv\Scripts\python.exe manage.py runserver
```

API en `http://localhost:8000/api/` y administrador en
`http://localhost:8000/admin/`.

**Frontend** (desde `frontend/`):

```powershell
npm install
copy .env.example .env
npm run dev
```

Abre `http://localhost:5173`. La URL base de la API se define en
`VITE_API_BASE_URL` (por defecto `http://localhost:8000/api`).

## API

| Método | Ruta | Autenticación | Descripción |
| --- | --- | --- | --- |
| POST | `/api/auth/login/` | Pública | Valida credenciales y devuelve `token` + `user` |
| GET | `/api/auth/me/` | Token | Devuelve la identidad del token |
| GET | `/api/orders/` | Token | Lista solo los pedidos del usuario |
| POST | `/api/orders/` | Token | Crea un pedido, calcula el total y descuenta stock |
| GET | `/api/orders/<id>/` | Token | Detalle de un pedido propio |
| GET | `/api/categories/` | Pública | Categorías |
| GET | `/api/products/` | Pública | Productos con categoría anidada |
| GET | `/api/products/?category=<id>` | Pública | Productos filtrados |
| POST/PATCH/DELETE | `/api/products/...` | Pública | CRUD del catálogo (semana 13) |

### Ingreso

```http
POST /api/auth/login/
Content-Type: application/json

{"username": "buyer1", "password": "<contraseña>"}
```

```json
{
  "token": "f572b41e92e950ba17112c3474d297cd28eebe86",
  "user": {
    "id": 1,
    "username": "buyer1",
    "email": "buyer1@example.com",
    "first_name": "",
    "last_name": ""
  }
}
```

Credenciales incorrectas: `400 {"detail": "Usuario o contraseña incorrectos."}`.
El cliente envía el token como `Authorization: Token <token>`.

### Crear pedido

El cliente envía solo producto y cantidad. El servidor toma el precio actual,
calcula el total y descuenta existencias dentro de una transacción:

```http
POST /api/orders/
Authorization: Token <token>
Content-Type: application/json

{"items": [{"product": 9, "quantity": 2}]}
```

```json
{
  "id": 1,
  "user": {"id": 1, "username": "buyer1", "...": "..."},
  "created_at": "2026-12-04T11:27:00Z",
  "status": "pending",
  "total": "11.50",
  "items": [
    {
      "id": 1,
      "product": 9,
      "product_name": "Blueberry Muffin",
      "quantity": 2,
      "unit_price": "5.75",
      "subtotal": "11.50"
    }
  ]
}
```

Si no hay existencias: `400 {"detail": "Stock insuficiente para Croissant. Disponible: 0, solicitado: 1."}`
y no se crea el pedido ni se modifica el stock. Sin token: `401`. Un pedido de
otro usuario responde `404`.

## Observaciones de arquitectura

- **Servidor**: una app por responsabilidad (`catalog`, `accounts`, `orders`),
  modelos en singular, migraciones versionadas y secretos en `.env`.
- **Identidad**: `TokenAuthentication` de DRF (en la semana 15 se sustituye por
  JWT). El login no revela si el usuario existe. `OrderViewSet` declara
  `IsAuthenticated` y filtra siempre por `request.user`; ocultar la pantalla en
  React no es la protección.
- **Total y precio**: `OrderItem.unit_price` es una foto del precio en el
  momento de la compra y `Order.total` se calcula en el servidor, nunca en el
  cliente.
- **Stock**: se descuenta al crear el pedido, con `transaction.atomic()` y
  `select_for_update()`. Si dos pedidos compiten por la última unidad, el
  segundo recibe `400` y el stock no baja de cero. En SQLite el bloqueo de fila
  es una aproximación; en producción con PostgreSQL el bloqueo es real y
  conviene además una restricción/actualización atómica.
- **Carrito**: vive en `CartContext` (estado global de React) y se replica en
  `localStorage` con la clave `lab14.cart`. Por eso es el mismo en todas las
  pantallas y sobrevive a recargar la página. El total del carrito es
  provisional; el definitivo lo confirma el servidor al crear el pedido.
- **Sesión**: `AuthContext` guarda `{token, user}` en `localStorage`
  (`lab14.auth`), rehidrata con `/api/auth/me/` y el interceptor de Axios añade
  la cabecera. Un `401` limpia la sesión y devuelve al ingreso.

## Verificación

```powershell
# backend
.\.venv\Scripts\python.exe manage.py test

# frontend
npm run build
```

Resultado de la entrega: **13 tests OK** (4 de catálogo, 4 de ingreso, 5 de
pedidos) y build de Vite sin errores. El caso de la última unidad está cubierto
por `orders/tests.py::test_second_order_for_the_last_unit_is_rejected` y se
reprodujo por HTTP.

## Entregables

| Archivo | Contenido |
| --- | --- |
| `EVIDENCIA_LAB14.md` | Informe con la tabla servidor/cliente, la justificación del carrito y del stock, y las pruebas reales. |
| `docs/GLAB-S14-MMONTGOMERY-2026-02-COMPLETADO.docx` | Plantilla oficial del laboratorio completada paso por paso, con capturas y las cinco conclusiones. |
| `docs/capturas/` | 10 capturas del flujo (catálogo, carrito, ingreso, pedido, sin stock, admin y estructura). |
| `https://github.com/Jamestecsup/ProyectoDjango_14` | Repositorio del equipo con los dos proyectos. |

