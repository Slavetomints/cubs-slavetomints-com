// Shared drawing: the field, the marquee, the ivy and the scoreboard. Field units are feet, home plate at 0,0, center field at -z.
import { nick, innings, split, state, live, CUBS, fmt } from './api.js';
export const seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647;
export const POLES = [[-43, '355'], [-21, '368'], [0, '400'], [21, '368'], [43, '353']];
const FENCE = [[-45, 355], [-34, 357], [-21, 368], [0, 400], [21, 368], [34, 357], [45, 353]];
export function wallR(a) {
  for (let i = 1; i < FENCE.length; i++) if (a <= FENCE[i][0]) { const [a0, r0] = FENCE[i - 1], [a1, r1] = FENCE[i], t = (a - a0) / (a1 - a0); return r0 + (r1 - r0) * (1 - Math.cos(t * Math.PI)) / 2; }
  return 353;
}
export const wallPath = (n = 90, a0 = -45, a1 = 45) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n, r = wallR(a), t = a * Math.PI / 180; return [r * Math.sin(t), -r * Math.cos(t)]; });
// inner edge of the stands, left field pole round behind the plate to the right field pole
export function standPath() {
  const key = [[355, 7], [300, 16], [220, 30], [140, 44], [70, 55], [25, 60]].map(([s, o]) => [-(s + o) * .7071, (o - s) * .7071]); key.push([-24, 60], [-10, 62]);
  const left = []; // Catmull-Rom through the points
  for (let i = 0; i < key.length - 1; i++) for (let k = 0; k < 9; k++) {
    const t = k / 9, p = [key[Math.max(0, i - 1)], key[i], key[i + 1], key[Math.min(key.length - 1, i + 2)]];
    left.push([0, 1].map(j => .5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * t + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * t * t + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * t * t * t)));
  }
  left.forEach(p => { p[1] = Math.min(p[1], 62); }); // flat behind the plate, where the gate is
  while (left.at(-1)[0] > -10.5) left.pop();
  left.push([-10, 62]);
  return [...left, ...left.map(([x, z]) => [-x, z]).reverse()];
}
export function drawField(c, s, ox, oz) {
  const X = x => (x + ox) * s, Z = z => (z + oz) * s, poly = pts => { c.beginPath(); pts.forEach(([x, z], i) => c[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); c.closePath(); }, disc = (x, z, r) => { c.beginPath(); c.arc(X(x), Z(z), r * s, 0, 7); };
  const W = c.canvas.width, H = c.canvas.height, edge = [...wallPath(), ...standPath().reverse()], dirt = '#a9714a';
  c.fillStyle = '#23402f'; c.fillRect(0, 0, W, H); c.save(); poly(edge); c.clip();
  c.fillStyle = '#3f8a36'; c.fillRect(0, 0, W, H);
  for (let x = -352; x < 360; x += 32) { c.fillStyle = '#62a94599'; c.fillRect(X(x), 0, 16 * s, H); }
  for (let z = -440; z < 130; z += 48) { c.fillStyle = '#1f662433'; c.fillRect(0, Z(z), W, 24 * s); }
  poly(edge); c.lineWidth = 30 * s; c.strokeStyle = '#9c6a48'; c.stroke();
  c.save(); poly([[0, 14], [-190, -176], [-190, -300], [190, -300], [190, -176]]); c.clip(); disc(0, -60.5, 95); c.fillStyle = dirt; c.fill(); c.restore();
  poly([[0, -6], [57, -63.6], [0, -121], [-57, -63.6]]); c.fillStyle = '#4a973c'; c.fill();
  c.save(); poly([[0, -6], [57, -63.6], [0, -121], [-57, -63.6]]); c.clip(); for (let x = -64; x < 64; x += 16) { c.fillStyle = '#6cb34c88'; c.fillRect(X(x), 0, 8 * s, H); } c.restore();
  c.fillStyle = dirt; for (const [x, z, r] of [[0, 0, 14], [63.6, -63.6, 12], [0, -127.3, 12], [-63.6, -63.6, 12], [0, -60.5, 9]]) { disc(x, z, r); c.fill(); }
  c.strokeStyle = '#fffd'; c.lineWidth = Math.max(1, .8 * s);
  for (const m of [-1, 1]) { c.beginPath(); c.moveTo(X(m * 4), Z(-4)); c.lineTo(X(m * 250), Z(-250)); c.stroke(); c.strokeRect(X(m * 4 - 2), Z(-3), 4 * s, 6 * s); }
  c.fillStyle = '#fff'; for (const [x, z] of [[63.6, -63.6], [0, -127.3], [-63.6, -63.6]]) { c.save(); c.translate(X(x), Z(z)); c.rotate(.785); c.fillRect(-1.4 * s, -1.4 * s, 2.8 * s, 2.8 * s); c.restore(); }
  c.fillRect(X(-1.2), Z(-61), 2.4 * s, .9 * s); poly([[-.9, -.8], [.9, -.8], [.9, .2], [0, 1.1], [-.9, .2]]); c.fill(); c.restore();
}

/* marquee: 64 by 42 units */
export function signPath(p, k = 1, dx = 0, dy = 0) { // y runs down
  const m = (x, y) => [x * k + dx, y * k + dy], to = (...a) => p.bezierCurveTo(...m(a[0], a[1]), ...m(a[2], a[3]), ...m(a[4], a[5]));
  p.moveTo(...m(0, 42)); p.lineTo(...m(0, 13)); to(3.5, 13, 3, 8.4, 7, 7); to(20, .2, 44, .2, 57, 7); to(61, 8.4, 60.5, 13, 64, 13); p.lineTo(...m(64, 42)); p.closePath();
}
function arcText(c, text, cx, y, size, width, bend) { // letters riding the arch
  c.font = `${size}px Wellfleet, serif`; const gap = size * .06, ws = [...text].map(t => c.measureText(t).width + gap), tot = ws.reduce((a, b) => a + b, 0), k = width / tot; let x = -width / 2;
  [...text].forEach((t, i) => { const w = ws[i] * k, m = x + w / 2, u = m / (width / 2); c.save(); c.translate(cx + m, y + bend * u * u); c.rotate(Math.atan(2 * bend * u / (width / 2))); c.scale(k, 1); c.fillText(t, 0, 0); c.strokeText(t, 0, 0); c.restore(); x += w; });
}
export function drawSign(c) {
  const k = c.canvas.width / 64; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.lineJoin = 'round';
  c.beginPath(); signPath(c, k); c.fillStyle = '#c4121b'; c.fill(); c.save(); c.clip(); c.lineWidth = 1.1 * k; c.strokeStyle = '#8d0b12'; c.stroke(); c.restore();
  const neon = (col, w, f) => { c.strokeStyle = col; c.lineWidth = w * k; c.shadowColor = '#ff9d8c'; c.shadowBlur = .7 * k; c.beginPath(); f(); c.stroke(); c.shadowBlur = 0; };
  neon('#ffd9cf', .22, () => signPath(c, k * .955, 1.44 * k, 1.1 * k));
  for (const m of [0, 1]) { c.save(); if (m) { c.translate(64 * k, 0); c.scale(-1, 1); } neon('#ffd9cf', .24, () => { for (const [x, y, r] of [[4.4, 13.2, 1.1], [3.7, 16.6, .8]]) { c.moveTo((x + r) * k, y * k); c.arc(x * k, y * k, r * k, 0, 5); } }); c.restore(); }
  c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = .2 * k; c.shadowColor = '#ffb7a8'; c.shadowBlur = .8 * k;
  arcText(c, 'SLAVETOMINTS', 32 * k, 7.6 * k, 7.6 * k, 49 * k, 3.6 * k);
  arcText(c, 'HOME OF A', 32 * k, 14.4 * k, 3.9 * k, 21 * k, 0); arcText(c, 'CHICAGO CUBS FAN', 32 * k, 20.3 * k, 6.4 * k, 55 * k, 0); c.shadowBlur = 0;
  c.fillStyle = '#23211f'; c.fillRect(3 * k, 25 * k, 58 * k, 8.4 * k); // message board
  neon('#ffd9cf', .2, () => { for (const y of [35.2, 39.9]) { c.moveTo(3 * k, y * k); c.lineTo(61 * k, y * k); } });
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `${2.9 * k}px Wellfleet, serif`; c.fillText('Clark and Addison', 32 * k, 37.7 * k);
}
// The message is its own strip, drawn once per message. Long ones scroll by sliding the picture, which costs nothing.
export const LED = { w: 58, h: 8.4 };
export function drawLed(words) {
  const H = 128, view = Math.round(H * LED.w / LED.h), cv = document.createElement('canvas'), c = cv.getContext('2d'), font = `700 ${H * .64}px Overpass, sans-serif`, t = words.toUpperCase(); c.font = font;
  const tw = c.measureText(t).width, room = view * .95, long = tw > room * 1.35; cv.width = long ? Math.ceil(tw + view * .45) : view; cv.height = H;
  c.fillStyle = '#23211f'; c.fillRect(0, 0, cv.width, H); c.font = font; c.fillStyle = '#fff6df'; c.textBaseline = 'middle';
  if (long) c.fillText(t, view * .04, H * .56); else { c.textAlign = 'center'; c.fillText(t, view / 2, H * .56, room); }
  c.fillStyle = '#23211f66'; for (let x = 0; x < cv.width; x += 6.4) c.fillRect(x, 0, 1.4, H); for (let y = 0; y < H; y += 6.4) c.fillRect(0, y, cv.width, 1.4);
  return { canvas: cv, long, share: view / cv.width };
}

/* ivy, in the colors of the month */
export function leaf(c, r) { c.beginPath(); c.moveTo(0, r); c.bezierCurveTo(-.2 * r, .5 * r, -r, .75 * r, -.95 * r, .1 * r); c.quadraticCurveTo(-.5 * r, .1 * r, -.55 * r, -.45 * r); c.quadraticCurveTo(-.2 * r, -.3 * r, 0, -1.05 * r); c.quadraticCurveTo(.2 * r, -.3 * r, .55 * r, -.45 * r); c.quadraticCurveTo(.5 * r, .1 * r, .95 * r, .1 * r); c.bezierCurveTo(r, .75 * r, .2 * r, .5 * r, 0, r); }
export function drawIvy(canvas, month) {
  const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height, rnd = seeded(1914 + month);
  c.fillStyle = '#5c2a22'; c.fillRect(0, 0, W, H);
  for (let y = 0, r = 0; y < H; y += 13, r++) for (let x = r % 2 * -18; x < W; x += 36) { c.fillStyle = `hsl(${8 + rnd() * 8} ${38 + rnd() * 12}% ${17 + rnd() * 9}%)`; c.fillRect(x + 1, y + 1, 34, 11); }
  const bare = month < 4 || month > 10, look = month === 10 ? [[8, 62], [22, 60], [70, 34]] : month === 4 ? [[78, 42], [92, 38]] : [[104, 42], [118, 40], [92, 46]];
  c.strokeStyle = '#2c1d15'; c.lineWidth = 2.4; for (let x = 0; x < W; x += 22) { let px = x, py = H; c.beginPath(); c.moveTo(px, py); while (py > 0) { px += (rnd() - .5) * 26; py -= 12 + rnd() * 16; c.lineTo(px, py); } c.stroke(); }
  const n = W * H / (bare ? 5200 : month === 4 ? 420 : 105);
  for (let i = 0; i < n; i++) { const t = i / n, [h, sat] = bare ? [26, 32] : look[rnd() * look.length | 0], l = bare ? 20 + rnd() * 12 : 9 + t * 21 + rnd() * 7; c.save(); c.translate(rnd() * W, rnd() * H); c.rotate((rnd() - .5) * 1.8 + 3.14); c.fillStyle = `hsl(${h + rnd() * 12} ${sat}% ${l}%)`; leaf(c, 8 + rnd() * 9); c.fill(); c.strokeStyle = `hsl(${h} ${sat}% ${l + 9}% / .5)`; c.lineWidth = .8; c.beginPath(); c.moveTo(0, 9); c.lineTo(0, -7); c.stroke(); c.restore(); }
}

/* the scoreboard as a picture, for the 3D park */
export function drawBoard(c, games = [], cubs) {
  const W = c.canvas.width, H = c.canvas.height, u = W / 200; c.fillStyle = '#23543a'; c.fillRect(0, 0, W, H); c.fillStyle = '#f4f2e8'; c.textBaseline = 'middle';
  const say = (t, x, y, s, a = 'center', col = '#f4f2e8') => { c.font = `800 ${s * u}px Overpass, sans-serif`; c.textAlign = a; c.fillStyle = col; c.fillText(t, x * u, y * u); };
  say('NATIONAL', 41, 5.4, 7.4); say('AMERICAN', 159, 5.4, 7.4);
  const { left, right } = split(games, cubs), rows = Math.max(16, left.length * 2, right.length * 2), top = 10.5, h = (H / u - top - 6) / rows;
  [[left, 3], [right, 119]].forEach(([list, x], s) => {
    const y0 = s ? top : top + (rows - list.length * 2) * h; c.fillStyle = '#f4f2e8';
    for (let i = 0; i <= rows; i += 2) c.fillRect(x * u, (top + i * h) * u - 1.5, 78 * u, 3);
    for (let i = 0; i <= 10; i++) c.fillRect((x + 33 + i * 4) * u, top * u, 1.6, rows * h * u);
    list.forEach((g, i) => ['away', 'home'].forEach((side, k) => { const y = y0 + (i * 2 + k + .56) * h; say(nick(g.teams[side]).toUpperCase(), x + 9, y, h * .74, 'left'); innings(g, side).forEach((v, n) => say(String(v), x + 35 + n * 4, y, h * .78)); say(String(state(g) === 'Preview' ? '' : g.teams[side].score ?? ''), x + 75.6, y, h * .82, 'center', '#ffd84a'); }));
    if (!s && cubs) { c.strokeStyle = '#d8232c'; c.lineWidth = u * .6; c.strokeRect(x * u, (top + (rows - 2) * h) * u, 78 * u, 2 * h * u); }
    say('SP RP INNING', x + 4, H / u - 2.6, 3, 'left'); for (let i = 1; i <= 10; i++) say(String(i), x + 31 + i * 4, H / u - 2.6, 3);
  });
  const ls = cubs?.linescore, on = cubs && live(cubs); say('UMPIRES', 100, 4, 3.6); say('PLATE   1ST   2ND   3RD', 100, 8.4, 2.4); say('BATTER', 100, 17, 5);
  say('BALL', 90, 33, 3.4); say('STRIKE', 110, 33, 3.4); say('OUT', 100, 49, 3.4); if (on) { say(String(ls?.balls ?? 0), 90, 39, 7.5); say(String(ls?.strikes ?? 0), 110, 39, 7.5); say(String(ls?.outs ?? 0), 100, 55, 7.5); }
  say('VIS', 87, H / u - 5, 3.2, 'center', '#ffd84a'); say('HITS', 100, H / u - 5, 3.2, 'center', '#ffd84a'); say('CUBS', 113, H / u - 5, 3.2, 'center', '#ffd84a');
  if (cubs && state(cubs) !== 'Preview') { const hits = f => { const s = ['home', 'away'].find(s => (cubs.teams[s].team.id === CUBS) === f); return String(ls?.teams?.[s]?.hits ?? ''); }; say(hits(false), 87, H / u - 10.5, 6); say(hits(true), 113, H / u - 10.5, 6); }
}
export function drawClock(c) {
  const R = c.canvas.width / 2, [h, m] = fmt(new Date(), { hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).split(':').map(Number); c.setTransform(1, 0, 0, 1, R, R); c.fillStyle = '#1d4a33'; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.strokeStyle = '#f4f2e8'; c.lineWidth = R * .06; c.beginPath(); c.arc(0, 0, R * .95, 0, 7); c.stroke(); c.lineCap = 'round';
  for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * Math.PI / 6); c.beginPath(); c.moveTo(0, -R * .84); c.lineTo(0, -R * (i % 3 ? .74 : .66)); c.stroke(); c.restore(); }
  for (const [a, l, w] of [[(h * 30 + m / 2), .46, .1], [m * 6, .72, .07]]) { c.save(); c.rotate(a * Math.PI / 180); c.lineWidth = R * w; c.beginPath(); c.moveTo(0, R * .12); c.lineTo(0, -R * l); c.stroke(); c.restore(); }
}
