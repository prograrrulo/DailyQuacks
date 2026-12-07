// Catálogo de juegos: buscador, etiquetas, favoritos y "jugado hoy".
// Expone window.DQ para que js/cuentas.js pueda leer y cambiar los favoritos.
{
const GAMES = window.DQ_GAMES || [];
const TAG_ORDER = ['Palabras','Geografía','Cultura','Números','Lógica','Historia','Cine y TV','Música','Arte','Deportes','Videojuegos','Naturaleza'];
const DEFAULT_FAVS = []; // nadie empieza con juegos marcados: cada cual elige los suyos

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const d = new Date(), day = `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
const playedNow = () => { const v = load('dq-played', {}); return v.day === day ? v.ids : []; };
let favs = load('dq-favs', DEFAULT_FAVS);
let tag = load('dq-tag', 'Todos');
let query = '';

document.getElementById('today').textContent = d.toLocaleDateString('es-ES', {weekday:'long', day:'numeric', month:'long'});

const tags = TAG_ORDER.filter(t => GAMES.some(g => g.tags.includes(t)));
const chipData = [['Todos', GAMES.length], ...tags.map(t => [t, GAMES.filter(g => g.tags.includes(t)).length]),
  ['En español', GAMES.filter(g => g.lang === 'ES').length]];
if (!chipData.some(([t]) => t === tag)) tag = 'Todos';
const chips = document.getElementById('chips');
const drawChips = () => chips.innerHTML = chipData.map(([t, n]) =>
  `<button class="chip" aria-pressed="${t === tag}" data-tag="${esc(t)}">${esc(t)} <small>${n}</small></button>`).join('');

const thumb = g => g.img
  ? `<div class="thumb ${g.fit === 'icono' || g.fit === 'ancha' ? g.fit : ''}" style="${g.bg ? `background:${esc(g.bg)}` : ''}"><img src="${esc(g.img)}" alt="" loading="lazy"></div>`
  : `<div class="thumb letra" style="background:${['#2a9d8f','#e76f51','#457b9d','#9b5de5'][g.name.length % 4]}">${esc(g.name[0])}</div>`;
const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
const card = (g, played) => {
  const fav = favs.includes(g.id);
  const res = DQ.resultLabel ? DQ.resultLabel(g.id) : ''; // tu resultado de hoy, si lo guardaste
  return `<article class="card${played.includes(g.id) || res ? ' played' : ''}${res ? ' scored' : ''}">
    <a class="hit" href="${esc(g.url)}" target="_blank" rel="noopener" data-id="${esc(g.id)}" aria-label="Jugar a ${esc(g.name)}"></a>
    <button class="star" data-fav="${esc(g.id)}" aria-pressed="${fav}" aria-label="${fav ? 'Quitar de' : 'Añadir a'} mis juegos: ${esc(g.name)}">${star}</button>
    ${thumb(g)}
    <div class="body">
      <div class="name"><h3>${esc(g.name)}</h3><span class="done">${res ? esc(res) : 'Jugado hoy'}</span></div>
      <p class="desc">${esc(g.desc)}</p>
      <div class="tags">${g.lang === 'ES' ? '<span class="tag lang">Español</span>' : ''}${g.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
    </div>
  </article>`;
};

const matches = g => {
  if (tag === 'En español' ? g.lang !== 'ES' : tag !== 'Todos' && !g.tags.includes(tag)) return false;
  if (!query) return true;
  const hay = norm([g.name, g.desc, ...g.tags, g.lang === 'ES' ? 'español' : 'ingles'].join(' '));
  return norm(query).split(/\s+/).every(w => hay.includes(w));
};

const render = () => {
  const played = playedNow();
  const list = GAMES.filter(matches);
  const mine = list.filter(g => favs.includes(g.id));
  const rest = list.filter(g => !favs.includes(g.id));
  const filtering = query || tag !== 'Todos';
  document.getElementById('gridMine').innerHTML = mine.length ? mine.map(g => card(g, played)).join('')
    : `<div class="empty">${filtering ? 'Ninguno de tus juegos coincide con el filtro.' : 'Aún no tienes juegos guardados. Pulsa la estrella en cualquiera de abajo.'}</div>`;
  document.getElementById('gridAll').innerHTML = rest.length ? rest.map(g => card(g, played)).join('')
    : `<div class="empty">No hay juegos que coincidan. Prueba con otra palabra o etiqueta.</div>`;
  document.getElementById('allHint').textContent = filtering
    ? `${list.length} ${list.length === 1 ? 'juego coincide' : 'juegos coinciden'} con tu búsqueda.`
    : `${rest.length} juegos diarios más para probar.`;
};

const q = document.getElementById('q'), clear = document.getElementById('clear');
q.addEventListener('input', () => { query = q.value.trim(); clear.classList.toggle('on', !!q.value); render(); });
clear.addEventListener('click', () => { q.value = ''; query = ''; clear.classList.remove('on'); q.focus(); render(); });
chips.addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  tag = b.dataset.tag; save('dq-tag', tag); drawChips(); render();
});
document.querySelector('main').addEventListener('click', e => {
  const s = e.target.closest('.star');
  if (s) {
    const id = s.dataset.fav;
    favs = favs.includes(id) ? favs.filter(x => x !== id) : [...favs, id];
    if (DQ.onFavsChange) DQ.onFavsChange(favs); else save('dq-favs', favs);
    render(); return;
  }
  const a = e.target.closest('.hit');
  if (a) {
    const ids = playedNow(); if (!ids.includes(a.dataset.id)) ids.push(a.dataset.id);
    save('dq-played', {day, ids}); a.closest('.card').classList.add('played');
    if (DQ.onPlay) DQ.onPlay(a.dataset.id);
  }
});

const DQ = window.DQ = {
  GAMES, DEFAULT_FAVS, esc, load, save, thumb, render,
  getFavs: () => favs,
  setFavs: list => { favs = Array.isArray(list) ? list.filter(id => GAMES.some(g => g.id === id)) : []; render(); },
  localFavs: () => load('dq-favs', DEFAULT_FAVS),
  onFavsChange: null, // js/cuentas.js lo usa para guardar en la cuenta
  resultLabel: null,  // js/resultados.js: texto de tu resultado de hoy en un juego
  onPlay: null,       // js/resultados.js: se ha abierto un juego
  today: () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`; },
};

drawChips(); render();
}
