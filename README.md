
# Rosinelda · Gestión y sitio promocional

Aplicación web para **La Rosinelda**, una heladería ubicada en Ibarra, Imbabura, Ecuador. El proyecto integra un sistema de gestión administrativa y un sitio web promocional. Permite administrar productos, realizar ventas, procesar pagos simulados, generar facturas, controlar inventario y gestionar promociones, mientras que el sitio público permite a los clientes conocer el establecimiento y consultar su catálogo.

Proyecto individual desarrollado para el **VibeThon 2026**, organizado por IEEE Computer Society UTN SBC.

| | |
|---|---|
| **Producción (Vercel)** | [https://rosinelda.vercel.app/](https://rosinelda.vercel.app/) |
| **Pitch (YouTube)**  |[https://youtu.be/wt7w3-kb3bA](https://youtu.be/wt7w3-kb3bA) |
| **Autor** | Stephan Cedillo |

## Credenciales de demostración

Todos los datos utilizados son de prueba. Las cuentas se generan mediante el script de datos de demostración (`scripts/seed.ts`).

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | **[admin@rosinelda.test]** | **[TuClaveAdminDePrueba]** |
| Cajero | **[cajero@rosinelda.test]** | **[TuClaveCajeroDePrueba]** |

- Inicio de sesión: `/login`
- Sitio público: `/`

---

## 1. Módulos del sistema

| # | Módulo | Ruta o ubicación | Acceso |
|---|---|---|---|
| 1 | Catálogo de productos | `/admin/catalog` | Administrador |
| 2 | Punto de venta (POS) | `/admin/pos` | Administrador, cajero |
| 3 | Procesamiento de pagos | Diálogo de cobro del POS | Administrador, cajero |
| 4 | Facturación | `/admin/invoices` | Administrador, cajero |
| 5 | Inventario y recetas | `/admin/inventory` y editor de recetas | Administrador |
| 6 | Dashboard administrativo | `/admin/dashboard` | Administrador |
| 7 | Autenticación y permisos | `/login` | Según rol |
| 8 | Sitio promocional | `/`, `/catalogo`, `/promociones`, `/contacto` | Público |

**Módulos administrativos adicionales:**

- Gestión de promociones: `/admin/promotions`.
- Gestión de usuarios: `/admin/users`.
- Configuración de IVA y datos de contacto: `/admin/settings`.

## 2. Tecnologías utilizadas

| Capa | Tecnología |
|---|---|
| Frontend | Angular 21 + TypeScript |
| Arquitectura frontend | SPA, componentes standalone y signals |
| Estilos | SCSS y variables CSS |
| Backend | Vercel Functions |
| Base de datos | Turso (SQLite / libSQL) |
| Almacenamiento de imágenes | Vercel Blob |
| Autenticación | JWT mediante `jose` |
| Seguridad de contraseñas | `bcryptjs` |
| Generación de códigos QR | `qrcode` |
| Generación de documentos PDF | `jspdf` |
| Versionamiento | Git y GitHub |
| Despliegue | Vercel |

### Arquitectura

El proyecto utiliza una arquitectura cliente-servidor dentro de un mismo repositorio. Angular se encarga de la interfaz y la interacción con el usuario, mientras que las Vercel Functions gestionan las operaciones del sistema, la autenticación, las reglas del negocio y las consultas a la base de datos.

Angular nunca se conecta directamente a Turso. Todas las operaciones pasan por la API, que valida los permisos y procesa las solicitudes.

```text
Angular (navegador)
       │
       │ HTTP / JSON
       ▼
Vercel Functions (/api)
       │
       ├──────────────► Turso (SQLite / libSQL)
       │
       └──────────────► Vercel Blob
                         (Imágenes)
```

## 3. Diseño de la base de datos

La base de datos está estructurada en **13 tablas relacionales e índices de apoyo** para mantener la integridad de la información y facilitar el seguimiento de las operaciones comerciales.

Todo el dinero se almacena en centavos enteros para evitar errores de precisión en los cálculos monetarios, y las tasas porcentuales en puntos base (por ejemplo, `tax_rate_bp = 1500` para el 15 %).

### Diagrama entidad-relación

```mermaid
erDiagram
  users ||--o{ sales : registra
  users ||--o{ stock_movements : realiza
  categories ||--o{ products : agrupa
  products ||--o{ recipes : "tiene receta"
  supplies ||--o{ recipes : "se consume en"
  supplies ||--o{ stock_movements : historial
  products ||--o{ sale_items : "se vende en"
  sales ||--o{ sale_items : contiene
  sales ||--o{ payments : "intentos de pago"
  sales ||--o| invoices : "se factura en"
  sales ||--o{ stock_movements : origina

  users {
    int id PK
    text name
    text email UK
    text password_hash
    text role
    int active
    text created_at
  }
  categories {
    int id PK
    text name UK
  }
  products {
    int id PK
    int category_id FK
    text name
    text description
    int price_cents
    text image_url
    int active
    text created_at
    text updated_at
  }
  supplies {
    int id PK
    text name UK
    text unit
    int stock
    int min_stock
    int active
  }
  recipes {
    int product_id PK
    int supply_id PK
    int quantity
  }
  sales {
    int id PK
    int user_id FK
    int subtotal_cents
    int discount_cents
    int tax_rate_bp
    int tax_cents
    int total_cents
    text status
    text created_at
  }
  sale_items {
    int id PK
    int sale_id FK
    int product_id FK
    text product_name
    int unit_price_cents
    int quantity
    int line_total_cents
  }
  payments {
    int id PK
    int sale_id FK
    text method
    text status
    int amount_cents
    int received_cents
    int change_cents
    text reference
    text created_at
  }
  invoices {
    int id PK
    int number UK
    int sale_id FK,UK
    text customer_name
    text customer_doc
    text payment_method
    text status
    text void_reason
    text voided_at
    text created_at
  }
  stock_movements {
    int id PK
    int supply_id FK
    text type
    int quantity
    int sale_id FK
    int user_id FK
    text note
    text created_at
  }
  promotions {
    int id PK
    text title
    text description
    text image_url
    int active
    text starts_at
    text ends_at
    int discount_cents
    int discount_bp
  }
  contact_messages {
    int id PK
    text name
    text email
    text message
  }
  settings {
    text key PK
    text value
  }
```

### Índices principales

- `idx_sales_created` sobre `sales(created_at)`.
- `idx_movements_supply` sobre `stock_movements(supply_id)`.
- `idx_payments_sale` sobre `payments(sale_id)`.
- `idx_sale_items_sale` sobre `sale_items(sale_id)`.
- `idx_products_category` sobre `products(category_id)`.

### Decisiones de diseño

- **Historial de productos vendidos:** `sale_items` almacena una copia del nombre (`product_name`), precio unitario (`unit_price_cents`) y total de línea (`line_total_cents`) al momento de la venta, evitando que cambios posteriores en el catálogo alteren registros históricos.
- **Separación de pagos y ventas:** `payments` registra cada intento de cobro (`cash`, `card`, `transfer`) con su estado (`approved` o `rejected`), montos y referencia.
- **Facturación trazable:** `invoices` mantiene unicidad tanto en `number` como en `sale_id`, registrando datos del cliente (`customer_name`, `customer_doc`), método de pago, estado (`issued` o `voided`), motivo y fecha de anulación (`void_reason`, `voided_at`).
- **Control de inventario:** `stock_movements` registra entradas (`in`), salidas por venta (`sale`), devoluciones por anulación (`void_return`) y ajustes (`adjust`), junto con `user_id` y `note`, mientras `supplies` conserva el stock actual y mínimo.
- **Recetas de productos:** `recipes` define la clave compuesta (`product_id`, `supply_id`) y la cantidad de insumo requerida por unidad.
- **Promociones con descuento:** `promotions` soporta vigencia (`starts_at`, `ends_at`), estado activo y descuentos en centavos (`discount_cents`) o puntos base (`discount_bp`).
- **Configuración y contacto:** `settings` centraliza parámetros clave-valor (como `tax_rate_bp`) y `contact_messages` almacena las consultas enviadas desde el formulario público.

## 4. Reglas del negocio

### Procesamiento de ventas

Una venta se procesa mediante una transacción de Turso a través de `POST /api/sales`. El servidor realiza las siguientes operaciones:

1. Valida los productos y sus cantidades.
2. Consulta los precios directamente desde la base de datos.
3. Comprueba que exista suficiente inventario para elaborar los productos.
4. Calcula subtotal, descuentos, IVA y total.
5. Descuenta los insumos correspondientes según las recetas.
6. Registra la venta y sus respectivos productos.
7. Registra el intento de pago.
8. Genera la factura correspondiente cuando el pago es aprobado.

Si alguna operación falla, la transacción se revierte para evitar registros incompletos o inconsistencias en el inventario.

### Control de inventario

- No se permite vender productos cuando los insumos necesarios son insuficientes.
- El servidor responde con un error `409 Conflict` cuando no existe stock suficiente.
- Los descuentos de inventario se realizan mediante actualizaciones condicionadas para evitar cantidades negativas.
- Las anulaciones generan movimientos de devolución (`void_return`).

### Cálculos monetarios

Los cálculos se realizan utilizando valores enteros en centavos.

La fórmula utilizada para calcular el IVA es:

$$
\text{IVA} = \text{round}\left(\frac{\text{base} \times \text{tasa\_bp}}{10000}\right)
$$

La tasa se almacena en puntos base. Por ejemplo, `1500` representa el 15 %. El IVA es configurable desde el panel administrativo y tiene un valor predeterminado del 15 %.

### Simulación de pagos

El sistema permite probar tres métodos de pago:

| Método | Comportamiento |
|---|---|
| Efectivo | Exige que el monto recibido sea igual o superior al total y calcula el vuelto. |
| Tarjeta | Permite simular aprobaciones y rechazos. |
| Transferencia | Requiere una referencia y permite simular aprobaciones y rechazos. |

Para las pruebas de rechazo se utiliza la opción «Simular rechazo» o la referencia `DECLINE`. Todos los intentos quedan registrados en `payments`.

### Anulación de facturas

La anulación requiere un motivo y actualiza los estados de la factura y de la venta a `voided`. Además, devuelve los insumos utilizados mediante movimientos de inventario identificados como `void_return`.

**Importante:** las facturas son documentos internos de demostración y no tienen validez tributaria ni conexión con el SRI.

## 5. Roles y permisos

La seguridad se implementa tanto en el frontend como en el backend. Los permisos se verifican directamente en la API mediante el token de autenticación y el rol del usuario.

| Acción | Cajero | Administrador |
|---|:---:|:---:|
| Vender y cobrar | ✔ | ✔ |
| Consultar facturas | ✔ | ✔ |
| Imprimir facturas | ✔ | ✔ |
| Anular facturas | ✔ | ✔ |
| Consultar dashboard | ✘ | ✔ |
| Administrar catálogo y precios | ✘ | ✔ |
| Administrar recetas | ✘ | ✔ |
| Gestionar inventario | ✘ | ✔ |
| Administrar usuarios | ✘ | ✔ |
| Gestionar promociones | ✘ | ✔ |
| Configurar IVA y contacto | ✘ | ✔ |

El acceso a rutas restringidas también se controla mediante guards de Angular. Si un cajero intenta acceder a una sección administrativa no autorizada, se redirige a `/acceso-denegado`.

## 6. Identidad visual e interacción (Vibe Pack)

El diseño visual busca representar la identidad de La Rosinelda mediante una interfaz cálida, moderna y adaptable a dispositivos móviles.

### Identidad visual

- Logotipo SVG: `public/assets/rosinelda_logo_Color.svg`.
- Componente reutilizable: `Logo`.
- Variables de color definidas en: `src/styles.scss`.

**Paleta principal:**

| Variable | Color | Código |
|---|---|---|
| Primary | Café oscuro | `#61340E` |
| Secondary | Café | `#875C38` |
| Beige | Beige cálido | `#D9C090` |

También se utilizan acentos rojos, amarillos y azules para complementar la identidad visual.

### Interacciones

- Modo **Vibe Clásico / Vibe Fresco**, gestionado mediante `ThemeService` y el atributo `data-vibe-mode`.
- Menú lateral animado.
- Interfaz adaptable a dispositivos móviles.
- Componentes reutilizables y estados visuales de carga.

## 7. Instrucciones de prueba

Para comprobar el funcionamiento del sistema se recomienda realizar el siguiente recorrido:

### 1. Sitio público

Acceder a `/` y revisar:

- Página de inicio.
- Catálogo de productos.
- Promociones.
- Formulario de contacto.

Comprobar también la adaptación de la interfaz a dispositivos móviles.

### 2. Acceso como cajero

Ingresar desde `/login` con las credenciales de demostración del cajero.

Comprobar que únicamente tenga acceso al punto de venta y a las facturas.

### 3. Realizar una venta

Desde el POS:

1. Agregar productos al carrito.
2. Modificar cantidades.
3. Aplicar un descuento.
4. Pulsar el botón de cobro.

Probar los siguientes escenarios:

- **Efectivo:** ingresar un monto superior al total y verificar el vuelto.
- **Tarjeta rechazada:** activar «Simular rechazo» y comprobar que no se genere una factura ni se descuente inventario.
- **Tarjeta aprobada:** realizar una venta correctamente.
- **Transferencia:** ingresar una referencia y comprobar el resultado del pago.

### 4. Facturación

Ingresar a la sección de facturas y comprobar:

- Registro de las ventas aprobadas.
- Detalle de los productos.
- Numeración secuencial.
- Código QR.
- Impresión y descarga de la factura en PDF.

### 5. Acceso como administrador

Cerrar sesión e ingresar con las credenciales del administrador.

Revisar:

**Dashboard:**
- Ventas del día.
- Ventas por hora.
- Hora pico de ventas.
- Los cinco productos más vendidos.
- Insumos con stock bajo.
- Totales agrupados por método de pago.

**Inventario:**
- Comprobar que los insumos disminuyeron según las recetas.
- Revisar el historial de movimientos.
- Verificar las entradas, salidas y devoluciones.

### 6. Anulación de una factura

Anular una factura indicando el motivo.

Comprobar que:

- La factura y la venta cambien a `voided`.
- Los insumos regresen al inventario.
- Se registre el movimiento `void_return`.

### 7. Sincronización del catálogo

Modificar el precio de un producto desde el catálogo administrativo y comprobar que el POS utilice el nuevo precio.

### 8. Sincronización con el sitio público

Desactivar un producto o modificar una promoción desde el panel administrativo y verificar que los cambios se reflejen en el sitio público.

### 9. Validación de permisos

Ingresar como cajero e intentar acceder directamente a `/admin/catalog`.

El sistema debe impedir el acceso y redirigir a `/acceso-denegado`.

## 8. Instalación y ejecución local

### Requisitos

- Node.js 20 o superior.
- npm.
- Una base de datos en [Turso](https://turso.tech).
- Una cuenta y proyecto en [Vercel](https://vercel.com).
- Git.

### Instalación de dependencias

```bash
npm install
```

### Configuración de variables

Crear el archivo `.env.local` en la raíz del proyecto con las variables necesarias para conectar la base de datos, autenticar usuarios y almacenar imágenes.

### Migración y datos de demostración

Ejecutar:

```bash
npm run db:migrate
```

Este comando ejecuta el esquema definido en `scripts/schema.sql` sobre Turso.

Posteriormente:

```bash
npx tsx scripts/seed.ts
```

El script genera los datos iniciales:

- Usuarios administrador y cajero.
- Categorías.
- 20 productos.
- Insumos.
- Recetas.

Las credenciales se configuran mediante las variables `ADMIN_*` y `CASHIER_*`.

### Ejecución local

Se necesitan dos terminales:

**Terminal 1 – API y funciones de Vercel**

```bash
vercel dev --listen 3000
```

**Terminal 2 – Angular**

```bash
ng serve
```

Angular estará disponible en:

```text
http://localhost:4200
```

La configuración de proxy permite dirigir las solicitudes `/api` hacia el servidor local de Vercel.

## 9. Variables de entorno

Las variables deben configurarse en `.env.local` para desarrollo y en Vercel, dentro de `Settings → Environment Variables`, para producción.

| Variable | Descripción |
|---|---|
| `TURSO_DATABASE_URL` | URL de conexión a Turso. |
| `TURSO_AUTH_TOKEN` | Token de autenticación de Turso. |
| `JWT_SECRET` | Clave utilizada para firmar los tokens JWT. |
| `JWT_EXPIRES_IN` | Duración de la sesión (por defecto `8h`). |
| `BLOB_READ_WRITE_TOKEN` | Token para subir y administrar imágenes en Vercel Blob. |
| `ADMIN_EMAIL` | Correo del administrador durante el seed. |
| `ADMIN_PASSWORD` | Contraseña del administrador durante el seed. |
| `CASHIER_EMAIL` | Correo del cajero durante el seed. |
| `CASHIER_PASSWORD` | Contraseña del cajero durante el seed. |

**Importante:** el archivo `.env.local` está excluido del repositorio mediante `.gitignore`. Nunca deben publicarse tokens, contraseñas ni claves privadas.

## 10. Estructura del proyecto

```text
api/
  _lib/                  Conexión a BD, autenticación,
                         JWT, roles, errores y dinero.
  auth/
  products/
  categories/
  inventory/
  recipes/
  sales/
  payments/
  invoices/
  dashboard/
  settings/
  promotions/
  users/
  upload/
  contact.ts

scripts/
  schema.sql
  migrate.ts
  seed.ts

src/
  app/
    core/                Modelos, servicios, guards,
                         interceptors y utilidades.
    shared/              Logo, Skeleton y componentes
                         reutilizables.
    layouts/             PublicLayout y AdminLayout.
    features/
      public/             Inicio, catálogo, promociones
                          y contacto.
      auth/               Login y acceso denegado.
      admin/              POS, pagos, facturas,
                          inventario, catálogo,
                          dashboard, promociones,
                          usuarios y configuración.

public/
  assets/
    rosinelda_logo_Color.svg
```

## 11. API y endpoints

La API está organizada por módulos y utiliza métodos HTTP para realizar operaciones sobre los recursos del sistema.

| Endpoint | Acceso |
|---|---|
| `POST /api/auth/login` | Público |
| `GET /api/auth/me` | Usuario autenticado |
| `GET /api/products` | Público (productos activos) |
| `GET /api/products/:id` | Público |
| `GET /api/products?includeInactive=true` | Administrador |
| `POST /api/products` | Administrador |
| `PUT /api/products/:id` | Administrador |
| `DELETE /api/products/:id` | Administrador (desactivación) |
| `GET /api/categories` | Público |
| `POST /api/categories` | Administrador |
| `GET /api/inventory/supplies` | Administrador y cajero |
| `POST /api/inventory/supplies` | Administrador |
| `POST /api/inventory/restock` | Administrador |
| `GET /api/inventory/movements` | Administrador |
| `GET /api/recipes/:productId` | Administrador y cajero |
| `PUT /api/recipes/:productId` | Administrador |
| `POST /api/sales` | Administrador y cajero |
| `POST /api/payments/simulate` | Administrador y cajero |
| `GET /api/invoices` | Administrador y cajero |
| `GET /api/invoices/:id` | Administrador y cajero |
| Anulación de facturas | Administrador y cajero |
| `GET /api/dashboard/stats` | Administrador |
| `GET /api/settings/tax` | Público |
| `GET /api/settings/contact` | Público |
| `PUT /api/settings/tax` | Administrador |
| `PUT /api/settings/contact` | Administrador |
| `GET /api/promotions` | Público (activas); administrador (todas) |
| `POST /api/promotions` | Administrador |
| `PUT /api/promotions/:id` | Administrador |
| `DELETE /api/promotions/:id` | Administrador |
| `GET /api/users` | Administrador |
| `POST /api/users` | Administrador |
| `PUT /api/users/:id` | Administrador |
| `POST /api/upload/image` | Administrador |
| `POST /api/contact` | Público |

## 12. Uso de inteligencia artificial durante el desarrollo

Durante el desarrollo se utilizaron diferentes herramientas de inteligencia artificial como apoyo para la planificación, programación, depuración y aprendizaje de las tecnologías utilizadas.

| Herramienta | Uso |
|---|---|
| ChatGPT | Planificación de arquitectura, diseño de base de datos, resolución de problemas y comprensión de tecnologías. |
| Claude | Revisión de arquitectura, análisis de seguridad, validación de roles y lógica de pagos. |
| Claude Code | Asistencia en la implementación de componentes, servicios y funcionalidades. |
| Gemini | Apoyo en programación y resolución de problemas técnicos. |

### Participación y control del desarrollo

Las herramientas de IA se utilizaron como asistentes, pero las decisiones sobre la arquitectura, las tecnologías y las reglas del negocio fueron revisadas durante el desarrollo.

Se analizaron las propuestas de código, se corrigieron errores y se realizaron pruebas para comprobar el funcionamiento de los módulos y su integración.

Uno de los principales problemas técnicos encontrados fue la falta de correspondencia entre los nombres de los atributos utilizados en el frontend, los servicios de Angular y la estructura de la base de datos.

Por ejemplo, algunos formularios enviaban propiedades como `priceCents`, mientras que determinados endpoints de la API esperaban `price_cents`. Esta diferencia provocó errores durante las operaciones de creación y actualización de productos.

Para solucionarlo fue necesario revisar la comunicación entre las capas, identificar las diferencias en los nombres de los atributos y alinear los datos enviados y recibidos.

También se revisaron aspectos como:

- Validación de permisos y roles desde el backend.
- Manejo de pagos aprobados y rechazados.
- Integridad de las transacciones.
- Control de inventario.
- Validación de datos recibidos por los endpoints.
- Pruebas de integración sobre una base de datos local.

El objetivo fue utilizar la IA como una herramienta de apoyo para aprender, acelerar el desarrollo y resolver problemas, manteniendo la responsabilidad sobre el código, las decisiones técnicas y las pruebas realizadas.

## 13. Funcionalidades adicionales

Además de los módulos principales, el proyecto incorpora:

- Componentes Skeleton para representar estados de carga.
- Mensajes de error y estados de respuesta en la interfaz.
- Facturas imprimibles con código QR.
- Descarga de facturas en formato PDF.
- Dashboard con gráficos de ventas por hora y productos más vendidos.
- Identificación de la hora pico de ventas.
- Indicadores de inventario bajo.
- Formulario de contacto que almacena los mensajes en la base de datos.
- Gestión dinámica de promociones.
- Almacenamiento de imágenes mediante Vercel Blob.
- Actualización del catálogo público a partir de los cambios administrativos.

## 14. Alcance y limitaciones de la simulación

El proyecto está desarrollado con fines demostrativos y educativos.

Las siguientes funcionalidades no representan integraciones comerciales reales:

- **Pagos:** no existe conexión con pasarelas de pago bancarias. Los cobros se simulan dentro del sistema.
- **Facturación:** no existe conexión con el Servicio de Rentas Internas (SRI). Las facturas generadas son documentos internos de demostración.
- **Identificación:** los RUC y números de cédula utilizados son ficticios.
- **Datos comerciales:** los usuarios, clientes, ventas y pagos corresponden a información de prueba.

El sistema no solicita ni almacena datos reales de tarjetas bancarias ni información personal sensible para procesar pagos.

---

**Desarrollado por Stephan Cedillo · VibeThon 2026**
