// Resultados: pegar el texto de "Compartir" de cada juego, guardarlo (también para los amigos
// con los que jugaste) y clasificación con amigos. Usa window.DQ (app.js) y DQ.cuenta (cuentas.js).
{
const DQ = window.DQ, esc = DQ.esc, $ = id => document.getElementById(id);
const C = () => DQ.cuenta;
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const byId = id => DQ.GAMES.find(g => g.id === id);

// ---------- Cómo puntúa cada juego ----------
// u: intentos | puntos | fallos | tiempo | estrellas · mejor: menos | mas · max: intentos máximos
const S = (u, mejor, max) => ({ u, mejor, max });
const SCORING = {
  krillion: S('puntos','mas'), unkrillion: S('puntos','mas'), noillirk: S('puntos','mas'), 'noillirk-com': S('puntos','mas'),
  wordle: S('intentos','menos',6), lapalabradeldia: S('intentos','menos',6), dordle: S('intentos','menos',7),
  quordle: S('intentos','menos',9), octordle: S('intentos','menos',13), sedecordle: S('intentos','menos',21),
  duotrigordle: S('intentos','menos',37), xordle: S('intentos','menos',9),
  connections: S('fallos','menos',4), 'spelling-bee': S('puntos','mas'), waffle: S('estrellas','mas',5),
  worldle: S('intentos','menos',6), flagle: S('intentos','menos',6), tradle: S('intentos','menos',6),
  framed: S('intentos','menos',6), episode: S('intentos','menos',6), bandle: S('intentos','menos',6),
  songless: S('intentos','menos',6), heardle: S('intentos','menos',6), nerdle: S('intentos','menos',6),
  mathler: S('intentos','menos',6), primel: S('intentos','menos',6), costcodle: S('intentos','menos',6),
  hexcodle: S('intentos','menos',5), colorfle: S('intentos','menos',6), angle: S('intentos','menos',4),
  'mini-crossword': S('tiempo','menos'), 'sudoku-nyt': S('tiempo','menos'), pips: S('tiempo','menos'),
  tiles: S('puntos','mas'), 'minute-cryptic': S('intentos','menos'), criptico: S('intentos','menos'),
  'mini-criptico': S('intentos','menos'), squaredle: S('puntos','mas'), wordiply: S('puntos','mas'),
  timeguessr: S('puntos','mas'), chronophoto: S('puntos','mas'), 'geoguessr-daily': S('puntos','mas'),
  foodguessr: S('puntos','mas'), wheretaken: S('puntos','mas'), boxofficegame: S('puntos','mas'),
  'jigsaw-daily': S('tiempo','menos'),
};
const rule = id => SCORING[id] || S('intentos', 'menos');
const UNIT = { intentos: 'intentos', puntos: 'puntos', fallos: 'fallos', tiempo: 'tiempo (m:ss)', estrellas: 'estrellas' };

const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const fmt = (id, r) => {
  const k = rule(id);
  if (r.fallado) return k.max ? `X/${k.max}` : 'No lo logró';
  if (r.puntos == null) return '—';
  const n = Number(r.puntos);
  if (k.u === 'tiempo') return fmtTime(n);
  if (k.u === 'intentos') return k.max ? `${n}/${k.max}` : `${n} ${n === 1 ? 'intento' : 'intentos'}`;
  if (k.u === 'fallos') return n ? `${n} ${n === 1 ? 'fallo' : 'fallos'}` : 'Sin fallos';
  if (k.u === 'estrellas') return `${n} ★`;
  return `${n.toLocaleString('es-ES')} pts`;
};
// ¿a es mejor que b? (negativo = a mejor). Lo fallado siempre queda detrás.
const cmp = (id, a, b) => {
  if (a.fallado !== b.fallado) return a.fallado ? 1 : -1;
  if (a.fallado) return 0;
  const d = Number(a.puntos) - Number(b.puntos);
  return rule(id).mejor === 'menos' ? d : -d;
};

// ---------- Leer el texto pegado ----------
const detectGame = text => {
  const t = norm(text);
  let best = null, bestLen = 0;
  for (const g of DQ.GAMES) {
    // Dirección sin https ni www (con su ruta: varios juegos del NYT comparten dominio).
    const u = new URL(g.url), host = (u.hostname.replace(/^www\./, '') + u.pathname).replace(/\/index\.html$|\/$/g, '');
    const name = norm(g.name).replace(/\s*\(.*\)$/, '');
    const len = t.includes(host) ? 100 + host.length
      : new RegExp(`(^|[^a-z])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(t) ? name.length : 0;
    if (len > bestLen) { best = g.id; bestLen = len; }
  }
  return best;
};
const SQUARES = /[\u{1F7E5}-\u{1F7EB}⬛⬜]/gu; // 🟥🟦🟧🟨🟩🟪🟫 ⬛ ⬜
const extract = (id, text) => {
  const k = rule(id);
  if (k.u === 'tiempo') {
    const m = text.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (!m) return null;
    return { puntos: m[3] ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) : (+m[1]) * 60 + (+m[2]), fallado: false };
  }
  if (k.u === 'estrellas') {
    const n = (text.match(/⭐|★|🌟/g) || []).length;
    return n ? { puntos: n, fallado: false } : null;
  }
  if (k.u === 'fallos') {
    // Filas de 4 cuadrados de colores: las de un solo color son aciertos, el resto son fallos.
    const rows = text.split('\n').map(l => l.match(SQUARES) || []).filter(r => r.length === 4);
    if (!rows.length) return null;
    const ok = rows.filter(r => r.every(c => c === r[0])).length;
    return { puntos: rows.length - ok, fallado: ok < 4 };
  }
  if (k.u === 'intentos') {
    const m = text.match(/(\d+|X)\s*\/\s*(\d+)/i);
    if (m) return /x/i.test(m[1]) ? { puntos: null, fallado: true } : { puntos: +m[1], fallado: false };
    const g = text.match(/(?:guess(?:es)?|intentos?|tries|attempts?|🔥|=)\D{0,12}?(\d+)/i);
    if (g) return { puntos: +g[1], fallado: false };
    const g2 = text.match(/(\d+)\s*(?:guess(?:es)?|intentos?|tries|attempts?)/i); // "52 guesses"
    if (g2) return { puntos: +g2[1], fallado: false };
    const rows = text.split('\n').map(l => l.match(SQUARES) || []).filter(r => r.length >= 2);
    // Una fila de cuadrados, uno por intento (tipo Framed): acierto en el primer 🟩.
    if (rows.length === 1) {
      const i = rows[0].indexOf('\u{1F7E9}');
      return i >= 0 ? { puntos: i + 1, fallado: false } : { puntos: null, fallado: true };
    }
    // Rejilla tipo Wordle: una fila por intento.
    if (rows.length > 1) return { puntos: rows.length, fallado: false };
    return null;
  }
  // puntos: la cifra más grande, quitando el número del reto (#123), fechas y enlaces
  const clean = text.replace(/https?:\/\/\S+/g, ' ').replace(/#\s?\d+/g, ' ')
    .replace(/\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}/g, ' ').replace(/\b(19|20)\d{2}\b/g, ' ');
  const nums = (clean.match(/\d{1,3}(?:[.,  ]\d{3})+|\d+/g) || []).map(s => +s.replace(/[.,  ]/g, ''));
  return nums.length ? { puntos: Math.max(...nums), fallado: false } : null;
};
const parse = text => {
  const juego = detectGame(text);
  return juego ? { juego, ...(extract(juego, text) || {}) } : null;
};
DQ._parse = parse; // para pruebas

// ---------- Estado ----------
let hoy = {};            // juego -> tu resultado de hoy (propio o de una partida en grupo)
let rkGame = DQ.load('dq-rk-game', ''), rkPeriod = 'hoy';
const ready = () => C()?.user() && C()?.perfil();

DQ.resultLabel = id => hoy[id] ? fmt(id, hoy[id]) : '';

const loadHoy = async () => {
  hoy = {};
  if (!ready()) return;
  const me = C().user().id;
  const { data, error } = await C().sb().from('resultados').select('user_id,juego,puntos,fallado,con')
    .eq('fecha', DQ.today()).or(`user_id.eq.${me},con.cs.{${me}}`);
  if (error) { console.warn(error); return; }
  for (const r of data) if (!hoy[r.juego] || r.user_id === me) hoy[r.juego] = r;
};

// ---------- Clasificación ----------
const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const desde = () => {
  const d = new Date();
  if (rkPeriod === 'semana') d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // desde el lunes
  if (rkPeriod === 'mes') d.setDate(1);
  return isoDay(d);
};
const people = () => {
  const map = {};
  const me = C().user(), p = C().perfil();
  map[me.id] = { id: me.id, nickname: p.nickname, avatar_url: p.avatar_url, yo: true };
  for (const a of C().amigos()) map[a.id] = a;
  return map;
};
const loadRanking = async () => {
  const body = $('rkBody');
  if (!rkGame) { body.innerHTML = '<p class="none">Elige un juego para ver la clasificación.</p>'; return; }
  body.innerHTML = '<p class="none">Cargando…</p>';
  const P = people(), ids = Object.keys(P);
  const { data, error } = await C().sb().from('resultados').select('user_id,fecha,puntos,fallado,con')
    .eq('juego', rkGame).gte('fecha', desde()).lte('fecha', DQ.today());
  if (error) { body.innerHTML = `<p class="none">${esc(C().errText(error, 'No se pudo cargar la clasificación.'))}</p>`; return; }
  // Resultado de cada persona cada día: el suyo propio o, si no, el de una partida en la que la apuntaron.
  const per = {}; // fecha -> id -> {r, grupo}
  for (const r of data) {
    const who = [r.user_id, ...(r.con || [])].filter(id => P[id]);
    for (const id of who) {
      const day = per[r.fecha] ||= {};
      const own = id === r.user_id;
      if (!day[id] || own) day[id] = { r, grupo: [r.user_id, ...(r.con || [])].filter(x => x !== id) };
    }
  }
  if (rkPeriod === 'hoy') {
    const day = per[DQ.today()] || {};
    const rows = Object.entries(day).sort(([, a], [, b]) => cmp(rkGame, a.r, b.r));
    body.innerHTML = rows.length ? `<ol class="rank">${rows.map(([id, v], i) => {
      const pos = i && cmp(rkGame, rows[i - 1][1].r, v.r) === 0 ? '' : i + 1;
      const con = v.grupo.map(x => P[x]?.nickname).filter(Boolean);
      return `<li class="${P[id].yo ? 'yo' : ''}"><span class="pos">${pos}</span>${C().avatar(P[id], 34)}
        <span class="nm"><b>${esc(P[id].nickname)}</b>${con.length ? `<small>con ${con.map(esc).join(', ')}</small>` : ''}</span>
        <span class="sc">${esc(fmt(rkGame, v.r))}</span></li>`;
    }).join('')}</ol>` : `<p class="none">Hoy nadie ha guardado su resultado de ${esc(byId(rkGame)?.name || rkGame)}. ¡Sé la primera persona!</p>`;
    return;
  }
  // Semana o mes: victorias (días en los que fue la mejor puntuación), días jugados y media.
  const stats = {};
  for (const [, day] of Object.entries(per)) {
    const entries = Object.entries(day);
    const best = entries.reduce((b, [, v]) => !b || cmp(rkGame, v.r, b) < 0 ? v.r : b, null);
    for (const [id, v] of entries) {
      const s = stats[id] ||= { dias: 0, wins: 0, suma: 0, n: 0, fallos: 0 };
      s.dias++;
      if (entries.length > 1 && cmp(rkGame, v.r, best) === 0) s.wins++;
      if (v.r.fallado) s.fallos++; else if (v.r.puntos != null) { s.suma += Number(v.r.puntos); s.n++; }
    }
  }
  const avg = s => s.n ? s.suma / s.n : null;
  const menos = rule(rkGame).mejor === 'menos';
  const rows = Object.entries(stats).sort(([, a], [, b]) => b.wins - a.wins
    || ((avg(a) ?? (menos ? Infinity : -Infinity)) - (avg(b) ?? (menos ? Infinity : -Infinity))) * (menos ? 1 : -1)
    || b.dias - a.dias);
  const fmtAvg = s => {
    const a = avg(s); if (a == null) return '—';
    if (rule(rkGame).u === 'tiempo') return fmtTime(a);
    return a.toLocaleString('es-ES', { maximumFractionDigits: 1 });
  };
  body.innerHTML = rows.length ? `<table class="rktable"><thead><tr><th></th><th>Persona</th><th>Victorias</th><th>Días</th><th>Media</th></tr></thead><tbody>${
    rows.map(([id, s], i) => `<tr class="${P[id].yo ? 'yo' : ''}"><td class="pos">${i + 1}</td><td><span class="who2">${C().avatar(P[id], 30)}<b>${esc(P[id].nickname)}</b></span></td>
      <td class="num">${s.wins}</td><td class="num">${s.dias}</td><td class="num">${fmtAvg(s)}${s.fallos ? ` <small>(${s.fallos} X)</small>` : ''}</td></tr>`).join('')
  }</tbody></table><p class="small2">Victoria = el mejor resultado del día entre tus amigos. Media de ${esc(UNIT[rule(rkGame).u])}${menos ? ' (menos es mejor)' : ' (más es mejor)'}.</p>`
    : `<p class="none">Nadie ha guardado resultados de ${esc(byId(rkGame)?.name || rkGame)} en este periodo.</p>`;
};
const drawRankCtrl = () => {
  const ids = [...new Set([...Object.keys(hoy), ...DQ.getFavs(), rkGame].filter(Boolean))];
  if (!rkGame && ids.length) rkGame = ids[0];
  const others = DQ.GAMES.filter(g => !ids.includes(g.id)).sort((a, b) => a.name.localeCompare(b.name));
  $('rkGame').innerHTML = (ids.length ? `<optgroup label="Tus juegos">${ids.map(id => `<option value="${esc(id)}">${esc(byId(id)?.name || id)}</option>`).join('')}</optgroup>` : '') +
    `<optgroup label="Todos">${others.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}</optgroup>`;
  $('rkGame').value = rkGame;
  for (const b of $('rkPeriod').children) b.setAttribute('aria-selected', b.dataset.p === rkPeriod);
};
const refresh = async () => {
  const sec = $('ranking'), user = C()?.user();
  sec.hidden = !user;
  if (!user) { hoy = {}; DQ.render(); return; }
  if (!C().perfil()) {
    $('rkBody').innerHTML = '<p class="none">Elige tu nickname para guardar resultados y competir con tus amigos.</p>';
    return;
  }
  await loadHoy(); DQ.render(); drawRankCtrl(); loadRanking();
};
document.addEventListener('dq:sesion', refresh);
$('rkGame').addEventListener('change', e => { rkGame = e.target.value; DQ.save('dq-rk-game', rkGame); loadRanking(); });
$('rkPeriod').addEventListener('click', e => {
  const b = e.target.closest('[data-p]'); if (!b) return;
  rkPeriod = b.dataset.p; drawRankCtrl(); loadRanking();
});

// ---------- Guardar un resultado ----------
const dlg = $('resDlg'), txt = $('resText'), gSel = $('resGame'), sIn = $('resScore'), fail = $('resFail'), dIn = $('resDate');
const setMsg = (t, err) => { $('resMsg').textContent = t; $('resMsg').classList.toggle('err', !!err); };
let con = [];
gSel.innerHTML = '<option value="">Elige el juego…</option>' +
  [...DQ.GAMES].sort((a, b) => a.name.localeCompare(b.name)).map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('');
const drawUnit = () => {
  const k = rule(gSel.value);
  $('resUnit').textContent = gSel.value ? `(${UNIT[k.u]}${k.max ? ` de ${k.max}` : ''}${k.mejor === 'menos' ? ', menos es mejor' : ', más es mejor'})` : '';
  sIn.inputMode = k.u === 'tiempo' ? 'text' : 'numeric';
  sIn.placeholder = k.u === 'tiempo' ? '1:23' : k.max ? `1 – ${k.max}` : '0';
  $('failRow').hidden = !(k.u === 'intentos' || k.u === 'fallos');
  sIn.disabled = fail.checked && !$('failRow').hidden;
  $('resDel').hidden = !(gSel.value && dIn.value === DQ.today() && hoy[gSel.value]?.user_id === C().user().id);
};
const drawCon = () => {
  const amigos = C().amigos();
  $('resCon').innerHTML = amigos.length
    ? amigos.map(a => `<button type="button" class="pick" aria-pressed="${con.includes(a.id)}" data-id="${esc(a.id)}">${C().avatar(a, 26)}${esc(a.nickname)}</button>`).join('')
    : '<p class="none">Cuando tengas amigos podrás apuntarlos aquí si jugáis la partida juntos.</p>';
};
const fill = text => {
  const p = parse(text);
  if (!p) { setMsg(text.trim() ? 'No reconocemos el juego: elígelo en la lista.' : ''); return; }
  gSel.value = p.juego;
  fail.checked = !!p.fallado;
  const k = rule(p.juego);
  sIn.value = p.puntos == null ? '' : k.u === 'tiempo' ? fmtTime(p.puntos) : p.puntos;
  setMsg(p.puntos == null && !p.fallado ? `Es ${byId(p.juego).name}, pero no encontramos la puntuación: escríbela tú.` : `Detectado: ${byId(p.juego).name} · ${fmt(p.juego, p)}. Revísalo y guarda.`);
  drawUnit();
};
const openRes = async (text = '', game = '') => {
  if (!ready()) { if (C()?.user()) C().openPerfil(true); return; }
  txt.value = text; gSel.value = game; sIn.value = ''; fail.checked = false; con = [];
  dIn.value = DQ.today(); dIn.max = DQ.today();
  setMsg(''); drawCon();
  if (text) fill(text);
  drawUnit();
  if (!dlg.open) dlg.showModal();
  (text ? $('resGo') : txt).focus();
};
txt.addEventListener('input', () => fill(txt.value));
gSel.addEventListener('change', drawUnit);
fail.addEventListener('change', drawUnit);
dIn.addEventListener('change', drawUnit);
$('resCon').addEventListener('click', e => {
  const b = e.target.closest('[data-id]'); if (!b) return;
  const id = b.dataset.id;
  con = con.includes(id) ? con.filter(x => x !== id) : [...con, id];
  b.setAttribute('aria-pressed', con.includes(id));
});
$('resCancel').addEventListener('click', () => dlg.close());
$('resForm').addEventListener('submit', async e => {
  e.preventDefault();
  const juego = gSel.value, k = rule(juego);
  if (!juego) { setMsg('Elige el juego.', true); gSel.focus(); return; }
  const fallado = !$('failRow').hidden && fail.checked;
  let puntos = null;
  if (!fallado) {
    const v = sIn.value.trim();
    if (k.u === 'tiempo') {
      const m = v.match(/^(\d{1,3}):([0-5]\d)$/);
      if (!m) { setMsg('Escribe el tiempo como minutos:segundos, por ejemplo 1:23.', true); sIn.focus(); return; }
      puntos = (+m[1]) * 60 + (+m[2]);
    } else {
      puntos = Number(v.replace(/[.\s]/g, '').replace(',', '.'));
      if (!v || !Number.isFinite(puntos) || puntos < 0) { setMsg('Escribe tu puntuación.', true); sIn.focus(); return; }
      if (k.max && k.u === 'intentos' && puntos > k.max) { setMsg(`En ${byId(juego).name} el máximo es ${k.max} intentos.`, true); return; }
    }
  }
  const btn = $('resGo'); btn.disabled = true; setMsg('Guardando…');
  const { error } = await C().sb().from('resultados').upsert({
    user_id: C().user().id, juego, fecha: dIn.value || DQ.today(), puntos, fallado,
    texto: txt.value.trim().slice(0, 2000) || null, con, updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,juego,fecha' });
  btn.disabled = false;
  if (error) { setMsg(C().errText(error, 'No se pudo guardar.'), true); return; }
  dlg.close();
  C().toast(`Guardado: ${byId(juego).name} · ${fmt(juego, { puntos, fallado })}${con.length ? ' (también para quienes jugaron contigo)' : ''}`);
  rkGame = juego; DQ.save('dq-rk-game', rkGame); hideBar();
  refresh();
});
$('resDel').addEventListener('click', async () => {
  const juego = gSel.value;
  const { error } = await C().sb().from('resultados').delete().eq('user_id', C().user().id).eq('juego', juego).eq('fecha', DQ.today());
  if (error) { setMsg(C().errText(error, 'No se pudo borrar.'), true); return; }
  dlg.close(); C().toast('Resultado borrado.'); refresh();
});
// "Pegar resultado": intenta leer el portapapeles (el navegador puede pedir permiso) y abre el cuadro.
// El cuadro se abre al momento; si llega el texto del portapapeles y reconocemos un resultado, se rellena solo.
const pasteFlow = async game => {
  let reading = null;
  try { reading = navigator.clipboard.readText(); } catch {} // se llama dentro del clic, como exige el navegador
  await openRes('', game || '');
  if (!reading) return;
  try {
    const text = await reading;
    if (text && parse(text) && dlg.open && !txt.value.trim()) { txt.value = text; fill(text); $('resGo').focus(); }
  } catch {}
};
$('pasteBtn').addEventListener('click', () => pasteFlow());

// ---------- Al volver de jugar ----------
const bar = $('resBar');
const hideBar = () => { bar.hidden = true; };
DQ.onPlay = id => { try { sessionStorage.setItem('dq-jugando', JSON.stringify({ id, t: Date.now() })); } catch {} };
let lastSeen = '';
const onReturn = async () => {
  if (document.visibilityState !== 'visible' || !ready() || dlg.open) return;
  let playing = null;
  try { playing = JSON.parse(sessionStorage.getItem('dq-jugando')); } catch {}
  // Si el navegador ya nos dejó leer el portapapeles, miramos si has copiado un resultado.
  let found = null;
  try {
    const perm = await navigator.permissions.query({ name: 'clipboard-read' });
    if (perm.state === 'granted') {
      const text = await navigator.clipboard.readText();
      if (text && text !== lastSeen && text !== DQ.load('dq-ultimo-pegado', '')) {
        const p = parse(text);
        if (p && !hoy[p.juego]) found = { text, p };
      }
      lastSeen = text;
    }
  } catch {}
  if (found) {
    $('resBarText').textContent = `Has copiado tu resultado de ${byId(found.p.juego).name}${found.p.puntos != null || found.p.fallado ? ` (${fmt(found.p.juego, found.p)})` : ''}. ¿Lo guardamos?`;
    $('resBarGo').onclick = () => { DQ.save('dq-ultimo-pegado', found.text); hideBar(); openRes(found.text); };
    bar.hidden = false; return;
  }
  if (playing && Date.now() - playing.t < 3 * 3600e3 && !hoy[playing.id] && byId(playing.id)) {
    $('resBarText').textContent = `¿Has terminado ${byId(playing.id).name}? Pulsa "Compartir" en el juego y guarda aquí tu resultado.`;
    $('resBarGo').onclick = () => { hideBar(); pasteFlow(playing.id); };
    bar.hidden = false;
  }
};
document.addEventListener('visibilitychange', onReturn);
window.addEventListener('focus', onReturn);
$('resBarClose').addEventListener('click', () => {
  hideBar();
  try { sessionStorage.removeItem('dq-jugando'); } catch {}
});
}
