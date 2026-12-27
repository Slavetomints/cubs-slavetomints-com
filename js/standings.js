import { $, el, get, iso, span, nick, won, tied, played, sides, foe, plain, CUBS, HUE, standings } from './api.js';
const DIV = { 205: 'Central', 204: 'East', 203: 'West' };
async function start() {
  const { y, r } = await standings();
  $('title').textContent = `National League, ${y}`;
  $('masts').replaceChildren(...[205, 204, 203].map(id => { const d = r.find(x => x.division.id === id); return d ? el('section', {}, el('h2', {}, DIV[id]), el('ol', {}, d.teamRecords.map((t, i) => { const li = el('li', { className: t.team.id === CUBS ? 'us' : '' }, el('b', {}, nick(t)), el('span', {}, `${t.wins}-${t.losses}`), el('small', {}, t.gamesBack === '-' ? 'First' : `${t.gamesBack} back`)), [bg, fg] = HUE[t.team.id] ?? ['#444', '#fff']; li.style.cssText = `--bg:${bg};--fg:${fg};--i:${i}`; return li; }))) : ''; }));
  const g = (await span(`${y}-03-01`, `${y}-11-15`)).filter(g => played(g) && 'RFDLW'.includes(g.gameType) && !tied(g)), reg = g.filter(x => x.gameType === 'R'), w = reg.filter(won).length; let best = 0, run = 0; reg.forEach(x => best = Math.max(best, run = won(x) ? run + 1 : 0));
  $('run').textContent = `Every Cubs game of ${y}`; $('sum').textContent = `${w} W flags and ${reg.length - w} L flags in the regular season. Longest winning streak: ${best}. Pick a flag to see that game on the board.`;
  $('games').replaceChildren(...g.map(x => { const [a, b] = sides(x), t = `${plain(x.officialDate, { month: 'long', day: 'numeric' })}: ${won(x) ? 'beat' : 'lost to'} the ${foe(x)}, ${a.score} to ${b.score}`, link = el('a', { className: won(x) ? 'w' : 'l', href: `/scoreboard/?date=${x.officialDate}`, title: t }, won(x) ? 'W' : 'L'); link.setAttribute('aria-label', t); return el('li', { className: x.gameType === 'R' ? '' : 'post' }, link); }));
}
start().catch(e => { console.error(e); $('masts').textContent = 'Could not load the standings. Reload to try again.'; });
