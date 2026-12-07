# DailyQuacks

Todos tus juegos diarios en un solo sitio: Krillion, Duotrigordle, Globle y 78 más, con buscador, etiquetas y favoritos.

Para usarla basta con abrir `index.html` en el navegador. Cada tarjeta abre el juego en su web oficial.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | La página. |
| `games.js` | La lista de juegos. Para añadir uno, copia una línea y cambia sus datos. |
| `img/` | Miniaturas oficiales de cada juego. |
| `config.js` | Claves de Supabase para las cuentas (opcional). |
| `supabase/setup.sql` | Tabla de favoritos y sus reglas de seguridad. |

## Cuentas con correo (opcional)

Sin configurar nada, los favoritos se guardan en el navegador. Con Supabase, cada persona entra con su correo (sin contraseña) y sus favoritos le siguen a cualquier dispositivo. Es gratis.

1. **Crea el proyecto.** Entra en [supabase.com](https://supabase.com), regístrate y pulsa *New project*. Elige un nombre y una región cercana (por ejemplo, *West EU*).
2. **Crea la tabla.** En el proyecto, ve a *SQL Editor* → *New query*, pega el contenido de `supabase/setup.sql` y pulsa *Run*.
3. **Pon el código en el correo.** Ve a *Authentication* → *Emails* → *Magic Link* y añade esta línea al mensaje, para que el correo traiga también un código de 6 dígitos:
   ```html
   <p>O escribe este código en DailyQuacks: <strong>{{ .Token }}</strong></p>
   ```
   El código es lo que permite entrar cuando abres la página como archivo local. En la web publicada también sirve el enlace del correo.
4. **Di desde dónde se entra.** En *Authentication* → *URL Configuration*:
   - *Site URL*: `https://prograrrulo.github.io/DailyQuacks/`
   - *Redirect URLs*: añade esa misma dirección.
5. **Copia las claves.** En *Project Settings* → *API* copia la *Project URL* y la clave *anon public* en `config.js`.

La clave *anon* es pública y puede ir en el repositorio: las reglas de `setup.sql` hacen que cada cuenta solo pueda leer y cambiar sus propios favoritos.

El servidor de correo gratuito de Supabase envía pocos correos por hora. Si lo va a usar mucha gente, configura tu propio SMTP en *Authentication* → *Emails* → *SMTP Settings*.

## Publicarla en internet

En GitHub, ve a *Settings* → *Pages*, elige la rama `main` y la carpeta `/ (root)`, y guarda. En un par de minutos estará en `https://prograrrulo.github.io/DailyQuacks/`.
