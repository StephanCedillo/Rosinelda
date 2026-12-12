# Rosinelda · Gestión y sitio promocional

Aplicación web para **La Rosinelda**, heladería de Ibarra: un panel para vender, cobrar, facturar y controlar el inventario, y un sitio público que presenta el local y sus productos. Proyecto individual para el **VibeThon 2026** (IEEE Computer Society UTN SBC).

| | |
|---|---|
| **Producción (Vercel)** | **https://rosinelda.vercel.app/** |
| **Pitch (YouTube)** | **_______** |
| **Autor** | Stephan Cedillo |

## Credenciales de demostración

Todos los datos son de prueba. Los usuarios los crea el script de datos de demostración (ver [Instalación](#instalación-y-ejecución-local)).

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | **[COMPLETAR]** | **[COMPLETAR]** |
| Cajero | **[COMPLETAR]** | **[COMPLETAR]** |

Inicio de sesión: `/login`. Sitio público: `/`.

---

## 1. Módulos

| # | Módulo | Dónde está | Acceso |
|---|---|---|---|
| 1 | Catálogo | `/admin/catalog` | Admin |
| 2 | Punto de venta | `/admin/pos` | Admin, cajero |
| 3 | Pago simulado | Diálogo de cobro del POS | Admin, cajero |
| 4 | Facturación | `/admin/invoices` | Admin, cajero |
| 5 | Inventario y recetas | `/admin/inventory`, editor de receta en el catálogo | Admin |
| 6 | Panel de gestión | `/admin/dashboard` | Admin |
| 7 | Acceso por rol | `/login` + validación en la API | — |
| 8 | Sitio promocional | `/`, `/catalogo`, `/promociones`, `/contacto` | Público |

Además: administración de promociones (`/admin/promotions`), usuarios (`/admin/users`) y ajustes de IVA y contacto (`/admin/settings`).

## 2. Stack

| Capa | Tecnología |
|---|---|
| Frontend | Angular 21 + TypeScript (SPA, componentes standalone, signals) |
| Estilos | SCSS con variables CSS |
| Backend | Vercel Functions (carpeta `api/`, mismo proyecto) |
| Base de datos | Turso (SQLite / libSQL) |
| Imágenes | Vercel Blob |
| Autenticación | JWT firmado con `jose`, contraseñas con `bcryptjs` |
| Ticket | `qrcode` para el código QR de la factura |
| Versionamiento | Git + GitHub |

Un solo proyecto y un solo repositorio: Angular nunca habla con Turso; todo pasa por la API, que valida permisos y reglas del negocio.

```
Angular (navegador)  ──HTTP/JSON──▶  Vercel Functions (/api)  ──▶  Turso
                                              └──────────────────▶  Vercel Blob
```

## 3. Mapa de la base de datos

12 tablas. Todo el dinero se guarda en **centavos enteros**.

```mermaid
erDiagram
  users ||--o{ sales : registra
  users ||--o{ stock_movements : realiza
  categories ||--o{ products : agrupa
  products ||--o{ recipes : "tiene receta"
  supplies ||--o{ recipes : "se consume en"
  supplies ||--o{ stock_movements : historial
  products ||--o{ sale_items : "se vende en"
  sales ||--|{ sale_items : contiene
  sales ||--o{ payments : "intentos de pago"
  sales ||--o| invoices : "se factura en"
  sales ||--o{ stock_movements : origina

  users { int id PK
    text email UK
    text role "admin | cashier"
    int active }
  categories { int id PK
    text name UK }
  products { int id PK
    int category_id FK
    int price_cents
    text image_url
    int active }
  supplies { int id PK
    text unit "g | ml | unidad"
    int stock
    int min_stock }
  recipes { int product_id PK
    int supply_id PK
    int quantity }
  sales { int id PK
    int user_id FK
    int subtotal_cents
    int discount_cents
    int tax_rate_bp
    int tax_cents
    int total_cents
    text status "pending | paid | voided" }
  sale_items { int id PK
    int sale_id FK
    int product_id FK
    text product_name
    int unit_price_cents
    int quantity }
  payments { int id PK
    int sale_id FK
    text method "cash | card | transfer"
    text status "approved | rejected"
    int amount_cents
    text reference }
  invoices { int id PK
    int number UK
    int sale_id FK
    text customer_name
    text status "issued | voided"
    text void_reason }
  stock_movements { int id PK
    int supply_id FK
    text type "in | sale | void_return | adjust"
    int quantity
    int sale_id FK }
  promotions { int id PK
    text title
    int active }
  settings { text key PK
    text value }
```

`settings` guarda la tasa de IVA (`tax_rate_bp`, en puntos base: 1500 = 15 %) y los datos de contacto del local.

**Por qué se diseñó así**

- **`sale_items` copia el nombre y el precio** del producto al momento de la venta. Cambiar un precio después no altera las facturas anteriores.
- **`payments` es una tabla aparte de `sales`**: cada intento de cobro queda guardado con su estado. Un pago rechazado deja una venta `pending` con un pago `rejected`; uno aprobado cierra la venta (`paid`).
- **`stock_movements` es el historial** de entradas, salidas por venta, devoluciones por anulación y ajustes. `supplies.stock` es el valor actual.
- **`recipes`** une producto e insumo con la cantidad que consume una unidad. Por eso cada venta descuenta insumos reales y no existe «stock del producto».
- **`invoices.number` es `UNIQUE`** y se asigna dentro de la transacción de la venta: no se repiten números.

## 4. Reglas del negocio

- **Una venta se guarda completa o no se guarda.** `POST /api/sales` usa una transacción de Turso: valida productos y stock, calcula totales con los precios de la base de datos, descuenta insumos con `UPDATE … WHERE stock >= ?`, y registra venta, ítems, movimientos, pago y factura. Si algo falla, se revierte todo. No existe una venta sin pago, una factura sin venta ni stock descontado de más.
- **Sin stock suficiente no se vende** (respuesta 409 con el detalle del insumo que falta).
- **Totales al centavo:** `IVA = round(base × tasa_bp / 10000)`, calculado igual en el cliente y en el servidor. IVA configurable, 15 % por defecto.
- **Pago simulado (sin pasarela real):**
  - *Efectivo:* exige monto recibido ≥ total y calcula el vuelto.
  - *Tarjeta:* se rechaza si se activa «Simular rechazo» o la referencia es `DECLINE`.
  - *Transferencia:* exige número de referencia; se rechaza con `DECLINE` o «Simular rechazo».
  - Todo intento queda guardado en `payments`.
- **Anular una factura** exige un motivo, marca factura y venta como `voided`, y **devuelve el stock** con movimientos `void_return`.
- **Facturas internas de demostración**, sin conexión con el SRI.

## 5. Roles y permisos

Los permisos se validan **en la API** (token + rol en cada endpoint), no solo ocultando pantallas en Angular.

| Acción | Cajero | Administrador |
|---|:-:|:-:|
| Vender y cobrar | ✔ | ✔ |
| Consultar, imprimir y anular facturas | ✔ | ✔ |
| Ver panel de gestión | ✘ | ✔ |
| Editar catálogo, precios y recetas | ✘ | ✔ |
| Inventario (ingresos, movimientos) | ✘ | ✔ |
| Usuarios, promociones, IVA y contacto | ✘ | ✔ |

## 6. Vibe Pack

- **Identidad visual:** logotipo SVG en `public/assets/rosinelda_logo_Color.svg` (componente `Logo`) y paleta definida como variables CSS en `src/styles.scss` (`--color-primary #61340E`, `--color-secondary #875C38`, `--color-beige #D9C090`, además de acentos rojo, amarillo y azul). Se usa en el sitio público y en el panel.
- **Interacción:** modo **«Vibe Clásico / Vibe Fresco»** (`ThemeService`, atributo `data-vibe-mode`) y **menú lateral animado**, visibles en el sitio público.

## 7. Instrucciones de prueba (flujo completo)

1. **Sitio público:** abre `/`, revisa catálogo, promociones y contacto. Prueba también en celular.
2. **Cajero:** entra en `/login` con el usuario cajero. Solo ve *POS* y *Facturas*.
3. **Venta:** en el POS agrega productos, aplica un descuento y pulsa *Cobrar*.
   - Paga en **efectivo** con un monto mayor al total y verifica el vuelto.
   - Intenta otra venta con **tarjeta** activando «Simular rechazo»: no se genera factura ni se descuenta stock.
   - Repite con tarjeta aprobada y con **transferencia** (con referencia).
4. **Factura:** abre *Facturas*, consulta el detalle, imprime (incluye QR) y comprueba el número secuencial.
5. **Administrador:** cierra sesión y entra como administrador.
   - *Dashboard:* ventas del día, más vendidos, stock bajo y total por forma de pago. Deben coincidir con las ventas hechas.
   - *Inventario:* los insumos bajaron según la receta; el historial muestra los movimientos de la venta.
6. **Anular:** anula una factura con motivo. El stock regresa y el movimiento `void_return` aparece en el historial.
7. **Catálogo → POS:** cambia el precio de un producto; el POS lo refleja de inmediato.
8. **Catálogo → sitio público:** desactiva un producto o edita una promoción; el cambio aparece en el sitio público.
9. **Roles:** como cajero intenta abrir `/admin/catalog` (redirige a *Acceso denegado*).

## 8. Instalación y ejecución local

Requisitos: Node 20+, una base en [Turso](https://turso.tech) y un proyecto en [Vercel](https://vercel.com).

```bash
npm install
```

Crea `.env.local` en la raíz (ver [variables](#9-variables-de-entorno)), crea las tablas y carga los datos de demostración:

```bash
npm run db:migrate                 # ejecuta scripts/schema.sql en Turso
npx tsx scripts/seed.ts            # usuarios, categorías, 20 productos, insumos y recetas
```

El seed crea el administrador y el cajero con las variables `ADMIN_*` y `CASHIER_*`. Para correr la aplicación, en dos terminales:

```bash
vercel dev --listen 3000           # API (Vercel Functions)
ng serve                           # Angular en http://localhost:4200 (proxy a /api)
```

## 9. Variables de entorno

Se configuran en Vercel (*Settings → Environment Variables*) y en `.env.local`. **Nunca se suben al repositorio** (`.gitignore`).

| Variable | Uso |
|---|---|
| `TURSO_DATABASE_URL` | URL de la base en Turso |
| `TURSO_AUTH_TOKEN` | Token de Turso |
| `JWT_SECRET` | Clave para firmar los tokens de sesión |
| `JWT_EXPIRES_IN` | Duración de la sesión (por defecto `8h`) |
| `BLOB_READ_WRITE_TOKEN` | Subida de imágenes a Vercel Blob |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Solo para el seed: usuario administrador |
| `CASHIER_EMAIL`, `CASHIER_PASSWORD` | Solo para el seed: usuario cajero |

## 10. Estructura

```
api/                     Backend (Vercel Functions)
  _lib/                  db, auth (JWT y roles), errores, dinero
  auth/ products/ categories/ inventory/ recipes/ sales/ payments/
  invoices/ dashboard/ settings/ promotions/ users/ upload/
scripts/                 schema.sql, migrate.ts, seed.ts
src/app/
  core/                  models, services, guards, interceptors, utils
  shared/                Logo, Skeleton y otros componentes reutilizables
  layouts/               PublicLayout y AdminLayout
  features/
    public/              inicio, catálogo, promociones, contacto
    auth/                login y acceso denegado
    admin/               pos, payment, invoices, inventory, catalog,
                         dashboard, promotions-admin, users, settings
```

## 11. API

| Endpoint | Acceso |
|---|---|
| `POST /api/auth/login`, `GET /api/auth/me` | Público / con sesión |
| `GET /api/products`, `GET /api/products/:id` | Público (solo activos) |
| `POST`, `PUT`, `DELETE /api/products`, `/api/products/:id` | Admin (`DELETE` desactiva) |
| `GET /api/products?includeInactive=true` | Admin |
| `GET /api/categories`; `POST` | Público; admin |
| `GET /api/inventory/supplies`; `POST` | Admin y cajero; admin |
| `POST /api/inventory/restock`, `GET /api/inventory/movements` | Admin |
| `GET /api/recipes/:productId`; `PUT` | Admin y cajero; admin |
| `POST /api/sales` | Admin y cajero |
| `POST /api/payments/simulate` | Admin y cajero |
| `GET /api/invoices`, `GET /api/invoices/:id`, anulación | Admin y cajero |
| `GET /api/dashboard/stats` | Admin |
| `GET /api/settings/tax`, `GET /api/settings/contact` | Público |
| `PUT /api/settings/tax`, `PUT /api/settings/contact` | Admin |
| `GET /api/promotions` | Público (activas); el admin ve todas |
| `POST`, `PUT`, `DELETE /api/promotions` | Admin |
| `GET`, `POST`, `PUT /api/users` | Admin |
| `POST /api/upload/image` | Admin |

## 12. Uso de inteligencia artificial

Trabajé con asistentes de IA como apoyo, y yo respondo por el funcionamiento y el despliegue.

- **ChatGPT y Claude (chat):** planificación de la arquitectura, diseño del esquema, depuración y aprendizaje del stack. Claude también revisó el código de la API (seguridad, roles, pagos rechazados) y ayudó a escribir pruebas de integración contra una base local.
- **Claude Code y Gemini:** asistencia al programar los componentes y servicios.
- **Cómo lo gestioné:** definí el stack y las reglas del negocio desde las bases, revisé el código generado, y probé el flujo completo (venta, pago, factura, stock y anulación) sobre la URL de producción. **Un ejemplo de ello es cuando los servicios del api no correspondian con el nombre de atributos de la base de datos creada por eso surgieron grandes problemas**

## 13. Extras incluidos

- Esqueletos de carga (`Skeleton`) y mensajes de error claros en el sitio público.
- Factura imprimible con código QR de demostración.

## 14. Alcance de la simulación

Sin pasarela de pago real, sin conexión con el SRI, RUC y cédulas ficticios. Ventas, pagos y clientes son datos de prueba; no se solicitan ni se guardan datos reales de tarjetas ni de personas.
