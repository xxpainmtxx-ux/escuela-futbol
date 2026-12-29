# Academia de Fútbol

Aplicación web administrativa para control de inscritos, asistencia, mensualidades, pagos y recordatorios de WhatsApp.

## Funciones disponibles

- Inscripción de miembros con nombre, apellidos, teléfono, carnet, categoría y mensualidad personalizada.
- Búsqueda y filtrado de miembros.
- Registro de asistencia por número de carnet sin duplicados durante el mismo día.
- Registro de pagos en efectivo o QR bancario.
- Cálculo de saldo por mensualidad personalizada.
- Ficha de cada miembro con historial paginado de asistencias, pagos y mensualidades.
- Página pública de asistencia por carnet, accesible mediante un QR general.
- Preparación de recordatorios 3 días antes y el mismo día del vencimiento.
- Reportes básicos y exportación CSV.
- Integración preparada para Meta WhatsApp Cloud API o Twilio.

## Uso local

```powershell
npm install
npm run dev
```

Con la migración aplicada y una sesión autenticada, miembros, asistencias, pagos y mensualidades se leen y guardan en Supabase. Si la migración aún no se ha aplicado o el usuario no tiene perfil/permisos, la aplicación mostrará un error y no cambiará a almacenamiento local.

## Publicar en GitHub Pages

El repositorio incluye un workflow que construye y publica las páginas administrativa y pública cuando se hace push a `main`.

1. Crea un repositorio en GitHub.
2. Antes de agregar los archivos, confirma que `.env.local` no aparezca en `git status`; `.env.local`, `.env` y archivos de entorno similares están excluidos por `.gitignore`.
3. Inicializa y sube el proyecto desde PowerShell:

   ```powershell
   git init -b main
   git add .
   git status --short
   git commit -m "Initial football academy app"
   git remote add origin https://github.com/USUARIO/REPOSITORIO.git
   git push -u origin main
   ```

4. En GitHub, abre **Settings → Secrets and variables → Actions → Variables** y agrega:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`

   Son valores de configuración del cliente público y se incluirán en el JavaScript publicado. La seguridad depende de RLS; nunca agregues `SUPABASE_SERVICE_ROLE_KEY` a estas variables.

5. Abre **Settings → Pages** y elige **GitHub Actions** como fuente.
6. Espera que termine **Actions → Build and deploy to GitHub Pages**. Publicará el sitio en `https://USUARIO.github.io/REPOSITORIO/`.
7. El QR utiliza la ruta base del repositorio. Después de publicar, configura `PUBLIC_ATTENDANCE_ORIGIN` en Supabase con el origen exacto (`https://USUARIO.github.io`) y vuelve a generar/descargar el QR desde el sitio publicado.

Para un dominio propio, define además la variable de Actions `VITE_BASE_PATH` con `/`. Para el dominio estándar del repositorio, la ruta base se detecta automáticamente. GitHub Pages publica solo el frontend: Supabase y sus Edge Functions deben estar configurados y desplegados por separado.

## Configuración de Supabase

1. Confirma que `.env.local` contiene la URL del proyecto y la clave publishable. Este archivo no se versiona.
2. En Supabase, abre **SQL Editor → New query**.
3. Copia y ejecuta, en este orden, ambas migraciones:
   - `supabase/migrations/20261229174800_initial_academy.sql`
   - `supabase/migrations/20261229183400_public_attendance.sql`
   
   La primera activa RLS y no expone las tablas a `anon`. La segunda instala el límite de intentos y la RPC de asistencia pública.
4. En Supabase, abre **Authentication → Users → Add user** y crea el primer administrador con correo y contraseña. No habilites auto-registro público.
5. El perfil se crea desactivado automáticamente. En SQL Editor, activa esa cuenta y asígnale el rol inicial reemplazando el correo:

   ```sql
   update public.profiles
   set role = 'admin', is_active = true
   where id = (
     select id from auth.users
     where email = 'admin@tu-academia.bo'
   );
   ```

6. Reinicia Vite con `npm run dev`, abre la página e inicia sesión con esa cuenta.
7. Prueba crear un miembro, registrar una asistencia y guardar un pago. Verifica los datos en **Table Editor**.

La aplicación ya carga y crea miembros, asistencias y pagos en PostgreSQL cuando hay sesión. Los pagos se guardan mediante una función SQL transaccional y las asignaciones de mensualidad se mantienen en el historial.

Las cuentas nuevas quedan desactivadas por defecto. Un administrador debe asignarles el rol apropiado y activar el perfil antes de permitirles iniciar sesión.

No uses la clave `service_role` en el frontend ni la compartas. La clave publishable puede estar en el frontend porque RLS controla el acceso.

## WhatsApp automático

La función `supabase/functions/send-whatsapp/index.ts` admite dos proveedores:

### Meta

Configure como secretos de Supabase:

- `WHATSAPP_PROVIDER=meta`
- `META_WHATSAPP_TOKEN`
- `META_WHATSAPP_PHONE_ID`

### Twilio

Configure como secretos de Supabase:

- `WHATSAPP_PROVIDER=twilio`
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_WHATSAPP_FROM`

Meta y Twilio requieren cuentas aprobadas y pueden tener costos según el proveedor. Supabase Edge Functions también debe configurarse con un cron para ejecutar diariamente la creación y envío de recordatorios 3 días antes y el mismo día del vencimiento.

## QR y asistencia pública

La página pública está en `public-attendance.html`. El área administrativa **QR de asistencia** genera el código y permite descargarlo. La página acepta únicamente búsqueda y confirmación por carnet; la respuesta pública incluye el nombre y la categoría, no el teléfono ni los datos financieros.

La búsqueda y confirmación usan `supabase/functions/public-attendance/index.ts`; la función usa la clave de servicio solo en el servidor, un token de confirmación de cinco minutos y límites por IP/carnet. No se debe consultar `members` directamente desde esa página.

Para desplegar esa función con Supabase CLI:

```powershell
supabase login
supabase link --project-ref TU_PROJECT_REF
supabase functions deploy public-attendance
```

Configura como secretos de Edge Functions:

- `PUBLIC_ATTENDANCE_ORIGIN`: origen exacto del sitio desplegado, por ejemplo `https://academia.example`.
- `ATTENDANCE_HASH_SECRET`: valor aleatorio privado de 32 caracteres o más.
- `ATTENDANCE_CONFIRM_SECRET`: otro valor aleatorio privado de 32 caracteres o más.

Supabase proporciona `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` al runtime de Edge Functions. No las pongas en variables `VITE_*`.

El QR generado en localhost solo sirve para pruebas en esa computadora. Despliega primero el sitio, configura `PUBLIC_ATTENDANCE_ORIGIN` con su dominio y genera/descarga el QR desde ese dominio antes de imprimirlo.

## Pendiente antes de producción

- Probar la migración en el proyecto Supabase y validar RLS con cuentas de ambos roles.
- Implementar edición de miembros y administración de cuentas desde la aplicación.
- Automatizar generación y envío de recordatorios con Supabase Cron y proveedor WhatsApp aprobado.
- Configurar respaldo externo y probar restauración.
