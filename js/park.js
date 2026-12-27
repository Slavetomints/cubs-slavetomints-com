// The walk in: Clark and Addison, under the marquee, through the gate, up the ramp, and there's the field.
import * as T from './vendor/three.module.min.js';
import { $, season, slate, cubsGame, headline, foe, won, tied, sides, status, live, HUE, standings, nick } from './api.js';
import { seeded, POLES, wallPath, wallR, standPath, drawField, drawSign, drawLed, LED, signPath, drawBoard, drawClock } from './draw.js';
import { figure, merge, SKIN, HAIR } from './figures.js';
import { buildTown, place } from './town.js';

const walk = $('walk'), stage = $('stage'), canvas = $('park'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 760;
const rnd = seeded(1060), pick = a => a[rnd() * a.length | 0];
let gl; try { gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { document.body.classList.add('flat'); }
if (gl) build().catch(e => { console.error(e); document.body.classList.add('flat'); });

async function build() {
  await Promise.all([document.fonts.load('40px Wellfleet'), document.fonts.load('800 40px Overpass')]);
  gl.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2)); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, 1, 5000), V = (x, y, z) => new T.Vector3(x, y, z);
  const pic = (w, h, f, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.g = g; return t; };
  const mat = (color, o) => new T.MeshLambertMaterial({ color, side: T.DoubleSide, ...o }), add = (geo, m, x = 0, y = 0, z = 0, ry = 0, up = scene) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; up.add(o); return o; };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d), GREEN = '#1f5238', CREAM = '#e6dcc0';

  /* a profile of [distance, height] points dragged along a path */
  const norm = (path, flip = 1) => path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [-z / l * flip, x / l * flip]; });
  function sweep(path, prof, m, { flip = 1, tile = [1, 1], skip, normals } = {}) {
    const N = normals ?? norm(path, flip), vary = typeof prof === 'function', pos = [], uv = []; let run = 0;
    for (let i = 0; i < path.length - 1; i++) {
      const P0 = vary ? prof(i) : prof, P1 = vary ? prof(i + 1) : prof, at = (j, [d, y]) => [path[j][0] + N[j][0] * d, y, path[j][1] + N[j][1] * d], a0 = at(i, P0.at(-1)), b0 = at(i + 1, P1.at(-1)), len = Math.hypot(a0[0] - b0[0], a0[2] - b0[2]); let up = 0;
      for (let k = 0; k < P0.length - 1; k++) {
        const h = Math.hypot(P0[k + 1][0] - P0[k][0], P0[k + 1][1] - P0[k][1]), u0 = run / tile[0], u1 = (run + len) / tile[0], v0 = up / tile[1], v1 = (up + h) / tile[1]; up += h;
        if (skip?.((path[i][0] + path[i + 1][0]) / 2, k)) continue;
        const A = at(i, P0[k]), B = at(i + 1, P1[k]), C = at(i + 1, P1[k + 1]), D = at(i, P0[k + 1]); pos.push(...A, ...B, ...C, ...A, ...C, ...D); uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
      }
      run += len;
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return add(g, m);
  }
  const along = (path, d, flip = 1) => { const N = norm(path, flip); const O = path.map((p, i) => [p[0] + N[i][0] * d, p[1] + N[i][1] * d]), L = [0]; for (let i = 1; i < path.length; i++) L.push(L[i - 1] + Math.hypot(O[i][0] - O[i - 1][0], O[i][1] - O[i - 1][1])); return { len: L.at(-1), at(s) { let i = 1; while (i < L.length - 1 && L[i] < s) i++; const t = (s - L[i - 1]) / (L[i] - L[i - 1]), mix = (A, j) => A[i - 1][j] + (A[i][j] - A[i - 1][j]) * t, nx = mix(N, 0), nz = mix(N, 1); return [mix(path, 0) + nx * d, mix(path, 1) + nz * d, Math.atan2(nx, nz)]; } }; };

  // closes the open end of anything swept
  const cap = ([x, z], [nx, nz], prof, m) => { const pts = prof.map(q => new T.Vector2(...q)), pos = []; T.ShapeUtils.triangulateShape(pts, []).forEach(f => f.forEach(i => pos.push(x + nx * prof[i][0], prof[i][1], z + nz * prof[i][0]))); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return add(g, m); };

  /* light and sky */
  const hemi = new T.HemisphereLight('#fff', '#56684a', 1), sun = new T.DirectionalLight('#fff', 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -480, right: 480, top: 480, bottom: -480, near: 50, far: 1700 }); sun.shadow.bias = -.0012; sun.target.position.set(0, 0, -100); scene.add(hemi, sun, sun.target);
  const sky = add(new T.SphereGeometry(4000, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new T.Color() }, b: { value: new T.Color() }, c: { value: new T.Color() }, stars: { value: 0 } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;uniform vec3 a,b,c;uniform float stars;float h(vec3 q){return fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5);}float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(vec3(i,1.)),h(vec3(i+vec2(1,0),1.)),f.x),mix(h(vec3(i+vec2(0,1),1.)),h(vec3(i+1.,1.)),f.x),f.y);}void main(){float y=max(p.y,0.);vec3 k=mix(c,b,smoothstep(0.,.22,y));k=mix(k,a,smoothstep(.18,.8,y));vec2 q=p.xz/(y+.12)*2.2;float w=n(q)*.5+n(q*2.3)*.3+n(q*5.)*.2;k=mix(k,vec3(1.),smoothstep(.56,.86,w)*(1.-stars)*.8*smoothstep(.02,.2,y));vec3 s=p*110.;k+=stars*step(.996,h(floor(s)))*smoothstep(.3,.05,length(fract(s)-.5))*smoothstep(.05,.3,y);gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}' })); sky.castShadow = false; sky.receiveShadow = false;
  const glow = []; // materials that light up at night

  /* ground, field, wall */
  { const g = new T.Shape([[-3500, -3500], [3500, -3500], [3500, 3500], [-3500, 3500]].map(p => new T.Vector2(...p))); g.holes.push(new T.Path([[-200, -60], [-200, 110], [200, 110], [200, -60]].map(p => new T.Vector2(...p)))); add(new T.ShapeGeometry(g).rotateX(-Math.PI / 2), mat('#74746c'), 0, -.6); }
  add(new T.PlaneGeometry(520, 74).rotateX(-Math.PI / 2), mat('#9a948a'), 0, -.3, 248);
  const rail = along(standPath(), 0), pits = [-1, 1].map(m => { let a = 0; while (rail.at(a)[0] < -137) a++; const path = Array.from({ length: 13 }, (_, i) => { const [x, z] = rail.at(a + i * 5.4); return [x, z]; }); const q = m < 0 ? path : path.map(([x, z]) => [-x, z]).reverse(); return { m, path: q, N: norm(q) }; });
  const field = pic(small ? 1320 : 2640, small ? 1120 : 2240, (g, w) => { const k = w / 660; drawField(g, k, 330, 430); g.globalCompositeOperation = 'destination-out'; for (const { path, N } of pits) { g.beginPath(); [...path.map((q, i) => [q[0] - N[i][0] * 10.5, q[1] - N[i][1] * 10.5]), ...path.slice().reverse()].forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo']((x + 330) * k, (z + 430) * k)); g.fill(); } }); add(new T.PlaneGeometry(660, 560).rotateX(-Math.PI / 2), mat('#fff', { map: field, alphaTest: .5 }), 0, 0, -150).castShadow = false;
  const fence = wallPath(), stand = standPath();
  sweep(fence, [[0, 0], [0, 11.5], [3, 11.5]], mat('#74352a'), { flip: -1 });
  const ivyLeaf = new T.ShapeGeometry(new T.Shape([[0, -1], [-.9, -.5], [-.5, .1], [-.55, .6], [0, 1], [.55, .6], [.5, .1], [.9, -.5]].map(p => new T.Vector2(...p)))), nIvy = small ? 9000 : 21000, ivy = new T.InstancedMesh(ivyLeaf, mat('#fff'), nIvy), o = new T.Object3D(), col = new T.Color(), w1 = along(fence, 0, -1); let n = 0;
  while (n < nIvy) { const s = rnd() * w1.len, y = .4 + rnd() * 11.2, [x, z, a] = w1.at(s), th = Math.atan2(x, -z) * 57.3; if (POLES.some(p => Math.abs(th - p[0]) < .55) && y < 11) continue; const d = .3 + rnd() * 1.1; o.position.set(x - Math.sin(a) * d, y, z - Math.cos(a) * d); o.rotation.set(-.35 + rnd() * .5, a + Math.PI + (rnd() - .5) * .9, rnd() * 6); o.scale.setScalar(.7 + rnd() * .6); o.updateMatrix(); ivy.setMatrixAt(n, o.matrix); ivy.setColorAt(n++, col.setHSL(.27 + rnd() * .07, .5, .13 + rnd() * .17)); }
  ivy.receiveShadow = true; scene.add(ivy);
  for (const [a, num] of POLES) { const t = a * Math.PI / 180, r = wallR(a) - .8; add(new T.PlaneGeometry(4.4, 11), mat('#fff', { map: pic(88, 220, (g, w, h) => { g.fillStyle = '#63291f'; g.fillRect(0, 0, w, h); for (let y = 0, i = 0; y < h; y += 9, i++) for (let x = i % 2 * -12; x < w; x += 24) { g.fillStyle = `hsl(10 45% ${22 + rnd() * 9}%)`; g.fillRect(x, y, 22, 7); } g.fillStyle = '#ffd21f'; g.font = '900 72px Overpass'; g.textAlign = 'center'; [...num].forEach((c, i) => g.fillText(c, w / 2, 66 + i * 68)); }) }), r * Math.sin(t), 5.6, -r * Math.cos(t), -t); }

  /* stands */
  const seats = pic(64, 64, (g, w) => { g.fillStyle = '#9a9c94'; g.fillRect(0, 0, w, w); for (let i = 0; i < 160; i++) { g.fillStyle = rnd() < .5 ? '#ffffff14' : '#00000012'; g.fillRect(rnd() * w, rnd() * w, 5, 3); } }, 1);
  // a slope turned into rows you can sit on
  const steps = ([d0, y0], [d1, y1], rows) => Array.from({ length: rows }, (_, r) => { const y = y0 + (y1 - y0) * (r + .5) / rows; return [[d0 + (d1 - d0) * r / rows, y], [d0 + (d1 - d0) * (r + 1) / rows, y]]; }).flat();
  const steel = mat(GREEN), deck = mat('#fff', { map: seats }), brick = mat('#7a3a2c'), LOW = [[0, 0], [0, 4], [95, 40]], UP = [[58, 45.5], [58, 52], [142, 103]], hole = x => Math.abs(x) < 9;
  sweep(stand, LOW.slice(0, 2), brick); sweep(stand, steps(LOW[1], LOW[2], 25), deck, { tile: [8, 3.6], skip: (x, k) => k > 25 && hole(x) });
  sweep(stand, UP.slice(0, 2), steel); sweep(stand, steps(UP[1], UP[2], 22), deck, { tile: [8, 3.6] }); sweep(stand, [UP[0], [150, 60]], mat('#2c3b33'));
  sweep(stand, [[48, 119], [48, 123], [152, 128], [152, 119], [48, 119]], mat('#2a4637'));
  const post = along(stand, 76), posts = []; for (let s = 20; s < post.len; s += 42) posts.push(post.at(s)); posts.forEach(([x, z, a]) => { if (Math.abs(x) > 14) { add(box(1.6, 60, 1.6), steel, x, 90, z, a); add(box(1.6, 50, 1.6), steel, x, 25, z, a); } });

  { // the press box, hung under the roof behind home plate
    const glass = pic(1024, 128, (g, w, h) => { g.fillStyle = '#d3d0c4'; g.fillRect(0, 0, w, h); for (let x = 8; x < w - 20; x += 42) { g.fillStyle = '#3f555c'; g.fillRect(x, 14, 36, 66); g.fillStyle = '#86a0a8'; g.fillRect(x + 3, 17, 30, 22); } g.fillStyle = '#123a8f'; g.fillRect(330, 90, 170, 30); g.fillStyle = '#1f5238'; g.fillRect(520, 90, 170, 30); g.fillStyle = '#fff'; g.font = '800 24px Overpass'; g.textAlign = 'center'; g.fillText('Go Cubs', 415, 114); g.fillText('Hey hey', 605, 114); });
    add(box(112, 16, 24), mat('#c9c6ba'), 0, 111, 168); const m = mat('#fff', { map: glass, emissiveMap: glass, emissive: '#fff', emissiveIntensity: 0 }); glow.push([m, .5]); add(new T.PlaneGeometry(112, 16), m, 0, 111, 155.8, Math.PI).castShadow = false; }

  /* outside wall */
  const front = pic(704, 1504, (g, w, h) => { // 44 ft by 94 ft, 16 px a foot, bottom is 18 ft up
    const Y = f => h - f * 16, r = (c, x, y, ww, hh) => { g.fillStyle = c; g.fillRect(x * 16, Y(y + hh), ww * 16, hh * 16); };
    r(CREAM, 0, 0, 44, 94); for (let y = 0; y < 7; y += .5) for (let x = y % 1 ? -.7 : 0; x < 44; x += 1.4) r(`hsl(12 42% ${30 + rnd() * 10}%)`, x, y, 1.3, .42);
    for (const x of [6, 18.5, 31]) { r('#1f5238', x, 11, 7, 15); r('#20313a', x + .7, 11.7, 2.5, 13.6); r('#2b4552', x + 3.8, 11.7, 2.5, 13.6); r('#1f5238', x, 18, 7, .6); }
    r(GREEN, 0, 29, 44, 4); r('#141f1a', 0, 33, 44, 41); g.strokeStyle = '#e9ebe4'; g.lineWidth = 9; for (let x = 0; x < 44; x += 11) { g.beginPath(); g.moveTo(x * 16, Y(58)); g.lineTo((x + 11) * 16, Y(74)); g.moveTo((x + 11) * 16, Y(58)); g.lineTo(x * 16, Y(74)); g.stroke(); } r('#e9ebe4', 0, 57.2, 44, .9); r('#e9ebe4', 0, 73.4, 44, 1);
    r(GREEN, 0, 44, 44, 2.4); r(GREEN, 0, 74.4, 44, 3); r(CREAM, 0, 77.4, 44, 8); g.lineWidth = 4; for (let x = 0; x < 44; x += 1.4) { g.beginPath(); g.moveTo(x * 16, Y(85)); g.lineTo(x * 16, Y(93)); g.stroke(); } r('#e9ebe4', 0, 92.4, 44, .7);
    for (let x = 0; x < 44; x += 11) for (const [k, c] of [[5.4, '#c8202b'], [3.9, '#f5f3ea'], [2.4, '#1b3f8f']]) { g.fillStyle = c; g.beginPath(); g.arc((x + 5.5) * 16, Y(44), k * 16, 0, Math.PI); g.fill(); }
    r(GREEN, 0, 0, 2.2, 94); r(GREEN, 41.8, 0, 2.2, 94);
  }, 1);
  const frontLit = pic(176, 376, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffce7a'; for (const x of [6, 18.5, 31]) g.fillRect((x + .7) * 4, h - 25.3 * 4, 5.6 * 4, 13.6 * 4); const s = g.createLinearGradient(0, h - 74 * 4, 0, h - 33 * 4); s.addColorStop(0, '#6b4a22'); s.addColorStop(1, '#c78a3c'); g.fillStyle = s; g.fillRect(9, h - 57 * 4, 158, 11 * 4); g.fillRect(9, h - 41 * 4, 158, 8 * 4); }, 1);
  const wallMat = mat('#fff', { map: front, emissiveMap: frontLit, emissive: '#fff', emissiveIntensity: 0 }); glow.push([wallMat, .85]); sweep(stand, [[150, 18], [150, 120]], wallMat, { tile: [44, 102] });
  const gates = pic(704, 288, (g, w, h) => { g.fillStyle = '#6e3327'; g.fillRect(0, 0, w, h); for (let x = 0; x < 4; x++) { const X = x * 176 + 22; g.fillStyle = '#10201a'; g.fillRect(X, 50, 132, 238); g.strokeStyle = '#2c6b4b'; g.lineWidth = 5; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(X + i * 26, 50); g.lineTo(X + i * 26, 288); g.stroke(); } g.strokeRect(X, 50, 132, 238); } g.fillStyle = GREEN; g.fillRect(0, 0, w, 34); }, 1);
  sweep(stand, [[150, 0], [150, 18]], mat('#fff', { map: gates }), { tile: [44, 18], skip: hole });
  sweep(stand, [[150, 17], [164, 16], [164, 18.6], [150, 19.6]], steel); // canopy
  { // the ramp up to the seats
    const A = [213, 0], B = [112, 21], q = (x, y) => [[x, A[1] + y, A[0]], [x, B[1] + y, B[0]]], g = new T.BufferGeometry(), pos = []; for (const [a, b] of [[[-10, 0], [10, 0]], [[-10, 0], [-10, 14]], [[10, 0], [10, 14]], [[-10, 14], [10, 14]]]) { const [a0, a1] = q(...a), [b0, b1] = q(...b); pos.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1); }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); add(g, mat('#6f6a60')).castShadow = false;
    add(box(26, 5.4, 1.5), steel, 0, 16.4, 213); for (const m of [-1, 1]) add(box(3, 17, 1.5), steel, m * 11.4, 8.5, 213);
    const lamp = new T.MeshBasicMaterial({ color: '#ffd9a0' }); for (let i = 0; i < 5; i++) { const t = .1 + i * .19; add(box(1.2, .4, 6), lamp, 0, 21 * t + 13.5, 213 - 101 * t).castShadow = false; } const l = new T.PointLight('#ffc987', 900, 90); l.position.set(0, 18, 165); scene.add(l);
  }

  /* the marquee */
  const signTex = pic(small ? 1024 : 2048, small ? 672 : 1344, g => drawSign(g)); let message = 'Welcome in', custom = null, long = false, shown = '';
  const shape = new T.Shape(); signPath({ moveTo: (x, y) => shape.moveTo(x - 32, 42 - y), lineTo: (x, y) => shape.lineTo(x - 32, 42 - y), bezierCurveTo: (a, b, c, d, e, f) => shape.bezierCurveTo(a - 32, 42 - b, c - 32, 42 - d, e - 32, 42 - f), closePath() {} });
  const sign = new T.Group(); sign.position.set(0, 24, 216.5); sign.scale.setScalar(1.25); scene.add(sign); add(new T.ExtrudeGeometry(shape, { depth: 3, bevelEnabled: false }), mat('#7d0b12'), 0, 0, 0, 0, sign); add(new T.PlaneGeometry(64, 42), new T.MeshBasicMaterial({ map: signTex, transparent: true, alphaTest: .5 }), 0, 21, 3.12, 0, sign).castShadow = false;
  const ledMat = new T.MeshBasicMaterial({ color: '#fff' }); add(new T.PlaneGeometry(LED.w, LED.h), ledMat, 0, 12.8, 3.3, 0, sign).castShadow = false;
  for (const x of [-26, 26]) add(box(2.4, 112, 2.4), steel, x, 56, 214.4);

  /* bleachers, board, clock */
  const bleach = wallPath(90, -44.6, 44.6), eye = x => Math.abs(x) < 48; sweep(bleach, steps([3, 12], [78, 46], 19), deck, { flip: -1, tile: [8, 3.6] });
  const bench = (path, d, y, o) => { sweep(path, i => { const D = d(i), Y = y(i); return [[D - .5, Y + .9], [D - .5, Y + 1.3], [D + .8, Y + 1.3]]; }, benchMat, o); }, benchMat = mat('#2a6146'), rise = [];
  for (let r = 0; r < 19; r++) { const d = 3 + 75 * (r + .5) / 19, y = 12 + 34 * (r + .5) / 19; bench(bleach, () => d, () => y, { flip: -1 }); }
  // the upper bleachers in center, stepping up to the scoreboard behind a green band
  for (const [a0, a1, rows] of [[-16, -12.5, 5], [-12.5, -9, 8], [-9, 9, 12], [9, 12.5, 8], [12.5, 16, 5]]) {
    const path = wallPath(Math.round((a1 - a0) * 2), a0, a1), N = norm(path, -1), o = { flip: -1 }, D = 30 + rows * 3.5, Y = 32 + rows * 1.75, side = [[30, 23], [30, 32], [D, Y], [D, 23]]; rise.push([path, rows]);
    sweep(path, steps([30, 32], [D, Y], rows), deck, { ...o, tile: [8, 3.6] }); sweep(path, [[D, 20], [D, Y + 3], [D - .6, Y + 3], [D - .6, Y - 2]], steel, o); cap(path[0], N[0], side, steel); cap(path.at(-1), N.at(-1), side, steel);
    for (let r = 0; r < rows; r++) bench(path, () => 31.75 + r * 3.5, () => 32.9 + r * 1.75, o);
    if (rows < 12) for (const e of [0, 1]) if (e === (a0 < 0 ? 0 : 1)) { const j = e ? path.length - 1 : 0; for (let r = 1; r < rows; r += 2) add(box(6, 3.4, 6.4), steel, path[j][0] + N[j][0] * (32 + r * 3.5), 34 + r * 1.75, path[j][1] + N[j][1] * (32 + r * 3.5), Math.atan2(N[j][0], N[j][1])); }
  }
  { const path = wallPath(48, -16, 16), len = along(path, 29.6, -1).len + .5, band = pic(2048, 64, (g, w, h) => { g.fillStyle = GREEN; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 40px Overpass'; g.textAlign = 'center'; g.textBaseline = 'middle'; [['slavetomints.com', .11], ['Recipes', .29], ['The wikis', .71], ['Go Cubs', .89]].forEach(([x, u]) => g.fillText(x, w * u, h * .54)); }, 1), bandMat = mat('#fff', { map: band, emissiveMap: band, emissive: '#fff', emissiveIntensity: 0 }); glow.push([bandMat, .35]); sweep(path, [[29.6, 23], [29.6, 24.6]], steel, { flip: -1 }); sweep(path, [[29.6, 24.6], [29.6, 32.4]], bandMat, { flip: -1, tile: [len, 7.8] }); sweep(path, [[29.6, 32.4], [30.4, 32.4]], steel, { flip: -1 }); }
  const outer = pic(512, 552, (g, w, h) => { for (let y = 0; y < h; y += 7) for (let x = (y / 7 % 2) * -9; x < w; x += 18) { g.fillStyle = `hsl(${11 + rnd() * 5} 40% ${29 + rnd() * 9}%)`; g.fillRect(x, y, 17, 6); } g.fillStyle = GREEN; g.fillRect(0, 0, w, 46); g.fillRect(0, 250, w, 26); g.fillStyle = '#d9cfb8'; g.fillRect(0, 238, w, 12); for (let i = 0; i < 4; i++) { const x = 24 + i * 128; g.fillStyle = GREEN; g.fillRect(x, 84, 80, 132); g.fillStyle = '#26373b'; g.fillRect(x + 7, 91, 30, 118); g.fillRect(x + 43, 91, 30, 118); g.fillStyle = '#10201a'; g.fillRect(x - 6, 320, 92, 232); g.strokeStyle = '#2c6b4b'; g.lineWidth = 4; for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(x - 6 + k * 15.3, 320); g.lineTo(x - 6 + k * 15.3, 552); g.stroke(); } } }, 1), outMat = mat('#fff', { map: outer });
  sweep(bleach, [[78, 0], [78, 50]], outMat, { flip: -1, tile: [46, 50] }); sweep(bleach, [[78, 50], [77, 50], [77, 45]], steel, { flip: -1 });
  { const wire = pic(64, 64, (g, w) => { g.clearRect(0, 0, w, w); g.strokeStyle = '#2c6b4b'; g.lineWidth = 6; g.strokeRect(0, 0, w, w); }, 1); sweep(fence, [[0, 11.4], [-3.6, 13.6]], mat('#fff', { map: wire, transparent: true, alphaTest: .3 }), { flip: -1, tile: [1.6, 1.6] }).castShadow = false; }
  const concrete = mat('#b9b4a4'), corners = [];
  for (const m of [-1, 1]) { // the wedge between the grandstand and the bleachers, down each line
    const i0 = m < 0 ? 0 : stand.length - 1, b0 = m < 0 ? 0 : bleach.length - 1, a = stand[i0], b = bleach[b0], nA = norm(stand)[i0], nB = norm(bleach, -1)[b0], ang = Math.atan2(nA[1], nA[0]), turn = ((Math.atan2(nB[1], nB[0]) - ang + 3 * Math.PI) % (2 * Math.PI)) - Math.PI, n = 14, mix = (p, q, u) => p + (q - p) * u;
    const path = Array.from({ length: n + 1 }, (_, i) => [mix(a[0], b[0], i / n), mix(a[1], b[1], i / n)]), normals = path.map((_, i) => [Math.cos(ang + turn * i / n), Math.sin(ang + turn * i / n)]), far = i => mix(150, 78, Math.min(1, i / n * 1.25)), o = { normals };
    sweep(path, [[0, 0], [0, 11.5]], brick, o); sweep(path, i => [[0, 11.5], [mix(95, 78, i / n), mix(40, 46, i / n)]].reduce((a, b) => steps(a, b, 18)), deck, { ...o, tile: [8, 3.6] }); for (let r = 0; r < 18; r++) bench(path, i => mix(95, 78, i / n) * (r + .5) / 18, i => 11.5 + (mix(40, 46, i / n) - 11.5) * (r + .5) / 18, o); sweep(path, i => [[mix(95, 78, i / n), mix(40, 46, i / n)], [far(i), 46]], concrete, o); sweep(path, i => [[far(i), 0], [far(i), 50]], outMat, { ...o, tile: [46, 50] }); sweep(path, i => [[far(i), 50], [far(i) - 1, 50], [far(i) - 1, 45]], steel, o);
    cap(a, nA, [[0, 0], [0, 4], [95, 40], ...UP, [150, 119], [150, 0]], concrete); cap(a, nA, [[48, 119], [48, 123], [152, 128], [152, 119]], steel); corners.push({ path, normals });
    for (const [d, h] of [[60, 121], [105, 121], [149, 121]]) add(box(3, h, 3), steel, a[0] + nA[0] * d, h / 2, a[1] + nA[1] * d);
    for (let y = 58; y < 112; y += 18) { const g = add(box(80, 1.4, 1.4), steel, a[0] + nA[0] * 111, y + 9, a[1] + nA[1] * 111, Math.atan2(-nA[1], nA[0])); g.rotateZ((y / 18 | 0) % 2 ? .22 : -.22); }
  }
  // video boards
  const screens = [-1, 1].map(m => { const th = m * .47, r = m < 0 ? 452 : 446, w = m < 0 ? 96 : 66, h = m < 0 ? 42 : 30, x = r * Math.sin(th), z = -r * Math.cos(th), k = pic(1024, Math.round(1024 * h / w), () => 0); const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = -th; scene.add(g); add(box(w + 5, h + 5, 6), steel, 0, 72, 0, 0, g); add(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: k }), 0, 72, 3.2, 0, g).castShadow = false; for (const q of [-.35, .35]) add(box(3, 52, 3), steel, q * w, 26, 0, 0, g); return (top, big, low) => { const c = k.g, W = c.canvas.width, H = c.canvas.height; c.fillStyle = '#0b1430'; c.fillRect(0, 0, W, H); c.fillStyle = '#0e3386'; c.fillRect(0, 0, W, H * .24); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = `800 ${H * .15}px Overpass`; c.fillText(top, W / 2, H * .135, W * .94); c.fillStyle = '#ffd84a'; c.font = `900 ${H * .3}px Overpass`; c.fillText(big, W / 2, H * .53, W * .94); c.fillStyle = '#dfe7ff'; c.font = `700 ${H * .13}px Overpass`; c.fillText(low, W / 2, H * .84, W * .94); k.needsUpdate = true; }; });
  screens[0]('Welcome in', 'Go Cubs', 'Clark and Addison'); screens[1]('Hey hey', '1060', 'W. Addison'); sweep(wallPath(20, -6.6, 6.6), [[3, 12.4], [3, 16], [6, 16], [29.5, 26]], mat('#1c4a2c'), { flip: -1 });
  const BZ = -478, boardTex = pic(2048, 860, g => drawBoard(g)); add(box(150, 63, 9), steel, 0, 91, BZ); add(new T.PlaneGeometry(148, 62), new T.MeshLambertMaterial({ map: boardTex, emissive: '#fff', emissiveMap: boardTex, emissiveIntensity: .12 }), 0, 91, BZ + 4.7).castShadow = false; glow.push([scene.children.at(-1).material, .4, .12]);
  const clockTex = pic(256, 256, drawClock); const dial = add(new T.CircleGeometry(11, 40), new T.MeshBasicMaterial({ map: clockTex, transparent: true }), 0, 134, BZ + 5); dial.castShadow = false;
  const strip = pic(1024, 96, g => 0), led = t => { const g = strip.g; g.fillStyle = '#0c0f12'; g.fillRect(0, 0, 1024, 96); g.fillStyle = '#ffb52e'; g.font = '700 62px Overpass'; g.textAlign = 'center'; g.fillText(t.toUpperCase(), 512, 71, 980); strip.needsUpdate = true; }; add(new T.PlaneGeometry(66, 6.2), new T.MeshBasicMaterial({ map: strip }), 0, 28.5, -425.6); led('Welcome in'); { const m = new T.MeshBasicMaterial({ map: strip }); strip.wrapS = T.RepeatWrapping; for (const m2 of [-1, 1]) { const part = stand.filter(([x]) => x * m2 > 135); sweep(part, [[57.7, 46.4], [57.7, 51.4]], m, { tile: [-53.3, 5], normals: part.map(p => norm(stand)[stand.indexOf(p)]) }).castShadow = false; } }
  for (const x of [-66, -34, 34, 66]) add(box(3, 60, 3), steel, x, 32, BZ);

  /* flags, foul poles, lights */
  const waving = [], flag = (text, bg, fg, x, y, z, w = 13, h = 8, ry = 0) => { const g = new T.PlaneGeometry(w, h, 8, 1).translate(-w / 2, 0, 0), m = add(g, mat('#fff', { map: pic(160, 100, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = fg; c.font = '900 74px Overpass'; c.textAlign = 'center'; c.fillText(text, W / 2, 78, 150); }) }), x, y, z, ry); m.castShadow = false; waving.push([m, x * .02 + y * .05]); return m; };
  const mast = (x, y, z, h) => add(new T.CylinderGeometry(.35, .45, h, 6), mat('#dfe3e6'), x, y + h / 2, z);
  const result = $('result'); let resultFlag;
  // the scoreboard mast, sized from a photo: West on the left, Central on the pole, East on the right, first place on top
  const LINES = [[203, -27], [205, -4], [204, 19]]; mast(-4, 122, BZ - 1, 56); add(box(47, .7, .7), mat('#dfe3e6'), -4, 174, BZ); for (const x of [-27, 19]) add(new T.CylinderGeometry(.12, .12, 30, 4), mat('#dfe3e6'), x, 159, BZ).castShadow = false;
  const pennant = (name, bg, fg, x, y) => { const w = 7.6, h = 4.3, g = new T.PlaneGeometry(w, h, 8, 1).translate(-w / 2, 0, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const far = -p.getX(i) / w; p.setY(i, p.getY(i) * (1 - far * .55) - far * 1.1); } const m = add(g, mat('#fff', { map: pic(256, 144, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = fg; c.font = '900 74px Overpass'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(name.toUpperCase(), W - 12, H * .54, W - 40); }) }), x, y, BZ + .6); m.castShadow = false; waving.push([m, x * .02 + y * .05]); };
  standings().then(({ r }) => LINES.forEach(([id, x]) => r.find(d => d.division.id === id)?.teamRecords.forEach((q, i) => pennant(nick(q), ...(HUE[q.team.id] ?? ['#444', '#fff']), x, 171 - i * 5.8)))).catch(e => console.warn('No standings for the flags', e));
  // the stepped top of the board and the hump the clock sits on
  add(box(101, 3, 9), steel, 0, 123.6, BZ); add(new T.CylinderGeometry(14, 14, 8, 32, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), steel, 0, 124, BZ);
  for (const m of [-1, 1]) { const x = m * 250; add(new T.CylinderGeometry(.9, .9, 92, 8), mat('#ffd21f'), x, 46, -250); (m < 0 ? ['14', '10', '31'] : ['26', '23', '31', '42']).forEach((t, i) => flag(t, '#f7f5ee', '#0e3386', x, 86 - i * 10, -250, 12, 8)); }
  for (const m of [-1, 1]) add(new T.PlaneGeometry(4, 26), new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, map: pic(80, 520, (g, w) => { g.fillStyle = '#ffd21f'; g.font = '900 74px Overpass'; g.textAlign = 'center'; [...'HEYHEY'].forEach((c, i) => g.fillText(c, w / 2, 72 + i * 82)); }) }), m * 250 - m * 3, 30, -249.5).castShadow = false;
  const rim = along(stand, 150); for (let s = 12; s < rim.len; s += 58) { const [x, z, a] = rim.at(s); if (Math.abs(x) < 30) continue; mast(x, 120, z, 26); flag(pick(['W', 'C', '']), pick(['#f7f5ee', '#0e3386', '#c8202b']), '#8fa6d8', x, 141, z, 10, 6); }
  const lampTex = pic(256, 80, (g, w, h) => { g.fillStyle = '#39423d'; g.fillRect(0, 0, w, h); g.fillStyle = '#f7fbff'; for (let x = 10; x < w; x += 20) for (let y = 11; y < h; y += 20) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } }), lampMat = new T.MeshLambertMaterial({ map: lampTex, emissiveMap: lampTex, emissive: '#fff', emissiveIntensity: .1, side: T.DoubleSide }); glow.push([lampMat, 2.2, .1]);
  const top = along(stand, 84); for (const f of [.13, .24, .35, .65, .76, .87]) { const [x, z, a] = top.at(top.len * f); add(new T.PlaneGeometry(64, 20), lampMat, x, 166, z, a + Math.PI).castShadow = false; for (const k of [-26, 0, 26]) add(box(1.2, 44, 1.2), mat('#dfe3e6'), x + Math.cos(a) * k, 146, z - Math.sin(a) * k); }

  /* people */
  const chairs = [], folk = [], walkers = [], shirt = () => pick(['#1b3f8f', '#1b3f8f', '#2a56b0', '#f3f1ea', '#f3f1ea', '#c8202b', '#8fb3e6', '#3c3f47', '#d9c9a5']), sit = (path, flip, p0, p1, rows, no) => { for (let r = 0; r < rows; r++) { const t = (r + .5) / rows, d = p0[0] + (p1[0] - p0[0]) * t, y = p0[1] + (p1[1] - p0[1]) * t, w = along(path, d, flip); for (let s = 1; s < w.len; s += small ? 5.4 : 3.1) { if ((s % 46) < 3.4) continue; const [x, z, a] = w.at(s); if (no?.(x, d)) continue; if (flip > 0) chairs.push([x, y, z, a + Math.PI]); if (rnd() > .28) folk.push([x, y, z, a + Math.PI]); } } };
  sit(stand, 1, [0, 4], [95, 40], 25, (x, d) => Math.abs(x) < 11 && d > 34); sit(stand, 1, UP[1], UP[2], 22, (x, d) => Math.abs(x) < 60 && d > 128); sit(bleach, -1, [3, 12], [78, 46], 19, (x, d) => d > 27 ? Math.abs(x) / (400 + d) < .29 : eye(x)); for (const [path, rows] of rise) sit(path, -1, [30, 32], [30 + rows * 3.5, 32 + rows * 1.75], rows);
  for (const { path, normals } of corners) for (let r = 0; r < 18; r++) for (let i = 0, k = path.length - 1; i < k; i += 3.2 * k / (6 + r * 7)) { if (rnd() < .4) continue; const j = Math.min(k, Math.round(i)), [nx, nz] = normals[j], u = j / k, d = (95 - 17 * u) * (r + .5) / 18; folk.push([path[j][0] + nx * d, 11.5 + (28.5 + 6 * u) * (r + .5) / 18, path[j][1] + nz * d, Math.atan2(-nx, -nz)]); }
  for (let i = 0; i < (small ? 60 : 130); i++) { const x = (rnd() - .5) * 300; if (Math.abs(x) > 11) walkers.push([x, 0, 222 + rnd() ** 1.5 * 52, rnd() * 6]); }
  const roofFans = [], town = buildTown({ scene, add, mat, box, pic, glow, rnd, pick, steel, small, walkers, shine: roofFans }); folk.push(...roofFans);
  // everyone gets clothes, a face and a pose. Far away people use fewer triangles.
  function crowd(list, poses, fine) {
    const out = new T.Group(); scene.add(out); const kits = poses.map(() => []); list.forEach(f => kits[rnd() * poses.length | 0].push(f));
    poses.forEach((pose, n) => { const L = kits[n]; if (!L.length) return; const looks = L.map(() => ({ shirt: shirt(), pants: pick(['#2f3a4c', '#3f4a5c', '#8a7c62', '#23262b', '#55606e']), skin: pick(SKIN), hair: pick(HAIR), cap: rnd() < .62 ? pick(['#123a8f', '#123a8f', '#17367c', '#c8202b', '#e9e6dc']) : null, shoe: '#e6e3da', tall: .9 + rnd() * .16 }));
      for (const [role, geo] of Object.entries(figure(pose, fine))) { if (pose === 'cheer') geo.translate(0, 0, 1); if (!fine && role === 'shoe') continue; const im = new T.InstancedMesh(geo, mat('#fff', { side: T.FrontSide }), L.length); L.forEach(([x, y, z, a], i) => { const w = looks[i], hide = role === 'cap' && !w.cap; o.position.set(x, y, z); o.rotation.set(0, a + (i % 7 - 3) * .05, 0); o.scale.setScalar(hide ? 0 : w.tall); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, col.set(w[role] ?? '#fff')); }); im.receiveShadow = fine; im.castShadow = !!fine; out.add(im); } });
    return out;
  }
  { const pan = box(2.3, .25, 1.5).translate(0, 1.2, .1), back = box(2.3, 2, .2).rotateX(-.12).translate(0, 2.2, -.75), im = new T.InstancedMesh(merge([pan, back]), mat('#1f6b45', { side: T.FrontSide }), chairs.length); chairs.forEach(([x, y, z, a], i) => { o.position.set(x, y, z); o.rotation.set(0, a, 0); o.scale.setScalar(1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.receiveShadow = true; chairs.mesh = im; }
  const near = f => Math.hypot(f[0], f[1] - 78, f[2] - 104) < (small ? 55 : 75), seated = new T.Group(); scene.add(seated); seated.add(chairs.mesh, crowd(folk.filter(near), ['sit', 'sit', 'sit', 'cheer'], 1), crowd(folk.filter(f => !near(f)), ['sit', 'sit', 'cheer'], 0)); const outside = crowd(walkers, ['stand', 'walk', 'walk'], 1);
  const player = (pose, x, z, home, ry = 0, up = scene, y = 0, size = 1.35) => { const g = new T.Group(), body = home === 'ump' ? '#23272e' : home ? '#f7f6f1' : '#a9adb2', wear = { shirt: body, pants: home === 'ump' ? '#4a4f57' : body, skin: pick(SKIN), hair: pick(HAIR), cap: home === 'ump' ? '#15181c' : home ? '#123a8f' : '#5a3b22', shoe: home ? '#123a8f' : '#2a2320', gear: pose === 'bat' ? '#c79a5e' : '#7a4a26' }; g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(size); up.add(g); for (const [k, geo] of Object.entries(figure(pose, 2))) add(geo, mat(wear[k], { side: T.FrontSide }), 0, 0, 0, 0, g); return g; };
  const plate = (x, z) => Math.atan2(-x, -z); player('pitch', 0, -60, true, 0, scene, .8); [[66, -86], [34, -138], [-34, -138], [-66, -86], [-155, -240], [0, -300], [155, -240]].forEach(([x, z]) => player('ready', x, z, true, plate(x, z)));
  player('squat', 0, 6.5, true, Math.PI); player('ump', .6, 11.5, 'ump', Math.PI); player('bat', -3.6, .4, false, 1.9); player('stand', -84, -62, false, .9); player('stand', 84, -62, false, -.9);

  /* dugouts, sunk against the front row */
  for (const { m, path, N } of pits) {
    const o = { normals: N }, wood = mat('#8a5f38'), dark = mat('#3c4a43'), F = -3.6; sweep(path, [[-10.4, F], [0, F]], mat('#6d675c'), o); sweep(path, [[-10.4, F], [-10.4, .05]], concrete, o); sweep(path, [[0, F], [0, 4.4]], dark, o); sweep(path, [[-10.4, F + 1.3], [-8.6, F + 1.3], [-8.6, F]], concrete, o);
    const words = pic(2048, 48, (g, w, h) => { g.fillStyle = m < 0 ? '#123a8f' : '#1f5238'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '900 38px Overpass'; g.textAlign = 'center'; g.textBaseline = 'middle'; const t = m < 0 ? 'CHICAGO CUBS' : 'VISITORS'; for (const u of [.2, .5, .8]) g.fillText(t, w * u, h * .56); }, 1), len = path.slice(1).reduce((q, p, i) => q + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
    sweep(path, [[1, 4.5], [-11.4, 4.2]], mat('#2a6146'), o); sweep(path, [[1, 5.1], [-11.4, 4.8]], mat('#2a6146'), o); sweep(path, [[-11.4, 3.7], [-11.4, 5.3]], mat('#fff', { map: words }), { ...o, tile: [-len, 1.6] });
    sweep(path, [[-3.4, F + 1.5], [-1.4, F + 1.5], [-1.2, F + 3.2]], wood, o); for (const y of [1, 2, 3]) sweep(path, [[-10.6, y], [-10.6, y + .16]], steel, o).castShadow = false;
    path.forEach(([x, z], i) => { const put = (d, h, y, w) => add(box(w, h, w), steel, x + N[i][0] * d, y, z + N[i][1] * d); if (i % 2 === 0) put(-10.6, 3.2, 1.6, .22); if (i % 4 === 0) put(-10.2, 8, .3, .5); }); for (const i of [0, path.length - 1]) cap(path[i], N[i], [[-10.4, F], [-10.4, 0], [-1, 4.4], [0, 4.4], [0, F]], dark);
    for (let i = 1; i < path.length - 1; i++) { const lean = i % 4 === 2, d = lean ? -8.9 : -2.7, [nx, nz] = N[i]; if (rnd() < .2) continue; player(lean ? 'stand' : 'sit', path[i][0] + nx * d, path[i][1] + nz * d, m < 0, Math.atan2(-nx, -nz), scene, lean ? F + 1.3 : F - .1, 1.05); }
  }

  /* the neighborhood */
  const flats = pic(256, 256, (g, w, h) => { g.fillStyle = '#b9a58f'; g.fillRect(0, 0, w, h); g.fillStyle = '#33424d'; for (let y = 20; y < h; y += 80) for (let x = 14; x < w; x += 62) g.fillRect(x, y, 34, 46); g.fillStyle = '#d8ccb6'; for (let y = 72; y < h; y += 80) g.fillRect(0, y, w, 6); }, 1), flatsLit = pic(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let y = 20; y < h; y += 80) for (let x = 14; x < w; x += 62) { if (rnd() < .5) { g.fillStyle = pick(['#ffcf87', '#ffe2b0', '#ffb861']); g.fillRect(x, y, 34, 46); } } }, 1);
  const tower = (color, rx, ry) => { const c = t => { const k = t.clone(); k.repeat.set(rx, ry); k.needsUpdate = true; return k; }, m = mat(color, { map: c(flats), emissiveMap: c(flatsLit), emissive: '#fff', emissiveIntensity: 0 }); glow.push([m, .8]); return m; };
  const highs = ['#e8e4da', '#b9c6cf', '#c98f73', '#9fb0ba'].map(c => tower(c, 4, 12));
  for (let i = 0; i < 46; i++) { const a = (rnd() - .5) * 2.1, r = 1080 + rnd() * 1500, h = 90 + rnd() ** 2 * 420, b = add(box(70 + rnd() * 70, h, 80), pick(highs), r * Math.sin(a), h / 2, -r * Math.cos(a), rnd()); b.castShadow = false; }

  /* day game or night game, by the sun in Chicago unless you say otherwise */
  const hour = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }).format(new Date()), mo = new Date().getMonth(), dusk = [17, 17, 19, 20, 20, 21, 20, 20, 19, 18, 16, 16][mo]; let night;
  function light(n) {
    night = n; const u = sky.material.uniforms, set = (k, c) => u[k].value.set(c); if (n) { set('a', '#070a1f'); set('b', '#2a1a52'); set('c', '#8a3a6e'); } else { set('a', '#1f63c4'); set('b', '#5fa6ea'); set('c', '#d4e8f5'); } u.stars.value = n ? 1 : 0;
    hemi.color.set(n ? '#aab4ff' : '#dcecff'); hemi.groundColor.set(n ? '#3b3350' : '#7d8a66'); hemi.intensity = n ? 1.15 : 1.7; sun.color.set(n ? '#f1f4ff' : '#fff2d8'); sun.intensity = n ? 1.7 : 2.6; sun.position.set(...(n ? [120, 620, 260] : [-420, 640, 520])); scene.fog = new T.Fog(n ? '#3a2450' : '#c5dcec', 900, 3400);
    glow.forEach(([m, on, off = 0]) => m.emissiveIntensity = n ? on : off); gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; $('light').textContent = n ? 'Play a day game' : 'Play a night game'; document.body.classList.toggle('night', n);
  }
  const saved = localStorage.getItem('light'); light(saved ? saved === 'night' : hour < 6 || hour >= dusk); $('light').onclick = () => { light(!night); localStorage.setItem('light', night ? 'night' : 'day'); };

  /* the walk */
  const tall = innerWidth / innerHeight < .8, stops = [[0, tall ? [-34, 14, 372] : [34, 17, 366], [tall ? 0 : -14, tall ? 46 : 47, 214]], [.16, [14, 11, 296], [0, 46, 214]], [.3, [0, 9, 246], [0, 15, 200]], [.42, [0, 15, 186], [0, 22, 120]], [.54, [0, 26.5, 124], [0, 27, 0]], [.7, [0, 40, 92], [0, 24, -200]], [1, [0, 78, 104], [0, tall ? 52 : 50, -260]]];
  const P = new T.CatmullRomCurve3(stops.map(s => V(...s[1])), false, 'centripetal'), L = new T.CatmullRomCurve3(stops.map(s => V(...s[2])), false, 'centripetal'), look = V(0, 0, 0), aim = { x: 0, y: 0 }, lean = { x: 0, y: 0 }; let want = 0, now = 0, trip = null;
  const curve = p => { let i = 1; while (i < stops.length - 1 && stops[i][0] < p) i++; const a = stops[i - 1][0], b = stops[i][0]; return (i - 1 + (p - a) / (b - a)) / (stops.length - 1); };
  const pins = [...document.querySelectorAll('.pin')].map(a => ({ a, at: V(...a.dataset.at.split(',').map(Number)) })), v = V(0, 0, 0);
  const measure = () => { const r = walk.getBoundingClientRect(); want = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))); };
  function size() { const w = stage.clientWidth, h = stage.clientHeight; gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < .8 ? 74 : 58; cam.updateProjectionMatrix(); measure(); }
  addEventListener('scroll', measure, { passive: true }); addEventListener('resize', size); size(); now = want;
  stage.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { aim.x = e.clientX / innerWidth - .5; aim.y = e.clientY / innerHeight - .5; } });
  $('go').onclick = () => { const a = scrollY, b = walk.offsetTop + walk.offsetHeight - innerHeight, t0 = performance.now(), ms = calm ? 1 : 7500; let stop = false; const quit = () => stop = true; ['wheel', 'touchstart', 'keydown'].forEach(k => addEventListener(k, quit, { once: true, passive: true })); (function f(t) { const u = Math.min(1, Math.max(0, (t - t0) / ms)); scrollTo({ top: a + (b - a) * (u * u * (3 - 2 * u)), behavior: 'instant' }); if (u < 1 && !stop) requestAnimationFrame(f); })(t0); };
  pins.forEach(({ a, at }) => a.addEventListener('click', e => { if (calm || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); trip = { at, t: 0, from: cam.position.clone(), look: look.clone(), href: a.href }; stage.classList.add('off'); }));
  addEventListener('pageshow', e => { if (e.persisted) { trip = null; stage.classList.remove('off'); } });
  const spots = { gallagher: () => { const [x, z] = place('clark', -34, 262), [lx, lz] = place('clark', 230, 292); return [V(x, 15, z), V(lx, 19, lz)]; }, air: s => { const a = .35 + (calm ? 0 : s * .07); return [V(Math.sin(a) * 640, tall ? 640 : 430, -130 + Math.cos(a) * 640), V(0, 0, -120)]; } }; let spot = null, away = 0, clock = 0;
  const detour = name => { spot = spot === name ? null : name; if (spot) { detour.last = spot; clock = 0; } stage.classList.toggle('detour', !!spot); document.querySelectorAll('[data-spot]').forEach(b => b.setAttribute('aria-pressed', b.dataset.spot === spot)); };
  document.querySelectorAll('[data-spot]').forEach(b => b.onclick = () => detour(b.dataset.spot)); $('back').onclick = () => detour(null); addEventListener('scroll', () => spot && detour(null), { passive: true });
  let was = performance.now(), slow = 0, ticks = 0; // drops the resolution a notch if frames are slow
  function frame(t) {
    const gap = t - was, dt = Math.min(.05, gap / 1000); was = t; if (gap < 400) { slow += gap; if (++ticks === 50) { if (slow / 50 > 26 && gl.getPixelRatio() > .75) gl.setPixelRatio(Math.max(.75, gl.getPixelRatio() * .75)); slow = ticks = 0; } } now += (want - now) * (calm ? 1 : 1 - Math.exp(-dt * 7)); if (Math.abs(want - now) < 1e-4) now = want; lean.x += (aim.x - lean.x) * dt * 3; lean.y += (aim.y - lean.y) * dt * 3;
    const u = curve(now); P.getPoint(u, cam.position); L.getPoint(u, look); const loose = calm ? 0 : now > .55 ? 1 : now < .25 ? .35 : .1; look.x += lean.x * 130 * loose; look.y -= lean.y * 50 * loose;
    clock += dt; away += ((spot ? 1 : 0) - away) * (calm ? 1 : 1 - Math.exp(-dt * 3.2)); if (!spot && away < .002) away = 0; if (away) { const [p, l] = spots[detour.last](clock), k = away; l.x += lean.x * 90; l.y -= lean.y * 30; cam.position.lerp(p, k); cam.position.y += Math.sin(k * Math.PI) * (detour.last === 'gallagher' ? 10 : 60); look.lerp(l, k); } if (!calm) town.tick(t / 1000);
    if (trip) { trip.t = Math.min(1, trip.t + Math.min(gap, 400) / 1100); const k = trip.t ** 2 * (3 - 2 * trip.t); cam.position.lerpVectors(trip.from, trip.at, k * .72); look.lerpVectors(trip.look, trip.at, Math.min(1, k * 2)); if (trip.t === 1) { const h = trip.href; trip.t = .999; if (!trip.gone) location.href = h; trip.gone = true; } }
    cam.lookAt(look); if (!calm) waving.forEach(([m, s]) => { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(t * .005 + s + x * .5) * x * .13); } p.needsUpdate = true; });
    const street = now < .3, up = away > .01 && detour.last === 'air'; ivy.visible = seated.visible = !street || up; outside.visible = now < .5 || up; if (street && long && !calm) ledMat.map.offset.x = (ledMat.map.offset.x + dt * 9 / LED.w * ledMat.map.repeat.x) % 1;
    const inside = now > .8 && !trip && !spot && away < .1; stage.classList.toggle('inside', inside); stage.classList.toggle('street', now < .1 && !spot); if (inside) pins.forEach(({ a, at }) => { v.copy(at).project(cam); const half = (a.wide ??= a.offsetWidth) / 2 + 12; a.style.transform = `translate(${Math.max(half, Math.min(stage.clientWidth - half, (v.x + 1) / 2 * stage.clientWidth)).toFixed(1)}px,${((1 - v.y) / 2 * stage.clientHeight).toFixed(1)}px) translate(-50%,-100%)`; });
    gl.render(scene, cam); if (!frame.off) requestAnimationFrame(frame);
  }
  new IntersectionObserver(([e]) => { const off = !e.isIntersecting; if (frame.off && !off) { frame.off = false; was = performance.now(); requestAnimationFrame(frame); } frame.off = off; }).observe(stage);
  const setSign = () => { const text = custom ?? message; if (text === shown) return; shown = text; const d = drawLed(text), m = new T.CanvasTexture(d.canvas); m.colorSpace = T.SRGBColorSpace; m.anisotropy = 8; m.wrapS = T.RepeatWrapping; m.repeat.x = d.share; long = d.long; ledMat.map?.dispose(); ledMat.map = m; ledMat.needsUpdate = true; }; setSign();
  $('write').addEventListener('input', e => { custom = e.target.value.trim() || null; setSign(); }); $('writer').addEventListener('submit', e => { e.preventDefault(); $('write').blur(); });
  frame.off = false; requestAnimationFrame(frame); document.body.classList.add('ready'); setInterval(() => { drawClock(clockTex.g); clockTex.needsUpdate = true; }, 30000);

  async function refresh() {
    try {
      const s = await season(), games = await slate(s.show), g = cubsGame(games); message = headline(s); if (!custom) setSign(); drawBoard(boardTex.g, games, g); boardTex.needsUpdate = true; led(message); roofFans.screen(message); const n = s.next[0]; if (n) screens[1](live(n) ? 'Now' : 'Next game', message.split(',')[0], message.split(', ').slice(1).join(', '));
      if (g) { const [a, b] = sides(g); screens[0](status(g), `Cubs ${a.score ?? 0}  ${foe(g)} ${b.score ?? 0}`, g.venue?.name ?? ''); result.textContent = live(g) ? `Live: ${message}` : g.status.abstractGameState === 'Final' ? `Last game: ${tied(g) ? 'tied' : won(g) ? 'beat' : 'lost to'} the ${foe(g)}, ${a.score} to ${b.score}` : `Today against the ${foe(g)}, ${status(g)}`; if (g.status.abstractGameState === 'Final' && !tied(g) && !resultFlag) { mast(-116, 30, -446, 58); resultFlag = flag(won(g) ? 'W' : 'L', won(g) ? '#f7f5ee' : '#0e3386', won(g) ? '#0e3386' : '#f7f5ee', -116, 83, -446, 13, 8); } }
      if (s.on || games.some(live)) setTimeout(refresh, 30000);
    } catch { result.textContent = 'The score feed is not answering.'; }
  }
  refresh();
}
