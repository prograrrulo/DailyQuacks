# DailyQuacks

Todos tus juegos diarios en un solo sitio: Krillion, Duotrigordle, Globle y 78 más, con buscador, etiquetas y favoritos.

Para usarla basta con abrir `index.html` en el navegador. Cada tarjeta abre el juego en su web oficial.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | La página. |
| `games.js` | La lista de juegos. Para añadir uno, copia una línea y cambia sus datos. |
| `img/` | Miniaturas oficiales de cada juego. |
| `config.js` | Claves de Supabase para las cuentas. |
| `supabase/setup.sql` | Tabla de favoritos y sus reglas de seguridad. |

## Cuentas

Hay dos formas de crear la cuenta y entrar:

- **Correo y contraseña**, con opción de recuperarla si se olvida.
- **Google.** El botón aparece solo cuando Google está activado en Supabase.

Sin claves en `config.js`, la página funciona igual y guarda los favoritos solo en el navegador.

### Configuración en Supabase

1. **Crea la tabla.** Ve a *SQL Editor* → *New query*, pega el contenido de `supabase/setup.sql` y pulsa *Run*.
2. **Di desde dónde se entra.** En *Authentication* → *URL Configuration*:
   - *Site URL*: `https://prograrrulo.github.io/DailyQuacks/`
   - *Redirect URLs*: añade esa misma dirección, y también `http://localhost:*/**` si vas a probar en local con un servidor.
3. **Pon el código en los correos.** En *Authentication* → *Emails*, añade esta línea a las plantillas **Confirm signup** y **Reset Password**:
   ```html
   <p>O escribe este código en DailyQuacks: <strong>{{ .Token }}</strong></p>
   ```
   Con el código se puede confirmar la cuenta o cambiar la contraseña desde cualquier sitio, incluso abriendo `index.html` como archivo, donde el enlace del correo no puede volver a la página.
4. **Correo y contraseña.** Ya viene activado en *Authentication* → *Sign In / Providers* → *Email*. Si desactivas *Confirm email*, las cuentas se crean al momento, sin correo de confirmación. Es más cómodo, pero cualquiera podría registrarse con un correo que no es suyo.
5. **Google.**
   1. En [Google Cloud Console](https://console.cloud.google.com/), crea un proyecto.
   2. En *APIs y servicios* → *Pantalla de consentimiento de OAuth*, elige *Externo* y rellena el nombre de la app y tu correo.
   3. En *Credenciales* → *Crear credenciales* → *ID de cliente de OAuth*, elige *Aplicación web*:
      - *Orígenes de JavaScript autorizados*: `https://prograrrulo.github.io`
      - *URIs de redireccionamiento autorizados*: la *Callback URL* que muestra Supabase en *Sign In / Providers* → *Google* (`https://vtpvbmdfketqdkotnmes.supabase.co/auth/v1/callback`).
   4. Copia el *ID de cliente* y el *Secreto de cliente* en Supabase, en *Sign In / Providers* → *Google*, activa el proveedor y guarda.
6. **Copia las claves en `config.js`.** En *Project Settings* → *API Keys* copia la *Project URL* y la clave *anon public* (o la *publishable*). Esa clave es pública y puede ir en el repositorio: las reglas de `setup.sql` hacen que cada cuenta solo pueda leer y cambiar sus propios favoritos. **Nunca pongas la clave *service_role* ni la *secret*.**

### Límites

- **Correos:** el servidor de correo gratuito de Supabase envía muy pocos correos por hora. Si la va a usar más gente, configura tu propio SMTP en *Authentication* → *Emails* → *SMTP Settings* (Resend, Brevo, etc. tienen planes gratis).
- **Google** solo funciona en la web publicada. En el archivo local se usa correo y contraseña.

## Publicarla en internet

En GitHub, ve a *Settings* → *Pages*, elige la rama `main` y la carpeta `/ (root)`, y guarda. En un par de minutos estará en `https://prograrrulo.github.io/DailyQuacks/`.
