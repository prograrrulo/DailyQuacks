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

Cada persona crea su cuenta como prefiera:

- **Correo y contraseña**, con opción de recuperarla si la olvida.
- **Código por correo**, sin contraseña.
- **Google, GitHub, Discord, Apple, Microsoft…**: la página muestra solo los botones de los proveedores que actives en Supabase. Los lee de ahí, así que no hay que tocar el código.

Sin claves en `config.js`, la página funciona igual y guarda los favoritos solo en el navegador.

### Configuración en Supabase

1. **Crea la tabla.** Ve a *SQL Editor* → *New query*, pega el contenido de `supabase/setup.sql` y pulsa *Run*.
2. **Di desde dónde se entra.** En *Authentication* → *URL Configuration*:
   - *Site URL*: `https://prograrrulo.github.io/DailyQuacks/`
   - *Redirect URLs*: añade esa misma dirección, y también `http://localhost:*/**` si vas a probar en local con un servidor.
3. **Pon el código en los correos.** En *Authentication* → *Emails*, añade esta línea a las plantillas **Confirm signup**, **Magic Link** y **Reset Password**:
   ```html
   <p>O escribe este código en DailyQuacks: <strong>{{ .Token }}</strong></p>
   ```
   Con el código se puede entrar desde cualquier sitio, incluso abriendo `index.html` como archivo, donde el enlace del correo no puede volver a la página.
4. **Revisa los métodos de entrada.** En *Authentication* → *Sign In / Providers*:
   - **Email** viene activado. Si desactivas *Confirm email*, las cuentas con contraseña se crean al momento, sin correo de confirmación.
   - **Google, GitHub, Discord…**: actívalos aquí. Cada uno pide un *Client ID* y un *Client Secret* que se sacan de la consola de ese servicio. Supabase enlaza a la guía de cada uno y te da la *Callback URL* que debes pegar allí.
5. **Copia las claves en `config.js`.** En *Project Settings* → *API Keys* copia la *Project URL* y la clave *anon public* (o la *publishable*). Esa clave es pública y puede ir en el repositorio: las reglas de `setup.sql` hacen que cada cuenta solo pueda leer y cambiar sus propios favoritos. **Nunca pongas la clave *service_role* ni la *secret*.**

### Límites

- **Correos:** el servidor de correo gratuito de Supabase envía muy pocos correos por hora. Si la va a usar más gente, configura tu propio SMTP en *Authentication* → *Emails* → *SMTP Settings* (Resend, Brevo, etc. tienen planes gratis).
- **Google, GitHub y demás** solo funcionan en la web publicada. En el archivo local se usa el correo.

## Publicarla en internet

En GitHub, ve a *Settings* → *Pages*, elige la rama `main` y la carpeta `/ (root)`, y guarda. En un par de minutos estará en `https://prograrrulo.github.io/DailyQuacks/`.
