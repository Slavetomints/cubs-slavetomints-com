// People, built from joints. Every pose is a list of limbs sorted by what they are wearing, so one shape can be dressed many ways.
import * as T from './vendor/three.module.min.js';
const Y = new T.Vector3(0, 1, 0);
export function merge(list) { const pos = [], nor = []; for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return g; }
// joints: hip and neck are [y, z]; the rest are [x, y, z] for right then left. Facing +z, 6 feet tall.
const POSES = {
  stand: { hip: [3.05, 0], neck: [4.95, .02], knee: [[.42, 1.65, .08], [-.42, 1.65, .08]], foot: [[.46, .15, 0], [-.46, .15, 0]], elbow: [[1.02, 3.85, -.05], [-1.02, 3.85, -.05]], hand: [[.98, 2.95, .3], [-.98, 2.95, .3]] },
  walk: { hip: [3, 0], neck: [4.9, .12], knee: [[.36, 1.75, .55], [-.36, 1.6, .02]], foot: [[.38, .2, .85], [-.38, .35, -.95]], elbow: [[.98, 3.9, -.35], [-.98, 3.9, .3]], hand: [[.9, 3.05, -.45], [-.85, 3.2, .85]] },
  sit: { hip: [1.6, 0], neck: [3.5, .05], knee: [[.42, 1.65, 1.35], [-.42, 1.65, 1.35]], foot: [[.42, .15, 1.45], [-.42, .15, 1.45]], elbow: [[.98, 2.4, .3], [-.98, 2.4, .3]], hand: [[.45, 1.95, 1.05], [-.45, 1.95, 1.05]] },
  cheer: { hip: [3.05, 0], neck: [4.95, 0], knee: [[.42, 1.65, .08], [-.42, 1.65, .08]], foot: [[.46, .15, 0], [-.46, .15, 0]], elbow: [[1.1, 5.35, .1], [-1.1, 5.35, .1]], hand: [[.95, 6.5, .2], [-.95, 6.5, .2]] },
  ready: { hip: [2.35, -.55], neck: [3.95, .35], knee: [[.95, 1.45, .3], [-.95, 1.45, .3]], foot: [[1.15, .15, -.15], [-1.15, .15, -.15]], elbow: [[.95, 2.8, .5], [-.95, 2.8, .5]], hand: [[.55, 1.95, 1.15], [-.55, 1.95, 1.15]], glove: 1 },
  pitch: { hip: [2.95, 0], neck: [4.8, .15], knee: [[.3, 1.6, 0], [-.35, 3.1, 1.05]], foot: [[.35, .15, 0], [-.4, 1.75, 1]], elbow: [[.95, 3.75, .3], [-.95, 3.75, .35]], hand: [[.15, 3.85, .95], [-.15, 3.85, 1.05]], glove: 1 },
  bat: { hip: [2.65, -.15], neck: [4.45, .12], knee: [[.85, 1.5, .25], [-.85, 1.5, .25]], foot: [[1.1, .15, 0], [-1.1, .15, 0]], elbow: [[1.2, 4.1, .3], [-.15, 3.85, .95]], hand: [[.98, 4.55, .55], [.85, 4.4, .65]], bat: 1, helmet: 1 },
  squat: { hip: [1.15, -.35], neck: [2.95, .1], knee: [[1, 1.45, .75], [-1, 1.45, .75]], foot: [[.85, .15, .15], [-.85, .15, .15]], elbow: [[.9, 1.95, .55], [-.75, 2.05, .7]], hand: [[.7, 1.35, .85], [-.2, 2.05, 1.5]], glove: 1, helmet: 1 },
  ump: { hip: [2.3, -.6], neck: [3.95, .4], knee: [[.85, 1.45, .2], [-.85, 1.45, .2]], foot: [[1, .15, -.2], [-1, .15, -.2]], elbow: [[1.1, 2.75, .45], [-1.1, 2.75, .45]], hand: [[.85, 1.75, .45], [-.85, 1.75, .45]], helmet: 1 },
};
export function figure(name, fine = 1) {
  const p = POSES[name], bag = { shirt: [], pants: [], skin: [], cap: [], shoe: [], gear: [], hair: [] }, seg = [4, 6, 9][fine], far = !fine, V = a => new T.Vector3(...a);
  const limb = (role, a, b, r0, r1, flat = 1) => { const A = V(a), B = V(b), d = B.clone().sub(A), g = new T.CylinderGeometry(r1, r0, d.length(), seg, 1, !fine); g.scale(1, 1, flat); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y, d.normalize())); g.translate(...A.add(B).multiplyScalar(.5).toArray()); bag[role].push(g); };
  const ball = (role, c, r, s = [1, 1, 1]) => { const g = new T.SphereGeometry(r, seg, [3, 4, 7][fine]); g.scale(...s); g.translate(...c); bag[role].push(g); };
  const [hy, hz] = p.hip, [ny, nz] = p.neck, sy = ny - .18, up = V([0, ny - hy, nz - hz]).normalize();
  if (!far) limb('pants', [0, hy - .22, hz], [0, hy + .3, hz + .05], .56, .56, .72); limb('shirt', [0, hy + .1, hz], [0, sy, nz], .55, .78, .62); if (!far) limb('shirt', [-.72, sy - .02, nz], [.72, sy - .02, nz], .27, .27); if (fine) for (const s of [-1, 1]) ball('shirt', [s * .76, sy - .04, nz], .3);
  for (const i of [0, 1]) { const s = i ? -1 : 1, sh = [s * .84, sy - .08, nz], hip = [s * .3, hy - .05, hz], e = p.elbow[i], h = p.hand[i], k = p.knee[i], f = p.foot[i];
    limb('shirt', sh, e, .26, .2); limb('skin', e, h, .16, .12); limb('pants', hip, k, .36, .25); limb('pants', k, f, .24, .16); if (!far) ball('shoe', [f[0], f[1], f[2] + .18], .2, [.95, .75, 1.75]); if (fine) { ball('skin', h, .17); ball('pants', k, .25); ball('shirt', e, .2); } }
  const head = [0, ny + .72 * up.y, nz + .72 * up.z + .06]; limb('skin', [0, ny - .3, nz], head, .24, .2); ball('skin', head, .43, [.88, 1.14, .98]); if (!far) ball('hair', [0, head[1] + .04, head[2] - .08], .44, [.92, 1.02, .92]);
  const top = new T.SphereGeometry(p.helmet ? .53 : .48, seg + 2, fine ? 4 : 2, 0, Math.PI * 2, 0, p.helmet ? 1.9 : 1.5); top.scale(.93, .95, 1.04); top.translate(0, head[1] + .1, head[2]); bag.cap.push(top); const brim = new T.CylinderGeometry(.4, .4, .06, seg + 2, 1, !fine); brim.scale(.95, 1, 1.05); brim.translate(0, head[1] + .17, head[2] + .36); bag.cap.push(brim);
  if (p.glove) ball('gear', [p.hand[1][0], p.hand[1][1], p.hand[1][2] + .12], .37, [1, 1.1, .7]);
  if (p.bat) { limb('gear', [.88, 4.35, .6], [1.05, 5.1, .35], .07, .08); limb('gear', [1.05, 5.1, .35], [1.55, 7.1, -.55], .08, .17); }
  return Object.fromEntries(Object.entries(bag).filter(([, l]) => l.length).map(([k, l]) => [k, merge(l)]));
}
export const SKIN = ['#f1cda8', '#e0ac82', '#c58a5f', '#9a6340', '#6e442c'], HAIR = ['#2a1c14', '#1a1412', '#5a3a22', '#8a6436', '#b9b2a8'];
