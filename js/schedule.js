import { $, el, iso, plain, season, span, sides, foe, atHome, won, tied, played, called, live, state, status, time } from './api.js';
import { drawIvy } from './draw.js';
const cache = {}; let y, m;
const pad = n => String(n).padStart(2, '0'), year = n => cache[n] ??= span(`${n}-02-01`, `${n}-11-30`).catch(e => { delete cache[n]; throw e; });
function ivy() { const c = $('ivy'), w = Math.min(innerWidth, 1800), h = Math.min(document.querySelector('main').offsetHeight, 2600); c.width = w; c.height = h; drawIvy(c, m); }
async function show(yy, mm) {
  y = yy; m = mm; const first = `${y}-${pad(m)}-01`; $('month').textContent = plain(first, { month: 'long', year: 'numeric' }); $('year').value = y; $('mark').textContent = ['355', '368', '400', '368', '353'][m % 5]; history.replaceState(null, '', `?month=${y}-${pad(m)}`);
  const key = y * 12 + m; let all; try { all = await year(y); } catch { $('tally').textContent = 'Could not load the schedule. Try another month, then come back.'; return; } if (key !== y * 12 + m) return;
  const games = all.filter(g => g.officialDate?.startsWith(first.slice(0, 7)) && !(called(g) && g.rescheduleDate)), done = games.filter(g => played(g) && 'RFDLW'.includes(g.gameType) && !tied(g)), w = done.filter(won).length, spring = games.filter(g => g.gameType === 'S').length;
  $('tally').textContent = !games.length ? 'No Cubs games this month.' : done.length ? `${w} won, ${done.length - w} lost` : spring === games.length ? `${games.length} spring training games` : `${games.length} games`;
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate(), lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), today = iso();
  $('days').replaceChildren(...Array.from({ length: n }, (_, i) => {
    const d = `${y}-${pad(m)}-${pad(i + 1)}`, list = games.filter(g => g.officialDate === d), li = el('li', { className: (d === today ? 'today ' : '') + (list.length ? '' : 'off') }, el('time', { dateTime: d }, el('span', { className: 'dow' }, plain(d, { weekday: 'short' }) + ' '), String(i + 1)));
    if (!i) li.style.gridColumnStart = lead + 1;
    if (list.length) li.append(el('a', { href: `/scoreboard/?date=${d}` }, list.map(g => { const [a, b] = sides(g), res = played(g); return el('span', { className: 'g' }, el('strong', {}, (atHome(g) ? 'vs ' : 'at ') + foe(g)), res ? el('span', { className: 'res ' + (tied(g) ? '' : won(g) ? 'w' : 'l') }, tied(g) ? 'T' : won(g) ? 'W' : 'L') : null, el('em', {}, res ? `${a.score}-${b.score}` : live(g) || called(g) ? status(g) : time(g))); })));
    return li;
  })); ivy();
}
const move = n => { const k = y * 12 + m - 1 + n; show(k / 12 | 0, k % 12 + 1); };
$('prev').onclick = () => move(-1); $('next').onclick = () => move(1); $('jump').addEventListener('submit', e => { e.preventDefault(); const v = +$('year').value; if (v >= 1901 && v <= 2100) show(v, m < 4 || m > 9 ? 4 : m); });
let wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => m && ivy(), 200); });
const ask = /^(\d{4})-(\d\d)$/.exec(new URLSearchParams(location.search).get('month') ?? '');
if (ask) show(+ask[1], +ask[2]); else season().then(s => (s.on ?? s.next[0])?.officialDate ?? s.show).catch(() => iso()).then(d => show(+d.slice(0, 4), +d.slice(5, 7)));
