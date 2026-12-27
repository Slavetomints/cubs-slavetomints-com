// Everything comes straight from MLB's public stats API. No key, no backend.
export const CUBS = 112, TZ = 'America/Chicago';
export const $ = id => document.getElementById(id);
export const get = async path => { const r = await fetch('https://statsapi.mlb.com/api/v1' + path); if (!r.ok) throw new Error(r.status); return r.json(); };
export const el = (tag, props, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props ?? {})) k in n && k !== 'style' ? n[k] = v : n.setAttribute(k, v); n.append(...kids.flat().filter(k => k != null && k !== false)); return n; };
export const fmt = (date, o) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...o }).format(new Date(date));
export const iso = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
export const shift = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const plain = (day, o) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }).format(new Date(day + 'T12:00:00Z'));
export const time = g => g.status.startTimeTBD ? 'Time TBD' : fmt(g.gameDate, { hour: 'numeric', minute: '2-digit' });
export const state = g => g.status.abstractGameState;
export const live = g => state(g) === 'Live';
export const called = g => /postponed|cancelled|suspended/i.test(g.status.detailedState);
export const played = g => state(g) === 'Final' && !called(g);
export const cubsIn = g => ['home', 'away'].some(s => g.teams[s].team.id === CUBS);
export const atHome = g => g.teams.home.team.id === CUBS;
export const sides = g => atHome(g) ? [g.teams.home, g.teams.away] : [g.teams.away, g.teams.home];
export const nick = t => t.team.teamName ?? t.team.name;
export const foe = g => nick(sides(g)[1]);
export const won = g => { const [a, b] = sides(g); return a.score > b.score; };
export const tied = g => { const [a, b] = sides(g); return a.score === b.score; };
export const schedule = async q => ((await get('/schedule?sportId=1&' + q)).dates ?? []).flatMap(d => d.games);
export const span = (from, to) => schedule(`teamId=${CUBS}&startDate=${from}&endDate=${to}&hydrate=linescore,team`);
export const slate = day => schedule(`date=${day}&hydrate=linescore,team,probablePitcher,officials`);
export const cubsGame = games => { const m = games.filter(cubsIn); return m.find(live) ?? m.findLast(played) ?? m[0]; };
export function status(g) {
  const ls = g.linescore;
  if (live(g) && !called(g) && ls?.currentInningOrdinal) return `${ls.inningState ?? ''} ${ls.currentInningOrdinal}`.trim();
  if (played(g)) return 'Final' + (ls?.innings?.length > 9 ? '/' + ls.innings.length : '');
  return called(g) || live(g) ? g.status.detailedState : time(g);
}
export const round = g => g.gameType === 'S' ? 'Spring training' : 'FDLW'.includes(g.gameType) ? `${g.seriesDescription}, game ${g.seriesGameNumber}` : '';
// where things stand: the game to show, and what is coming
export async function season() {
  const today = iso(), all = await span(shift(today, -200), shift(today, 200));
  const on = all.find(live), next = all.filter(g => state(g) === 'Preview' && !called(g)), done = all.filter(played).at(-1);
  return { today, all, on, next, done, show: (on ?? all.find(g => g.officialDate === today && !called(g)) ?? done)?.officialDate ?? today };
}
export function headline(s) {
  if (s.on) { const [a, b] = sides(s.on); return `Cubs ${a.score ?? 0} ${foe(s.on)} ${b.score ?? 0}, ${status(s.on)}`; }
  const n = s.next[0];
  return n ? `${n.officialDate === s.today ? 'Today' : fmt(n.gameDate, { month: 'short', day: 'numeric' })} ${atHome(n) ? 'vs' : 'at'} ${foe(n)}, ${time(n)}` : 'Wait till next year';
}
// The board has a National side and an American side. The Cubs game always hangs bottom left.
export function split(games, cubs) {
  const rest = games.filter(g => g !== cubs), nl = rest.filter(g => g.teams.home.team.league?.id === 104), al = rest.filter(g => g.teams.home.team.league?.id !== 104);
  while (nl.length + 1 > al.length + 1) al.push(nl.pop());
  while (al.length > nl.length + 2) nl.push(al.shift());
  return { left: cubs ? [...nl, cubs] : nl, right: al };
}
// Ten columns, like the real one. The tenth collects everything after the ninth.
export function innings(g, side) {
  const inn = g.linescore?.innings ?? [], out = Array(10).fill('');
  inn.forEach((x, i) => { const v = x[side]?.runs; if (i < 9) out[i] = v ?? (played(g) && side === 'home' && i === 8 ? 'X' : ''); else if (v != null) out[9] = +(out[9] || 0) + v; });
  if (state(g) === 'Preview' && !called(g) && g.dayNight === 'night') [...(side === 'away' ? 'NIGHT' : 'GAME')].forEach((c, i) => out[i + 2] = c); // how the board marks a night game
  return out;
}

// flag colours by team id, and the newest standings that have games in them
export const HUE = { 112: ['#0e3386', '#fff'], 158: ['#12284b', '#ffc52f'], 138: ['#c41e3a', '#fff'], 134: ['#27251f', '#fdb827'], 113: ['#c6011f', '#fff'], 121: ['#002d72', '#ff7a3d'], 143: ['#e81828', '#fff'], 144: ['#13274f', '#fff'], 146: ['#00a3e0', '#0b0b0b'], 120: ['#ab0003', '#fff'], 119: ['#005a9c', '#fff'], 135: ['#2f241d', '#ffc425'], 137: ['#fd5a1e', '#1a1a1a'], 109: ['#a71930', '#e3d4ad'], 115: ['#33006f', '#c4ced4'] };
export async function standings() { let y = +iso().slice(0, 4), load = async y => (await get(`/standings?leagueId=104&season=${y}&hydrate=team`)).records ?? [], r = await load(y); if (!r.length || r.every(d => d.teamRecords.every(t => t.wins + t.losses === 0))) r = await load(--y); return { y, r }; }
