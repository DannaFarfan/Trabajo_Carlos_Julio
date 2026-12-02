# Gestión Académica — CRUD con JSON Server

Aplicación web para la gestión académica de **Programas**, **Aprendices**, **Instructores**, **Cursos**, **Matrículas** y **Calificaciones**, conectada a un backend REST simulado con **JSON Server** (`Backend/message.json`), con retroalimentación dinámica de códigos HTTP, prueba controlada de error `404 Not Found` y capa automática de registro de actividad y errores (`LogService`).

---

## Estructura del proyecto

```text
Trabajo carlos julio/
├── .gitignore
├── README.md
├── Backend/
│   ├── message.json          # Base de datos JSON (persistencia y esquema)
│   ├── package.json          # Configuración del backend (json-server ^1.0.0-beta.15)
│   └── package-lock.json
├── Frontend/
│   ├── index.html            # Interfaz principal, barra de protocolo HTTP y modales
│   ├── package.json
│   ├── css/
│   │   └── styles.css        # Estilos del panel, resaltado de notas < 3.0 y logs
│   └── js/
│       ├── schemas.js        # Esquemas de entidades, columnas y validación visual
│       ├── logger.js         # Capa automática de logs de errores y operaciones
│       ├── api.js            # Cliente Fetch con captura de códigos HTTP y errores
│       └── app.js            # Lógica CRUD, dashboard, barra HTTP y vista de logs
└── Evidencias/
    ├── Error_404/
    ├── Persistencia_Verificada_Crear/
    ├── Persistencia_Verificada_Modificar/
    └── Persistencia_Verificada_Eliminar/
```

---

## Caracterizaciones del servidor (Backend)

El servidor utiliza **`json-server` (`^1.0.0-beta.15`)**, cuyas características técnicas principales son:

| Característica | Detalle |
| :--- | :--- |
| **Motor HTTP** | `@tinyhttp/app` + `milliparsec` (parser JSON) + `sirv` (archivos estáticos) |
| **Persistencia** | `lowdb` sobre el archivo [`Backend/message.json`](Backend/message.json) |
| **Observación de cambios** | Vigilancia automática de archivos con `chokidar` (en `json-server` v1+ no requiere `--watch`) |
| **Puerto por defecto** | `3000` (configurable con `-p <puerto>` / `--port <puerto>` o variable `PORT`) |
| **Host por defecto** | `localhost` (configurable con `-h <host>` / `--host <host>` o variable `HOST`) |
| **CORS** | Habilitado mediante `@tinyhttp/cors` para aceptar peticiones desde el Frontend |
| **Requisito de Node.js** | `Node.js >= 22.12.0` (según `engines` de `json-server@1.0.0-beta.15`) |
| **Comportamiento de consola** | Al iniciar, imprime el puerto activo, el archivo observado (`Watching message.json...`) y los endpoints disponibles. Su CLI inicia internamente con `logger: false` (`lib/bin.js`), por lo que la trazabilidad detallada de peticiones, tiempos (`ms`) y errores HTTP/red se registra desde la capa `LogService` del Frontend. |

### Endpoints REST expuestos

Cada colección raíz en [`Backend/message.json`](Backend/message.json) genera automáticamente sus rutas REST:

- `http://localhost:3000/programas`
- `http://localhost:3000/aprendices`
- `http://localhost:3000/instructores`
- `http://localhost:3000/cursos`
- `http://localhost:3000/matriculas`
- `http://localhost:3000/calificaciones`

### Códigos de respuesta HTTP del servidor

| Operación | Método y Ruta | Código devuelto | Comportamiento |
| :--- | :--- | :--- | :--- |
| Consultar listado o por ID | `GET /:recurso` / `GET /:recurso/:id` | **`200 OK`** | Retorna el arreglo o registro JSON solicitado. |
| Registrar nuevo elemento | `POST /:recurso` | **`201 Created`** | Persiste el nuevo registro en `message.json` y lo retorna con su `id`. |
| Actualizar registro | `PUT /:recurso/:id` / `PATCH /:recurso/:id` | **`200 OK`** | Actualiza el registro existente en `message.json`. |
| Eliminar registro | `DELETE /:recurso/:id` | **`200 OK`** | Elimina el registro y retorna el objeto eliminado. |
| Cuerpo inválido | `POST` / `PUT` / `PATCH` sin objeto JSON | **`400 Bad Request`** | Responde `{ "error": "Body must be a JSON object" }`. |
| Recurso o ID inexistente | `GET` / `PUT` / `DELETE` con ID inexistente | **`404 Not Found`** | Responde `{ "error": "Not Found" }` sin detener el servidor. |

---

## Cómo levantar el servidor y ejecutar el proyecto

### 1. Requisitos previos

Verifica que cuentas con Node.js y npm instalados:

```bash
node -v
npm -v
```

> **Nota:** `json-server@1.0.0-beta.15` requiere **Node.js `>= 22.12.0`**.

### 2. Instalar dependencias del servidor

Desde la raíz del proyecto, entra a la carpeta `Backend` e instala los paquetes definidos en [`Backend/package.json`](Backend/package.json):

```bash
cd Backend
npm install
```

### 3. Iniciar JSON Server

Ejecuta el servidor apuntando al archivo de datos [`Backend/message.json`](Backend/message.json):

```bash
npx json-server message.json
```

Si necesitas usar otro puerto (por ejemplo `3001`) o especificar host:

```bash
npx json-server message.json --port 3001 --host localhost
```

Cuando el servidor arranque correctamente, verás en la terminal una salida similar a:

```text
JSON Server started on PORT :3000
Press CTRL-C to stop
Watching message.json...

Index:
http://localhost:3000/

Static files:
Serving ./public directory if it exists

Endpoints:
http://localhost:3000/programas
http://localhost:3000/aprendices
http://localhost:3000/instructores
http://localhost:3000/cursos
http://localhost:3000/matriculas
http://localhost:3000/calificaciones
```

> **Importante:** Mantén esta terminal abierta mientras utilizas el Frontend. Si la cierras, la interfaz mostrará el aviso de desconexión (`SIN CONEXIÓN`).

### 4. Abrir el Frontend

Con el servidor corriendo en otra terminal (o en segundo plano), abre [`Frontend/index.html`](Frontend/index.html):

- **Opción A (recomendada — servidor estático local):**
  - Con la extensión **Live Server** en VS Code sobre `Frontend/index.html`, o desde la raíz ejecutando:
    ```bash
    npx serve Frontend
    ```
- **Opción B (directa):** abrir el archivo `Frontend/index.html` directamente en el navegador.

Si iniciaste JSON Server en un puerto diferente a `3000`, haz clic en el botón de conexión en la parte inferior de la barra lateral (`http://localhost:3000`) para actualizar la URL base del servidor.

---

## Funcionalidades implementadas en el CRUD

1. **Listado de calificaciones y resaltado visual (`< 3.0`):**
   - En la vista **Calificaciones** y en **Últimas Calificaciones** del resumen, las notas inferiores a `3.0` se resaltan con fila roja suave, borde izquierdo de alerta (`row-low-grade`), insignia `⚠ X.X · Bajo 3.0`, etiqueta `Nota < 3.0` en la observación y filtro específico (`Notas inferiores a 3.0 (Alerta)` / `Notas aprobadas (≥ 3.0)`).
2. **Retroalimentación dinámica de protocolo HTTP (`#protocolBar`):**
   - Muestra en tiempo real el código de respuesta (`200 OK`, `201 Created`, `404 Not Found`), el método y endpoint ejecutado, el mensaje descriptivo y la hora de la operación, acompañado de notificaciones *toast*.
3. **Simulación controlada y captura de `404 Not Found`:**
   - Permite consultar cualquier ID puntual desde la barra superior (`Consultar ID`) o ejecutar una prueba controlada mediante **`Simular 404 Not Found`**, capturando la excepción HTTP `404` y mostrando una alerta amigable no bloqueante (`#friendlyAlert`).
4. **Capa automática de logs (`Registro de Logs`):**
   - [`Frontend/js/logger.js`](Frontend/js/logger.js) registra automáticamente cada operación (`GET`, `POST`, `PUT`, `DELETE`) y cada error (`404 Not Found`, fallos de red, errores de validación de formularios y excepciones globales JS) en `localStorage`, en la consola del navegador (`DevTools`) y en la vista **Registro de Logs** (con filtros por nivel/método y exportación a `.json`).

---

## Evidencias

### 1. Ejecución simultánea: capa de registros de actividad (logs) y consola del servidor

Este apartado documenta la ejecución simultánea entre la **consola del servidor JSON Server** y la **capa de registros de actividad (logs)** del Frontend (`Registro de Logs` + consola DevTools).

#### Cómo reproducir y capturar la evidencia
1. En la terminal (lado izquierdo de la pantalla), inicia el servidor en `Backend/`:
   ```bash
   cd Backend
   npx json-server message.json
   ```
2. En el navegador (lado derecho de la pantalla), abre el Frontend y navega a **Calificaciones** o **Registro de Logs** (opcionalmente abre **DevTools → Console** para visualizar también los eventos emitidos por `LogService`).
3. Ejecuta las operaciones clave para generar trazabilidad completa:
   - **Consulta (`GET` → `200 OK`):** clic en **Actualizar** o **Consultar ID** con `1`.
   - **Creación (`POST` → `201 Created`):** registra una nueva calificación (por ejemplo con nota `< 3.0` para validar el resaltado visual).
   - **Actualización (`PUT` → `200 OK`):** edita el registro creado.
   - **Error controlado (`GET` → `404 Not Found`):** clic en **Simular 404 Not Found**.
   - **Eliminación (`DELETE` → `200 OK`):** elimina el registro de prueba.
4. Guarda la captura en `Evidencias/Logs_Simultaneos/Ejecucion_Simultanea_Logs_Servidor.png`.

#### Captura de ejecución simultánea (Servidor + Capa de Logs)

<!-- Reemplaza o agrega el archivo en la ruta indicada cuando tomes la captura -->
![Ejecución simultánea entre consola del servidor y capa de logs](Evidencias/Logs_Simultaneos/Ejecucion_Simultanea_Logs_Servidor.png)

> **Lista de verificación de la captura:**
> - [ ] Terminal visible ejecutando `npx json-server message.json` en el puerto `3000` con los endpoints activos.
> - [ ] Vista **Registro de Logs** (y/o consola DevTools) mostrando en simultáneo las operaciones `200 OK`, `201 Created` y la alerta automática `404 Not Found` con su duración en `ms` y marca de tiempo.

---

### 2. Verificación controlada de error `404 Not Found`

- **Captura de error `404 Not Found` en la interfaz sin bloqueo de la aplicación:**

![Verificación de error 404](Evidencias/Error_404/Verificacion_de_error_404.png)

---

### 3. Evidencias de persistencia CRUD sobre `message.json`

#### Crear registro (`POST` → `201 Created`)
| Estado inicial (JSON / Servidor) | Estado inicial (Web) | Creación en la Web | Después de crear (Persistencia) |
| :---: | :---: | :---: | :---: |
| ![Antes de crear](Evidencias/Persistencia_Verificada_Crear/Antes_de_Crear.png) | ![Antes de la creación web](Evidencias/Persistencia_Verificada_Crear/Antes_de_la_Creacion_Web.png) | ![Creación web](Evidencias/Persistencia_Verificada_Crear/Creacion_Web.png) | ![Después de crear](Evidencias/Persistencia_Verificada_Crear/Despues_de_Crear.png) |

#### Modificar registro (`PUT` → `200 OK`)
| Estado previo (JSON / Servidor) | Estado previo (Web) | Modificación en la Web | Después de modificar (Persistencia) |
| :---: | :---: | :---: | :---: |
| ![Antes de modificar](Evidencias/Persistencia_Verificada_Modificar/Antes_de_Modificar.png) | ![Antes de la modificación web](Evidencias/Persistencia_Verificada_Modificar/Antes_de_la_Modificacion_Web.png) | ![Modificación web](Evidencias/Persistencia_Verificada_Modificar/Modificacion_Web.png) | ![Después de modificar](Evidencias/Persistencia_Verificada_Modificar/Despues_de_Modificar.png) |

#### Eliminar registro (`DELETE` → `200 OK`)
| Estado previo (JSON / Servidor) | Estado previo (Web) | Después de eliminar (JSON / Servidor) | Después de eliminar (Web) |
| :---: | :---: | :---: | :---: |
| ![Antes de eliminar](Evidencias/Persistencia_Verificada_Eliminar/Antes_de_Elminar.png) | ![Antes de eliminar web](Evidencias/Persistencia_Verificada_Eliminar/Antes_de_Eliminar_Web.png) | ![Después de eliminar](Evidencias/Persistencia_Verificada_Eliminar/Despues_de_Eliminar.png) | ![Después de eliminar web](Evidencias/Persistencia_Verificada_Eliminar/Despues_de_Eliminar_Web.png) |
