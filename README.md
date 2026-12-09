# LotiManage

Sistema web para cobrar el consumo de agua por lote en lotificaciones.

| Carpeta | Contenido |
|---|---|
| `backend/` | API en Laravel 13. Las migraciones están en `backend/database/`. |
| `frontend/` | Pantallas en React con Vite. |
| `database/` | PostgreSQL en Docker. |

La app usa un solo dominio: lo que empieza con `/api` va a Laravel y el resto a React.

## Requisitos

- PHP 8.4 o más con las extensiones `pdo_pgsql`, `intl`, `gd` y `zip`
- Composer 2
- Node 22.22, 24.15 o 26, o más reciente
- Docker Desktop, solo para PostgreSQL

## Instalar por primera vez

Comandos para PowerShell, en la carpeta del proyecto:

```powershell
Copy-Item database/.env.example database/.env
Copy-Item backend/.env.example backend/.env
```

Ponga la misma `DB_PASSWORD` en los dos archivos `.env` **antes** de crear la base de datos. Luego:

```powershell
docker compose --project-directory database up -d --wait
composer --working-dir=backend install
php backend/artisan key:generate
php backend/artisan migrate --seed
npm --prefix frontend install
```

## Usar la app

Con Docker Desktop abierto, en dos terminales:

```powershell
php backend/artisan serve
```

```powershell
npm --prefix frontend run dev
```

Abra <http://localhost:5173>. PostgreSQL arranca solo con Docker Desktop.

### Usuarios de prueba

`migrate --seed` los crea solo en el entorno local. La contraseña de los tres es `loti-prueba-local`.

| Usuario | Rol | Al entrar |
|---|---|---|
| `admin` | Administrador | Configura los dos pasos |
| `supervisor` | Supervisor | Configura los dos pasos |
| `cobrador` | Cobrador | Entra directo |

Para los dos pasos necesita una app autenticadora en su teléfono, como Google Authenticator.

### Crear un administrador

Sirve para el primer administrador en producción, o si el único administrador perdió su teléfono y sus códigos:

```powershell
php backend/artisan app:create-admin
```

## Pruebas

```powershell
composer --working-dir=backend test
npm --prefix frontend test
```

Pest usa la base `loti_manage_testing`, separada de sus datos. Docker la crea la primera vez que arranca.

## Cómo revisar la fase 1

1. Entre como `cobrador`: ve solo Buscar lote, Mi ruta, Cobros de hoy y Perfil. Si escribe `/users` en la dirección, la app no lo deja entrar.
2. Entre como `admin`: no puede usar la app hasta configurar los dos pasos. Guarde los códigos de recuperación.
3. En **Usuarios**, cree uno. La contraseña temporal se muestra una sola vez y debe cambiarse al entrar.
4. Con un usuario abierto en otro navegador, desactívelo: pierde la sesión en su siguiente acción.
5. Reduzca la ventana: el menú lateral pasa a ser una barra inferior, como en el celular.

## Cómo revisar la fase 2

Si ya tenía la app instalada, agregue las tablas nuevas y los datos de prueba. No se borra nada:

```powershell
php backend/artisan migrate --seed
```

Los datos de prueba son dos lotificaciones: Los Pinos, con 35 lotes y asignada a `cobrador`, y Vista Hermosa, con 10 lotes.

1. Como `admin`, en **Lotificaciones**, cree una con varias manzanas. Antes de guardar, la app muestra el total y los códigos de los lotes.
2. En **Lotes**, abra uno. La app indica que faltan el propietario y el medidor: complételos desde su ficha.
3. Registre un cambio de medidor: el anterior queda en el historial con su lectura final y el motivo.
4. En la ficha de la lotificación, agregue una tarifa para el mes siguiente: la de este mes sigue vigente.
5. Intente borrar una lotificación con clientes o medidores: la app no lo permite. Una con todos sus lotes vacíos sí se puede borrar.
6. En **Configuración**, suba un logo y cambie el tiempo sin actividad.
7. En **Usuarios**, edite un cobrador y asígnele lotificaciones.
8. Como `supervisor`: puede editar lotes, medidores y clientes, pero solo ver lotificaciones y tarifas.

## Cómo revisar la fase 3

Si ya tenía la app instalada, instale el paquete del recibo en PDF y agregue las tablas y los datos de prueba. No se borra nada:

```powershell
composer --working-dir=backend install
```

```powershell
php backend/artisan migrate --seed
```

En Los Pinos, LP-A-1 está al día, LP-A-2 debe dos meses y LP-A-3 debe uno. Use el tamaño de un celular: en Chrome, F12 y luego Ctrl+Shift+M.

1. Como `cobrador`, en **Buscar lote**, escriba `lpa2` o el nombre del cliente, o llegue por lotificación y manzana.
2. Ingrese la lectura, por ejemplo 1580. La app muestra el consumo y, al guardar, los meses que debe con un recargo fijo por cada mes vencido.
3. Elija qué meses se pagan: siempre desde el más antiguo. Cobre en efectivo con un número de recibo y descargue el recibo en PDF.
4. En LP-A-3, use **No se pudo leer el medidor** y luego **Cobrar solo la deuda** con una transferencia: queda por verificar, y el recibo lo dice.
5. En LP-A-1, guarde una lectura sin cobrarla y corríjala. Después de un pago ya no se puede corregir.
6. Revise **Mi ruta** y **Cobros de hoy**.
7. Como `supervisor`, abra un lote en **Lotes**: están sus lecturas, sus recibos y la corrección de la última lectura. En **Cobros de hoy** ve los de todos.

El botón para compartir el PDF por WhatsApp aparece solo si el navegador puede compartir archivos, y en un celular eso necesita HTTPS. Mientras tanto, el recibo se descarga.

Verificar transferencias, corregir pagos, alertas y cortes son de la fase 4. Las pantallas de otras fases dicen "Disponible próximamente".

## Cómo revisar la fase 4

Agregue las tablas nuevas y los datos de ejemplo de esta fase. No se borra nada:

```powershell
php backend/artisan migrate
```

```powershell
php backend/artisan db:seed --class=SupervisionSeeder
```

En Los Pinos, LP-A-4 (Ana Beatriz Flores) debe 3 meses vencidos y LP-A-5 (Carlos Ernesto Ruiz) lleva 2 meses sin leer, con lectura urgente.

Dos tareas corren solas cada día: a las 00:05 marcan los cobros vencidos y a las 00:10 levantan las alertas de lectura urgente. Correrlas dos veces no duplica recargos ni alertas. En su computadora, déjelas corriendo en otra terminal:

```powershell
php backend/artisan schedule:work
```

O córralas una vez a mano:

```powershell
php backend/artisan charges:mark-overdue
```

```powershell
php backend/artisan alerts:raise-urgent
```

Sin las tareas, la app igual calcula el recargo con la fecha de hoy.

1. Como `supervisor`, abra **Alertas**. En **Lectura urgente**, LP-A-5 ofrece **Ir a leer** o **Cobrar estimado**. El estimado muestra el promedio de los meses con lectura real antes de autorizarlo. Con la siguiente lectura real se descuentan los m³ estimados; si sobran, se descuentan de los meses siguientes.
2. En **Para corte** está LP-A-4. Ábralo y use **Registrar corte**. Mientras esté cortado no se lee ni tiene cobros o recargos nuevos.
3. Como `cobrador`, cobre toda la deuda de LP-A-4 en la visita. Después, como `supervisor`, use **Registrar reconexión** con la lectura del medidor: se crea un cobro con los m³ desde la última lectura más el cargo de reconexión, que se cobra en la visita como cualquier mes.
4. **Dejar sin servicio** y **Restablecer servicio** piden un motivo. Solo la oficina registra corte, reconexión y "sin servicio".
5. Registre una transferencia como `cobrador`. Como `supervisor`, en **Verificar transferencias**, confírmela o recházela con un motivo. Si se rechaza, sus meses vuelven a deberse.
6. Para un pago equivocado, use **Pedir corrección** en **Cobros de hoy**, en **Pagos** o en la ficha del lote. En **Correcciones**, la oficina la aprueba o la rechaza. Al aprobarla, el pago queda anulado pero visible, y sus meses vuelven a deberse. **Registrar el pago correcto** abre la búsqueda del lote, y el pago lleva la fecha del pago anulado, sin recargo por el error.
7. Una lectura ya pagada se corrige así: primero la corrección del pago, después la corrección de la lectura en la ficha del lote, y luego el pago de nuevo.
8. En **Pagos** está el historial con filtros. El cobrador ve sus correcciones en **Perfil**.

## Cómo revisar la fase 5

Instale los dos paquetes nuevos: Laravel Excel para exportar y Recharts para las gráficas. No hay cambios en la base de datos:

```powershell
composer --working-dir=backend install
```

```powershell
npm --prefix frontend install
```

1. Entre como `admin` o `supervisor`: el inicio es el **Panel**. Muestra lo cobrado este mes, la deuda total a hoy, los lotes con deuda y las lecturas pendientes. Tiene dos gráficas de los últimos 6 meses, facturado contra cobrado y consumo en m³, y la ronda del mes por manzana. Cada gráfica tiene una pestaña **Tabla** con los números exactos. El filtro de lotificación cambia las cifras y las gráficas.
2. En **Reportes** están los 4: lotes con deuda, facturado contra cobrado, total cobrado y consumo por lotificación. El periodo puede ser mensual, bimestral, trimestral, 6 meses, año o entre fechas. Los periodos fijos terminan en el mes presente y lo incluyen. Lotes con deuda no usa periodo: es la deuda a hoy.
3. Cobrado cuenta solo los pagos confirmados, en el mes en que se pagaron. Facturado es el consumo de cada mes más sus recargos, en columnas separadas.
4. Descargue cualquier reporte con **Excel** o **PDF**. Los dos traen el periodo y los filtros que se usaron, y los mismos totales que la pantalla.
5. Como `admin`, en **Auditoría** está quién cambió qué y cuándo, con el valor anterior y el nuevo. Se filtra por usuario, tipo de registro, acción y fechas. Nadie puede editar ni borrar estos registros.

## Producción

El despliegue completo es parte de la fase 6. Lo que ya se sabe:

- En `backend/.env`: `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL` con `https://`, `SESSION_SECURE_COOKIE=true` y `SANCTUM_STATEFUL_DOMAINS` con el dominio real.
- `npm --prefix frontend run build` genera las pantallas en `frontend/dist`. El servidor entrega esos archivos, responde `index.html` en cualquier otra ruta y envía `/api` a Laravel.
- Si hay un proxy delante de Laravel, hay que configurar `trustProxies` en `backend/bootstrap/app.php` con la dirección de ese proxy. Sin eso, la auditoría y los límites de intentos ven la IP del proxy, no la del usuario.
- El servidor debe enviar con las pantallas las cabeceras de seguridad de `frontend/vite.config.js`.
