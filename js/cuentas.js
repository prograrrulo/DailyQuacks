// Cuentas con Supabase: entrar (Google o correo y contraseña), perfil (nickname y foto),
// menú de la cuenta, cambiar contraseña y amigos. Usa window.DQ de js/app.js.
{
const DQ = window.DQ, esc = DQ.esc;
const CFG = window.DQ_SUPABASE || {};
const SB_LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.115.0/dist/umd/supabase.js';
const $ = id => document.getElementById(id);
const isWeb = location.protocol.startsWith('http');
const here = () => isWeb ? location.href.split('#')[0] : undefined;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const NICK_RE = /^[A-Za-z0-9_.ñÑ]{3,20}$/;
const PROVIDERS = { google:['Google','#ea4335','G'] };

let sb = null, user = null, perfil = null, sentTo = '';
let rel = { amigos: [], recibidas: [], enviadas: [] }; // listas de perfiles según la relación

const toastEl = $('toast');
const toast = t => { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => toastEl.classList.remove('on'), 3500); };
const msgOf = el => (t, err) => { el.textContent = t; el.classList.toggle('err', !!err); };
const errText = (error, fallback) => {
  if (!error) return fallback;
  if (error.status === 429) return 'Demasiados intentos seguidos. Espera un minuto y vuelve a probar.';
  const m = (error.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'Correo o contraseña incorrectos.';
  if (m.includes('at least')) return 'La contraseña es demasiado corta (mínimo 6 caracteres).';
  if (m.includes('weak')) return 'Esa contraseña es demasiado fácil. Prueba con otra más larga.';
  if (m.includes('should be different')) return 'La nueva contraseña tiene que ser distinta de la anterior.';
  if (m.includes('reauthentication')) return 'Por seguridad, sal de la cuenta, vuelve a entrar y repite el cambio.';
  if (m.includes('signups not allowed') || m.includes('signup is disabled')) return 'Ahora mismo no se pueden crear cuentas nuevas.';
  if (error.code === 'PGRST205' || error.code === '42P01') return 'Falta preparar la base de datos (02_perfiles_amigos.sql).';
  return fallback + (error.message ? ` (${error.message})` : '');
};

// Avisa a js/resultados.js de que cambió la sesión, el perfil o los amigos.
const emit = () => document.dispatchEvent(new CustomEvent('dq:sesion'));

// ---------- Avatares ----------
const COLORS = ['#2a9d8f','#e76f51','#457b9d','#9b5de5','#f4a261','#e63946','#1d3557','#06a77d'];
const colorOf = s => COLORS[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const avatar = (p, size = 36) => {
  const name = p?.nickname || user?.email || '?';
  const st = `width:${size}px;height:${size}px;font-size:${Math.round(size * .45)}px`;
  return p?.avatar_url
    ? `<img class="av" src="${esc(p.avatar_url)}" alt="" style="${st}" referrerpolicy="no-referrer">`
    : `<span class="av" style="${st};background:${colorOf(name)}">${esc(name[0].toUpperCase())}</span>`;
};

// ---------- Cabecera y menú ----------
const acct = $('acct'), mineHint = $('mineHint');
const pending = () => rel.recibidas.length;
const renderAcct = () => {
  if (!sb) { acct.innerHTML = ''; return; }
  if (!user) {
    acct.innerHTML = '<button class="btn" id="openLogin">Entrar o crear cuenta</button>';
    mineHint.textContent = 'Guardados en este navegador. Entra en tu cuenta para tenerlos en todos tus dispositivos.';
    return;
  }
  const name = perfil?.nickname || user.email || 'Tu cuenta', n = pending();
  acct.innerHTML = `
    <div class="menuwrap">
      <button class="me" id="meBtn" aria-haspopup="menu" aria-expanded="false" aria-controls="meMenu">
        ${avatar(perfil, 36)}<span class="who">${esc(name)}</span>${n ? `<b class="badge" aria-label="${n} solicitudes">${n}</b>` : ''}
        <svg viewBox="0 0 24 24" width="18" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>
      </button>
      <div class="menu" id="meMenu" role="menu" hidden>
        <div class="menuhead">${avatar(perfil, 44)}<div><b>${esc(name)}</b><small>${esc(user.email || '')}</small></div></div>
        <button role="menuitem" data-act="cuenta">Cuenta</button>
        <button role="menuitem" data-act="amigos">Amigos${n ? ` <b class="badge">${n}</b>` : ''}</button>
        <button role="menuitem" data-act="pass">Cambiar contraseña</button>
        <button role="menuitem" data-act="salir" class="danger">Salir de la cuenta</button>
      </div>
    </div>`;
  mineHint.textContent = 'Guardados en tu cuenta: los verás en cualquier dispositivo donde entres. Pulsa la estrella para añadir o quitar.';
};
const menuOpen = open => {
  const m = $('meMenu'), b = $('meBtn'); if (!m) return;
  m.hidden = !open; b.setAttribute('aria-expanded', open);
  if (open) m.querySelector('[role=menuitem]').focus();
};
acct.addEventListener('click', async e => {
  if (e.target.closest('#openLogin')) return openLogin();
  if (e.target.closest('#meBtn')) return menuOpen($('meMenu').hidden);
  const item = e.target.closest('[data-act]'); if (!item) return;
  menuOpen(false);
  const act = item.dataset.act;
  if (act === 'cuenta') openPerfil();
  if (act === 'amigos') openAmigos();
  if (act === 'pass') openPass();
  if (act === 'salir') { await sb.auth.signOut(); toast('Has cerrado sesión.'); }
});
acct.addEventListener('keydown', e => {
  const m = $('meMenu'); if (!m || m.hidden) return;
  const items = [...m.querySelectorAll('[role=menuitem]')], i = items.indexOf(document.activeElement);
  if (e.key === 'Escape') { menuOpen(false); $('meBtn').focus(); }
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
});
document.addEventListener('click', e => { if (!e.target.closest('.menuwrap')) menuOpen(false); });

// ---------- Favoritos en la cuenta ----------
const pushFavs = async list => {
  const { error } = await sb.from('favoritos').upsert({ user_id: user.id, juegos: list, updated_at: new Date().toISOString() });
  if (error) toast('No se pudieron guardar tus favoritos. Inténtalo de nuevo.');
};
const pullFavs = async () => {
  const { data, error } = await sb.from('favoritos').select('juegos').eq('user_id', user.id).maybeSingle();
  if (error) { toast('No se pudieron cargar tus favoritos.'); return; }
  if (data) DQ.setFavs(data.juegos);
  else await pushFavs(DQ.getFavs()); // primera vez: la cuenta empieza con los favoritos de este navegador
};

// ---------- Sesión ----------
const loadPerfil = async () => {
  const { data, error } = await sb.from('perfiles').select('id,nickname,avatar_url').eq('id', user.id).maybeSingle();
  if (error) { console.warn(error); perfil = null; return false; }
  perfil = data; return true;
};
const setUser = async u => {
  if ((u?.id || null) === (user?.id || null)) return;
  user = u || null; perfil = null; rel = { amigos: [], recibidas: [], enviadas: [] };
  if (user) {
    DQ.onFavsChange = pushFavs;
    await pullFavs();
    const ok = await loadPerfil();
    renderAcct();
    if (ok && !perfil) openPerfil(true); // primera vez: elegir nickname y foto
    emit();
    loadRel().then(() => { renderAcct(); emit(); });
  } else {
    DQ.onFavsChange = null;
    DQ.setFavs(DQ.localFavs());
    renderAcct(); emit();
  }
};

// ---------- Entrar / crear cuenta ----------
const dlg = $('login'), form = $('loginForm'), go = $('loginGo');
const emailIn = $('email'), passIn = $('pass'), codeIn = $('code'), newPassIn = $('newpass');
const setMsg = msgOf($('loginMsg'));
const ui = { mode: 'signin', step: 'main', codeType: 'signup' };
const drawLogin = () => {
  const { mode, step } = ui, up = mode === 'signup';
  for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.mode === mode);
  $('tabs').hidden = step !== 'main';
  $('stepMain').hidden = step !== 'main';
  $('stepCode').hidden = step !== 'code';
  $('stepNewPass').hidden = step !== 'newpass';
  $('forgot').hidden = up;
  passIn.autocomplete = up ? 'new-password' : 'current-password';
  const hasProv = !!$('provs').children.length;
  $('provs').hidden = $('orLine').hidden = !hasProv;
  $('loginIntro').textContent =
    step === 'code' ? `Te hemos enviado un correo a ${sentTo}. ${isWeb ? 'Pulsa el enlace que trae o escribe aquí el código.' : 'Escribe aquí el código que trae.'}`
    : step === 'newpass' ? 'Elige tu nueva contraseña.'
    : up ? (hasProv ? 'Créala con tu cuenta de Google o con tu correo y una contraseña.' : 'Créala con tu correo y una contraseña.')
    : 'Entra para tener tus favoritos en todos tus dispositivos.';
  go.textContent = step === 'code' ? 'Confirmar' : step === 'newpass' ? 'Guardar contraseña' : up ? 'Crear cuenta' : 'Entrar';
};
const openLogin = (step = 'main') => {
  ui.step = step; setMsg(''); drawLogin();
  if (!dlg.open) dlg.showModal();
  (step === 'newpass' ? newPassIn : emailIn).focus();
};
const toCode = (type, email) => {
  sentTo = email; Object.assign(ui, { step: 'code', codeType: type });
  codeIn.value = ''; setMsg(''); drawLogin(); codeIn.focus();
};
const welcome = () => { dlg.close(); toast('¡Dentro! Tus favoritos ya se guardan en tu cuenta.'); };

const loadProviders = async () => {
  try {
    const r = await fetch(CFG.url.replace(/\/$/, '') + '/auth/v1/settings', { headers: { apikey: CFG.anonKey } });
    const ext = (await r.json()).external || {};
    $('provs').innerHTML = Object.keys(PROVIDERS).filter(p => ext[p]).map(p => {
      const [name, color, mark] = PROVIDERS[p];
      return `<button type="button" class="prov" data-prov="${p}"><i style="background:${color}">${mark}</i>Continuar con ${name}</button>`;
    }).join('');
  } catch { $('provs').innerHTML = ''; }
};

$('loginCancel').addEventListener('click', () => dlg.close());
$('tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-mode]'); if (!b) return;
  ui.mode = b.dataset.mode; setMsg(''); drawLogin();
});
$('back').addEventListener('click', () => { ui.step = 'main'; setMsg(''); drawLogin(); });
$('pwShow').addEventListener('click', () => {
  const show = passIn.type === 'password'; passIn.type = show ? 'text' : 'password';
  $('pwShow').textContent = show ? 'Ocultar' : 'Ver';
});
$('provs').addEventListener('click', async e => {
  const b = e.target.closest('[data-prov]'); if (!b) return;
  if (!isWeb) { setMsg(`Para entrar con ${PROVIDERS[b.dataset.prov][0]} abre la web publicada; desde el archivo local usa tu correo.`, true); return; }
  const { error } = await sb.auth.signInWithOAuth({ provider: b.dataset.prov, options: { redirectTo: here() } });
  if (error) setMsg(errText(error, 'No se pudo abrir el inicio de sesión.'), true);
});
$('forgot').addEventListener('click', async () => {
  const email = emailIn.value.trim();
  if (!EMAIL_RE.test(email)) { setMsg('Escribe primero tu correo y vuelve a pulsar aquí.', true); emailIn.focus(); return; }
  setMsg('Enviando…');
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: here() });
  if (error) { setMsg(errText(error, 'No se pudo enviar el correo.'), true); return; }
  toCode('recovery', email);
});
form.addEventListener('submit', async e => {
  e.preventDefault();
  go.disabled = true;
  try {
    if (ui.step === 'code') {
      const token = codeIn.value.replace(/\D/g, '');
      if (token.length < 6) { setMsg('El código tiene 6 dígitos.', true); return; }
      setMsg('Comprobando…');
      const { error } = await sb.auth.verifyOtp({ email: sentTo, token, type: ui.codeType });
      if (error) { setMsg('Ese código no vale o ha caducado. Vuelve atrás y pide otro.', true); return; }
      if (ui.codeType === 'recovery') { ui.step = 'newpass'; setMsg(''); drawLogin(); newPassIn.focus(); }
      else welcome();
      return;
    }
    if (ui.step === 'newpass') {
      const { error } = await sb.auth.updateUser({ password: newPassIn.value });
      if (error) { setMsg(errText(error, 'No se pudo cambiar la contraseña.'), true); return; }
      newPassIn.value = ''; dlg.close(); toast('Contraseña cambiada. ¡Ya estás dentro!');
      return;
    }
    const email = emailIn.value.trim(), password = passIn.value;
    if (!EMAIL_RE.test(email)) { setMsg('Escribe un correo válido.', true); return; }
    if (password.length < 6) { setMsg('La contraseña necesita al menos 6 caracteres.', true); return; }
    setMsg(ui.mode === 'signup' ? 'Creando tu cuenta…' : 'Entrando…');
    if (ui.mode === 'signup') {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: here() } });
      if (error) { setMsg(errText(error, 'No se pudo crear la cuenta.'), true); return; }
      if (data.session) { passIn.value = ''; welcome(); return; }
      if (data.user && !(data.user.identities || []).length) { setMsg('Ya hay una cuenta con ese correo. Entra o recupera la contraseña.', true); return; }
      passIn.value = ''; toCode('signup', email);
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error && /not confirmed/i.test(error.message)) {
        await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: here() } });
        toCode('signup', email); setMsg('Aún no habías confirmado tu correo: te hemos enviado otro código.'); return;
      }
      if (error) { setMsg(errText(error, 'No se pudo entrar.'), true); return; }
      passIn.value = ''; welcome();
    }
  } finally { go.disabled = false; }
});

// ---------- Cuenta: nickname y foto ----------
const pDlg = $('perfilDlg'), nickIn = $('nick'), fileIn = $('foto');
const setPMsg = msgOf($('perfilMsg'));
let pFoto = null;        // Blob nuevo pendiente de subir, o '' si se quiere quitar la foto
let pFirst = false;
const suggestNick = () => {
  const m = user.user_metadata || {};
  const base = (m.full_name || m.name || (user.email || '').split('@')[0] || 'pato')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '_').replace(/[^A-Za-z0-9_.]/g, '');
  return (base.length >= 3 ? base : base + '_pato').slice(0, 20);
};
const previewUrl = () => pFoto instanceof Blob ? URL.createObjectURL(pFoto)
  : pFoto === '' ? null : perfil?.avatar_url || (pFirst ? user.user_metadata?.avatar_url || user.user_metadata?.picture : null);
const drawPerfil = () => {
  const url = previewUrl();
  $('pPrev').innerHTML = avatar({ nickname: nickIn.value || '?', avatar_url: url }, 96);
  $('pQuitar').hidden = !url;
};
const openPerfil = (first = false) => {
  pFirst = first; pFoto = null; fileIn.value = '';
  nickIn.value = perfil?.nickname || suggestNick();
  $('perfilTitle').textContent = first ? '¡Te damos la bienvenida al estanque!' : 'Tu cuenta';
  $('perfilIntro').textContent = first
    ? 'Elige cómo te verán tus amigos: un nickname y, si quieres, una foto.'
    : 'Cambia tu nickname o tu foto de perfil.';
  $('perfilCancel').textContent = first ? 'Más tarde' : 'Cancelar';
  $('pEmail').textContent = user.email || '';
  setPMsg(''); drawPerfil();
  if (!pDlg.open) pDlg.showModal();
  nickIn.focus();
};
// Reduce la foto a 256×256 recortada al centro antes de subirla.
const shrink = file => new Promise((ok, ko) => {
  const img = new Image();
  img.onload = () => {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
    const s = Math.min(img.width, img.height);
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, S, S);
    URL.revokeObjectURL(img.src);
    c.toBlob(b => b && b.type === 'image/webp' ? ok(b) : c.toBlob(j => j ? ok(j) : ko(), 'image/jpeg', .85), 'image/webp', .85);
  };
  img.onerror = () => ko();
  img.src = URL.createObjectURL(file);
});
$('pCambiar').addEventListener('click', () => fileIn.click());
fileIn.addEventListener('change', async () => {
  const f = fileIn.files[0]; if (!f) return;
  if (!f.type.startsWith('image/')) { setPMsg('Eso no es una imagen.', true); return; }
  try { pFoto = await shrink(f); setPMsg(''); drawPerfil(); }
  catch { setPMsg('No se pudo leer esa imagen. Prueba con otra (JPG o PNG).', true); }
});
$('pQuitar').addEventListener('click', () => { pFoto = ''; drawPerfil(); });
nickIn.addEventListener('input', drawPerfil);
$('perfilCancel').addEventListener('click', () => pDlg.close());
$('perfilForm').addEventListener('submit', async e => {
  e.preventDefault();
  const nickname = nickIn.value.trim();
  if (!NICK_RE.test(nickname)) { setPMsg('El nickname debe tener de 3 a 20 caracteres: letras, números, _ o .', true); return; }
  const btn = $('perfilGo'); btn.disabled = true;
  try {
    let avatar_url = previewUrl();
    if (pFoto instanceof Blob) {
      setPMsg('Subiendo la foto…');
      const ext = pFoto.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${user.id}/${Date.now()}.${ext}`;
      const up = await sb.storage.from('avatars').upload(path, pFoto, { contentType: pFoto.type, upsert: true });
      if (up.error) { setPMsg(errText(up.error, 'No se pudo subir la foto.'), true); return; }
      avatar_url = sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
    }
    setPMsg('Guardando…');
    const { data, error } = await sb.from('perfiles')
      .upsert({ id: user.id, nickname, avatar_url: avatar_url || null, updated_at: new Date().toISOString() })
      .select('id,nickname,avatar_url').single();
    if (error) {
      setPMsg(error.code === '23505' ? `"${nickname}" ya lo usa otra persona. Prueba con otro.`
        : error.code === '23514' ? 'Ese nickname tiene caracteres no permitidos.'
        : errText(error, 'No se pudo guardar.'), true);
      return;
    }
    perfil = data;
    cleanOldAvatars(avatar_url);
    pDlg.close(); renderAcct(); emit();
    toast(pFirst ? `¡Hola, ${nickname}!` : 'Cuenta actualizada.');
  } finally { btn.disabled = false; }
});
// Borra fotos antiguas de tu carpeta (no es grave si falla).
const cleanOldAvatars = async keepUrl => {
  try {
    const { data } = await sb.storage.from('avatars').list(user.id);
    const old = (data || []).map(f => `${user.id}/${f.name}`).filter(p => !keepUrl || !keepUrl.endsWith(p));
    if (old.length) await sb.storage.from('avatars').remove(old);
  } catch {}
};

// ---------- Cambiar contraseña ----------
const passDlg = $('passDlg'), np1 = $('np1'), np2 = $('np2');
const setPassMsg = msgOf($('passMsg'));
const openPass = () => {
  const hasPw = (user.app_metadata?.providers || []).includes('email');
  $('passIntro').textContent = hasPw
    ? 'Escribe tu nueva contraseña dos veces.'
    : 'Entraste con Google. Si creas una contraseña, también podrás entrar con tu correo.';
  np1.value = np2.value = ''; setPassMsg('');
  passDlg.showModal(); np1.focus();
};
$('passCancel').addEventListener('click', () => passDlg.close());
$('passForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (np1.value.length < 6) { setPassMsg('La contraseña necesita al menos 6 caracteres.', true); return; }
  if (np1.value !== np2.value) { setPassMsg('Las dos contraseñas no coinciden.', true); return; }
  const btn = $('passGo'); btn.disabled = true; setPassMsg('Guardando…');
  const { error } = await sb.auth.updateUser({ password: np1.value });
  btn.disabled = false;
  if (error) { setPassMsg(errText(error, 'No se pudo cambiar la contraseña.'), true); return; }
  passDlg.close(); toast('Contraseña cambiada.');
});

// ---------- Amigos ----------
const aDlg = $('amigosDlg'), findIn = $('buscar');
const loadRel = async () => {
  const { data, error } = await sb.from('amistades').select('solicitante,destinatario,estado');
  if (error) { console.warn(error); return; }
  const otherIds = [...new Set(data.map(r => r.solicitante === user.id ? r.destinatario : r.solicitante))];
  const perfs = otherIds.length ? (await sb.from('perfiles').select('id,nickname,avatar_url').in('id', otherIds)).data || [] : [];
  const byId = Object.fromEntries(perfs.map(p => [p.id, p]));
  const pick = rows => rows.map(r => byId[r.solicitante === user.id ? r.destinatario : r.solicitante]).filter(Boolean)
    .sort((a, b) => a.nickname.localeCompare(b.nickname));
  rel = {
    amigos: pick(data.filter(r => r.estado === 'aceptada')),
    recibidas: pick(data.filter(r => r.estado === 'pendiente' && r.destinatario === user.id)),
    enviadas: pick(data.filter(r => r.estado === 'pendiente' && r.solicitante === user.id)),
  };
};
const relOf = id => rel.amigos.some(p => p.id === id) ? 'amigo'
  : rel.recibidas.some(p => p.id === id) ? 'recibida' : rel.enviadas.some(p => p.id === id) ? 'enviada' : 'nada';
const actions = p => ({
  amigo:    `<button class="mini" data-ver="${esc(p.id)}">Ver juegos</button><button class="mini ghost" data-quitar="${esc(p.id)}">Eliminar</button>`,
  recibida: `<button class="mini" data-aceptar="${esc(p.id)}">Aceptar</button><button class="mini ghost" data-quitar="${esc(p.id)}">Rechazar</button>`,
  enviada:  `<span class="state">Pendiente</span><button class="mini ghost" data-quitar="${esc(p.id)}">Cancelar</button>`,
  nada:     `<button class="mini" data-pedir="${esc(p.id)}">Añadir</button>`,
})[relOf(p.id)];
const person = p => `<li class="person" data-id="${esc(p.id)}">${avatar(p, 40)}<b>${esc(p.nickname)}</b><span class="acts">${actions(p)}</span><div class="fav" hidden></div></li>`;
const list = (title, people, empty) => `<h3 class="sec">${title}${people.length ? ` <small>${people.length}</small>` : ''}</h3>` +
  (people.length ? `<ul class="people">${people.map(person).join('')}</ul>` : empty ? `<p class="none">${empty}</p>` : '');
let results = null;
const drawAmigos = () => {
  $('resultados').innerHTML = results === null ? ''
    : results.length ? `<ul class="people">${results.map(person).join('')}</ul>`
    : '<p class="none">No hemos encontrado a nadie. Prueba con su correo completo o el principio de su nickname.</p>';
  $('listas').innerHTML =
    (rel.recibidas.length ? list('Solicitudes recibidas', rel.recibidas) : '') +
    list('Tus amigos', rel.amigos, 'Aún no tienes amigos aquí. Busca a alguien por su correo o nickname.') +
    (rel.enviadas.length ? list('Solicitudes enviadas', rel.enviadas) : '');
};
const openAmigos = async () => {
  if (!perfil) { toast('Primero elige tu nickname: así te encontrarán tus amigos.'); openPerfil(true); return; }
  results = null; findIn.value = '';
  $('listas').innerHTML = '<p class="none">Cargando…</p>';
  aDlg.showModal(); findIn.focus();
  await loadRel(); drawAmigos(); renderAcct();
};
let findTimer;
findIn.addEventListener('input', () => {
  clearTimeout(findTimer);
  const q = findIn.value.trim();
  if (q.length < 2) { results = null; drawAmigos(); return; }
  findTimer = setTimeout(async () => {
    const { data, error } = await sb.rpc('buscar_usuarios', { q });
    if (findIn.value.trim() !== q) return; // ya escribió otra cosa
    results = error ? [] : data;
    if (error) console.warn(error);
    drawAmigos();
  }, 300);
});
$('buscarForm').addEventListener('submit', e => e.preventDefault());
$('amigosCerrar').addEventListener('click', () => aDlg.close());
aDlg.addEventListener('click', async e => {
  const b = e.target.closest('button[data-pedir],button[data-aceptar],button[data-quitar],button[data-ver]'); if (!b) return;
  if (b.dataset.ver) return showFavs(b.closest('.person'), b.dataset.ver);
  if (b.dataset.quitar && b.textContent === 'Eliminar') { b.textContent = '¿Seguro?'; return; }
  b.disabled = true;
  let error;
  if (b.dataset.pedir) ({ error } = await sb.from('amistades').insert({ solicitante: user.id, destinatario: b.dataset.pedir }));
  if (b.dataset.aceptar) ({ error } = await sb.from('amistades').update({ estado: 'aceptada' }).eq('solicitante', b.dataset.aceptar).eq('destinatario', user.id));
  if (b.dataset.quitar) {
    const o = b.dataset.quitar;
    if (!/^[0-9a-f-]{36}$/i.test(o)) return;
    ({ error } = await sb.from('amistades').delete().or(`and(solicitante.eq.${user.id},destinatario.eq.${o}),and(solicitante.eq.${o},destinatario.eq.${user.id})`));
  }
  if (error) toast(error.code === '23505' ? 'Ya había una solicitud entre vosotros.' : errText(error, 'No se pudo completar.'));
  else if (b.dataset.pedir) toast('Solicitud enviada.');
  else if (b.dataset.aceptar) toast('¡Ahora sois amigos!');
  await loadRel(); drawAmigos(); renderAcct(); emit();
});
const showFavs = async (li, id) => {
  const box = li.querySelector('.fav');
  if (!box.hidden) { box.hidden = true; return; }
  box.hidden = false; box.innerHTML = '<p class="none">Cargando…</p>';
  const { data } = await sb.from('favoritos').select('juegos').eq('user_id', id).maybeSingle();
  const games = (data?.juegos || []).map(g => DQ.GAMES.find(x => x.id === g)).filter(Boolean);
  const mine = DQ.getFavs();
  box.innerHTML = games.length
    ? `<ul class="fgames">${games.map(g => `<li><a href="${esc(g.url)}" target="_blank" rel="noopener">${DQ.thumb(g)}<span>${esc(g.name)}</span></a>${mine.includes(g.id) ? '' : `<button class="mini ghost" data-copiar="${esc(g.id)}" title="Añadir a mis juegos">+ Mío</button>`}</li>`).join('')}</ul>`
    : '<p class="none">Todavía no tiene juegos guardados.</p>';
};
aDlg.addEventListener('click', e => {
  const b = e.target.closest('[data-copiar]'); if (!b) return;
  const list = [...DQ.getFavs(), b.dataset.copiar];
  DQ.setFavs(list); pushFavs(list);
  b.remove(); toast('Añadido a tus juegos.');
});
// Al volver a la pestaña, mira si hay solicitudes nuevas.
window.addEventListener('focus', () => { if (user && perfil) loadRel().then(renderAcct); });

// Lo que js/resultados.js necesita de la sesión.
DQ.cuenta = {
  sb: () => sb, user: () => user, perfil: () => perfil, amigos: () => rel.amigos,
  avatar, toast, errText, openPerfil, openAmigos,
};

// ---------- Arranque ----------
const init = () => {
  if (!CFG.url || !CFG.anonKey) return;
  const s = document.createElement('script');
  s.src = SB_LIB;
  s.onload = async () => {
    sb = window.supabase.createClient(CFG.url, CFG.anonKey);
    renderAcct();
    loadProviders();
    // Se difiere con setTimeout: llamar a Supabase dentro de este aviso puede bloquearlo.
    sb.auth.onAuthStateChange((ev, session) => setTimeout(() => {
      setUser(session?.user);
      if (ev === 'PASSWORD_RECOVERY') openLogin('newpass');
    }, 0));
    const { data } = await sb.auth.getSession();
    await setUser(data.session?.user);
  };
  s.onerror = () => toast('No se pudo cargar el inicio de sesión. Revisa tu conexión.');
  document.head.appendChild(s);
};
init();
}
