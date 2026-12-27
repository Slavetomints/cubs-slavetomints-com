import { $, el, plain, iso, shift, slate, span, season, get, cubsGame, cubsIn, split, innings, status, round, sides, foe, nick, won, tied, played, live, state, called, CUBS } from './api.js';
import { drawClock, seeded } from './draw.js';
let day, turn = 0, timer, latest = iso(); const last = {}, numbers = {};
const put = (key, tag, cls, text, i) => { const v = String(text ?? ''), b = el('b', {}, v); if (last[key] === v) b.className = 'still'; last[key] = v; b.style.setProperty('--i', i); return el(tag, { className: cls }, b); };

function side(id, games, cubs, rows) {
  const head = el('thead', {}, el('tr', {}, ...['SP', 'RP'].map(t => el('th', { className: 'p', scope: 'col' }, t)), el('th', { className: 't', scope: 'col' }, 'Inning'), ...Array.from({ length: 10 }, (_, i) => el('th', { scope: 'col' }, String(i + 1))), el('th', { scope: 'col', className: 'r' }, 'R')));
  const blank = Array.from({ length: Math.max(0, rows - games.length) }, () => el('tbody', { className: 'blank' }, ...[0, 1].map(() => el('tr', {}, ...Array.from({ length: 14 }, (_, i) => el('td', { className: ['p', 'p', 't'][i] ?? (i === 13 ? 'r' : '') }))))));
  const body = games.map((g, n) => el('tbody', { className: g === cubs ? 'ours' : '', title: status(g) }, ['away', 'home'].map((s, k) => {
    const t = g.teams[s], line = innings(g, s), at = id + (rows - games.length + n) * 2 + k, now = live(g) && g.linescore?.currentInning, up = now && (g.linescore.isTopInning ? 'away' : 'home') === s;
    const arm = live(g) && (g.linescore.defense?.team?.id === t.team.id) ? g.linescore.defense.pitcher?.id : null, sp = t.probablePitcher?.id, no = p => numbers[p] ?? '';
    const name = el('th', { className: 't', scope: 'row' }, el('span', {}, nick(t)), k ? el('small', {}, status(g)) : null);
    return el('tr', { className: t.team.id === CUBS ? 'us' : '' }, put(at + 'sp', 'td', 'p', no(sp), n), put(at + 'rp', 'td', 'p', arm && arm !== sp ? no(arm) : '', n), name, line.map((v, i) => put(at + '-' + i, 'td', up && i === Math.min(now, 10) - 1 ? 'on' : '', v, i + n)), put(at + 'r', 'td', 'r', state(g) === 'Preview' ? '' : t.score, 10 + n));
  })));
  $(id).replaceChildren(head, ...(id === 'nl' ? [...blank, ...body] : [...body, ...blank]));
}
function middle(g) {
  const ls = g?.linescore, on = g && live(g), ump = Object.fromEntries((g?.officials ?? []).map(o => [o.officialType, o.official.fullName.split(' ').slice(1).join(' ')]));
  const cell = (name, v, cls = '') => el('div', { className: 'cell ' + cls }, el('span', {}, name), put('mid' + name, 'p', '', v, 3)), hits = mine => { const s = g && ['home', 'away'].find(s => (g.teams[s].team.id === CUBS) === mine); return g && state(g) !== 'Preview' ? ls?.teams?.[s]?.hits : ''; };
  const o = ls?.offense ?? {}, runners = [['first', '1st'], ['second', '2nd'], ['third', '3rd']].filter(b => o[b[0]]).map(b => b[1]);
  $('mid').replaceChildren(...[el('h3', {}, 'Umpires'), el('dl', { className: 'umps' }, [['Plate', 'Home Plate'], ['1st', 'First Base'], ['2nd', 'Second Base'], ['3rd', 'Third Base']].map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, ump[b] ?? '')))),
    el('div', { className: 'cell bat' }, el('span', {}, 'Batter'), put('bat', 'p', '', on ? numbers[o.batter?.id] ?? '' : '', 0)), on && o.batter ? el('p', { className: 'who' }, `${o.batter.fullName}. ${runners.length === 3 ? 'Bases loaded.' : runners.length ? 'Runner on ' + runners.join(' and ') + '.' : 'Bases empty.'}`) : null,
    el('div', { className: 'two' }, cell('Ball', on ? ls?.balls ?? 0 : ''), cell('Strike', on ? ls?.strikes ?? 0 : '')), cell('Out', on ? ls?.outs ?? 0 : ''),
    el('div', { className: 'hits' }, cell('Vis', hits(false)), el('span', {}, 'Hits'), cell('Cubs', hits(true)))].filter(Boolean));
}
async function show(d, quiet) {
  const mine = ++turn; clearTimeout(timer); day = d; $('date').value = d; if (!quiet) $('where').textContent = 'Getting the scores';
  let games;
  try {
    games = await slate(d);
    const ids = new Set(games.flatMap(g => [g.teams.home.probablePitcher?.id, g.teams.away.probablePitcher?.id, g.linescore?.defense?.pitcher?.id, g.linescore?.offense?.batter?.id]).filter(p => p && !(p in numbers)));
    if (ids.size) ((await get('/people?personIds=' + [...ids]).catch(() => ({}))).people ?? []).forEach(p => numbers[p.id] = p.primaryNumber);
  } catch { if (mine !== turn) return; $('where').textContent = quiet ? 'Lost the score feed. Trying again in a minute.' : 'Could not reach the score feed. Pick a day to try again.'; if (quiet) timer = setTimeout(() => show(d, true), 60000); return; }
  if (mine !== turn) return;
  const g = cubsGame(games), { left, right } = split(games, g), rows = Math.max(4, left.length, right.length);
  side('nl', left, g, rows); side('al', right, g, rows); middle(g); $('day').textContent = plain(d, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const extra = games.some(x => x.linescore?.innings?.length > 10) ? 'The 10 column counts every inning after the ninth.' : '';
  if (g) { const [a, b] = sides(g); $('where').textContent = [played(g) ? tied(g) ? `Cubs and ${foe(g)} tie, ${a.score} to ${b.score}` : `Cubs ${won(g) ? 'win' : 'lose'}, ${a.score} to ${b.score}` : status(g), round(g), g.venue?.name].filter(Boolean).join('. ') + '. ' + extra; } else $('where').textContent = (games.length ? 'No Cubs game this day. ' : 'No games this day. ') + extra;
  $('mast').replaceChildren(...(g && played(g) && !tied(g) ? [el('div', { className: 'flag ' + (won(g) ? 'w' : 'l') }, won(g) ? 'W' : 'L')] : []));
  history.replaceState(null, '', '?date=' + d);
  const on = games.some(live); if (on || (d === iso() && games.some(x => state(x) === 'Preview' && !called(x)))) timer = setTimeout(function again() { document.hidden ? timer = setTimeout(again, 4000) : show(d, true); }, on ? 20000 : 120000);
}
const lost = () => $('where').textContent = 'Could not reach the score feed.';
document.querySelectorAll('[data-step]').forEach(b => b.onclick = async () => { const n = +b.dataset.step, far = shift(day, n * 200); try { const g = n > 0 ? await span(shift(day, 1), far) : await span(far, shift(day, -1)), hit = n > 0 ? g[0] : g.at(-1); hit ? show(hit.officialDate) : $('where').textContent = 'No Cubs games that way.'; } catch { lost(); } });
$('dial').addEventListener('submit', e => e.preventDefault()); $('date').addEventListener('change', e => e.target.value && show(e.target.value)); $('latest').onclick = () => show(latest);
$('lucky').onclick = async () => { const y = 1901 + Math.random() * (+iso().slice(0, 4) - 1901) | 0; try { const g = (await span(`${y}-04-10`, `${y}-10-31`)).filter(played); g.length ? show(g[Math.random() * g.length | 0].officialDate) : $('lucky').click(); } catch { lost(); } };

const c = $('crowd').getContext('2d'), rnd = seeded(1937), pick = a => a[rnd() * a.length | 0]; // Saturday in the bleachers
for (let r = 0; r < 8; r++) { const y = 40 + r * 36; c.fillStyle = '#1c4631'; c.fillRect(0, y + 12, 2400, 40); for (let x = rnd() * 20; x < 2400; x += 21 + rnd() * 9) { if (rnd() < .13 || Math.abs(x - 1200) < 60 - r * 4) continue; c.fillStyle = pick(['#1b3f8f', '#1b3f8f', '#2a56b0', '#f3f1ea', '#e9e6dc', '#c8202b', '#8fb3e6', '#3c3f47', '#d9c9a5']); c.beginPath(); c.roundRect(x - 10, y, 20, 30, 7); c.fill(); c.fillStyle = pick(['#e8b995', '#b98059', '#7a4e34', '#f0cba9']); c.beginPath(); c.arc(x, y - 6, 7.5, 0, 7); c.fill(); if (rnd() < .6) { c.fillStyle = '#17367c'; c.beginPath(); c.arc(x, y - 8, 7.8, Math.PI, 0); c.fill(); c.fillRect(x - 8, y - 9, 19, 3); } } }
const tick = () => drawClock($('clock').getContext('2d')); tick(); setInterval(tick, 15000);
const ask = new URLSearchParams(location.search).get('date'), ok = /^\d{4}-\d\d-\d\d$/.test(ask ?? ''); side('nl', [], null, 8); side('al', [], null, 8); middle();
if (ok) show(ask); season().then(s => { latest = s.show; if (!ok) show(latest); }).catch(() => ok || lost());
