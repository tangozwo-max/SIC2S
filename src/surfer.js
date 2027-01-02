"use strict";
/* surfer.js - board mesh, jointed surfer (poses -> inverse kinematics -> one smooth body mesh per frame).
   Board space: +x = rider's left, +y = up through the deck, +z = towards the nose. Regular stance: left foot in front. */
const BOARD_L = 1.86;
/* colours: deck, stripe, thin stripe, rails, bottom */
/* two keels glassed onto a fish: long low wooden fins, foiled, standing a little outwards, no fin box but a round bead of resin and cloth where they grow out of the bottom. Painted in the shader (8: layers of wood, a clear edge of glass) */
function keels(v, B, BL, oz) {
  const K = B.keel, sh = B.sh, NS = 20, NC = 14, wat = z => { const t = z / (BL / 2); return (B.w) * (sh.t + (1 - sh.t) * Math.pow(Math.max(0, 1 - Math.pow(-t, 2)), .66)); }, rock = z => (sh.r2 || .045) * Math.pow(Math.max(-z / (BL / 2), 0), 2.2);
  for (const sd of [-1, 1]) {
    const zb = -BL / 2 + K.back, zf = zb + K.len, pt = (i, j, side) => { // i: 0 at the board .. 1 tip, j: 0 front edge .. 1 back edge
      const s = 1 - Math.pow(1 - clamp(i / NS, 0, 1), 1.7), c = clamp(j / NC, 0, 1), top = Math.pow(Math.max(0, 1 - Math.pow(s, 5)), .5), le = zf - K.len * (.70 * Math.pow(s, 1.22)), te = zb - K.len * (.10 * s) + K.len * .11 * Math.sin(Math.PI * Math.min(1, s * 1.05)), mid = lerp(le, te, .62), a = lerp(mid, le, top), b = lerp(mid, te, top), bead = Math.pow(Math.max(0, 1 - s / .17), 2), z = lerp(a, b, c) + bead * .014 * (1 - 2 * c),
        th = .0052 * (1 - .45 * s) * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, c * .98 + .01), .62)), .8) * (top * .9 + .1) + bead * .017 * Math.pow(Math.sin(Math.PI * clamp(c * .96 + .02, 0, 1)), .35), x0 = wat(zb + K.len * .5) - K.rail, toe = (z - zb) * -.045, d = K.h * s;
      return [[sd * (x0 + toe + d * .09 + side * th), rock(z) + .007 - d, z + oz], s, c]; };
    const nrm = (i, j, side) => { const a = pt(Math.max(0, i - .5), j, side)[0], b = pt(Math.min(NS, i + .5), j, side)[0], c = pt(i, Math.max(0, j - .5), side)[0], d = pt(i, Math.min(NC, j + .5), side)[0], n = V.cross(V.sub(b, a), V.sub(d, c)), l = V.len(n); if (l < 1e-12) return [side * sd, 0, 0]; return V.mul(n, (n[0] * side * sd < 0 ? -1 : 1) / l); };
    for (const side of [-1, 1]) for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [...pt(a, b, side), nrm(a, b, side)]); for (const k of [0, 1, 2, 0, 2, 3]) v.push(...q[k][0], ...q[k][3], q[k][1], q[k][2], 0, 8); }
  }
}
const mkBoard = (B) => {
  const v = [], BL = B.len || BOARD_L, HW = B.w || .248, lg = !!B.len && !B.art, sh = B.sh || {}, oz = B.oz || 0, N = 56, U = sh.sw ? [-1, -.96, -.90, -.82, -.72, -.60, -.46, -.32, -.20, -.10, -.04, 0, .04, .10, .20, .32, .46, .60, .72, .82, .90, .96, 1] : [-1, -.93, -.78, -.55, -.28, -.05, .05, .28, .55, .78, .93, 1], nz = (t, u) => sh.sw ? sh.sw * Math.pow(Math.max(0, 1 - Math.abs(u) / .86), 1.55) * Math.pow(clamp((-.62 - t) / .38, 0, 1), 1.25) - .012 * Math.pow(clamp((Math.abs(u) - .86) / .14, 0, 1), 2) * -1 * clamp((-.90 - t) / .10, 0, 1) : 0 /* the tail is pulled forward in the middle: two lobes, a sharp crack between them */, rings = [];
  for (let i = 0; i <= N; i++) {
    const t = -1 + 2 * i / N, z = t * BL / 2, w = t > 0 ? HW * Math.pow(Math.max(0, 1 - Math.pow(t, sh.n1 || (lg ? 3 : 2.05))), sh.n2 || (lg ? .5 : .72)) : HW * ((sh.t || .27) + (1 - (sh.t || .27)) * Math.pow(Math.max(0, 1 - Math.pow(-t, 2.0)), .66));
    const rock = (sh.r1 || (lg ? .095 : .125)) * Math.pow(Math.max(t, 0), 2.5) + (sh.r2 || .045) * Math.pow(Math.max(-t, 0), 2.2), th = (B.th || .062) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 3)), .6) + .010, r = [];
    for (const u of U) r.push([w * u, rock + th * (1 - .55 * u * u * u * u), z + nz(t, u), u, 1]);
    for (let k = U.length - 2; k > 0; k--) r.push([w * U[k] * .96, rock + .004 * Math.abs(U[k]), z + nz(t, U[k]), U[k], 0]);
    rings.push(r);
  }
  const K = rings[0].length, col = (p) => {
    const [x, , z, u, top] = p; if (B.art) return [top ? 1 : 0, u * .5 + .5, z * BOARD_L / BL, 1 + B.art]; /* gloss 2, 3, 4 = painted in the shader, see boardArt */ if (!top) return B.bot;
    if (!lg && z < -.40 && z > -.80 && Math.abs(u) < .86) return Math.abs(((z * 26) % 1 + 1) % 1 - .5) < .12 ? [.20, .22, .25, .1] : [.13, .14, .17, .1];
    if (lg ? z > .62 && z < .80 || z < -.86 && z > -.92 : z > .34 && z < .47) return B.s1; if (lg ? z > .83 && z < .88 : z > .49 && z < .54) return B.s2;
    if (Math.abs(u) < .06 && !B.foam) return [.62, .50, .36, .9]; if (Math.abs(u) > .92) return B.rail; return B.deck;
  };
  const P = (a, b, c) => { const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))); return n; };
  const nr = rings.map(r => r.map(() => [0, 0, 0]));
  const tri = (a, b, c) => { const n = P(rings[a[0]][a[1]], rings[b[0]][b[1]], rings[c[0]][c[1]]); if (!isFinite(n[0])) return; for (const q of [a, b, c]) nr[q[0]][q[1]] = V.add(nr[q[0]][q[1]], n); };
  const each = f => { for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const l = (k + 1) % K; f([i, k], [i + 1, k], [i + 1, l]); f([i, k], [i + 1, l], [i, l]); } };
  /* cut: -1 keeps the tail half, 1 the nose half */ each(tri); each((a, b, c) => { if (B.cut) { const zm = rings[Math.min(a[0], b[0], c[0])][0][2] + .035 * Math.sin(a[1] * 2.7); if ((zm - .02) * B.cut < 0) return; } const i = Math.min(a[0], b[0], c[0]), k = a[1], l = (k + 1) % K, r = rings[i], q = rings[i + 1]; const cc = B.art ? null : col([0, 0, (r[k][2] + q[k][2]) / 2, (r[k][3] + r[l][3]) / 2, r[k][4] && r[l][4]]); for (const q of [a, b, c]) { const p = rings[q[0]][q[1]], n = V.norm(nr[q[0]][q[1]]); v.push(p[0], p[1], p[2] + oz, n[0], n[1], n[2], ...(cc || col([p[0], 0, p[2], p[3], p[4]]))); } });
  if (sh.sw && !(B.cut > 0)) { const r = rings[0], m = U.length; for (let k = 0; k < m - 1; k++) { const a = r[k], b = r[k + 1], lo = k2 => r[k2 === 0 ? 0 : k2 === m - 1 ? m - 1 : m + (m - 2 - k2)], c = lo(k), d = lo(k + 1); for (const p of [a, b, d, a, d, c]) v.push(p[0], p[1], p[2] + oz, 0, 0, -1, ...col([p[0], 0, p[2], p[3], 0])); } } /* closes the edge of the swallow tail */
  if (!(B.cut > 0) && B.keel) keels(v, B, BL, oz);
  if (!(B.cut > 0) && !B.keel) for (const [x, z, h, tilt] of B.sf ? [[0, -BL / 2 + .34, B.sf, 0]] : lg ? [[0, -BL / 2 + .30, .22, 0]] : [[-.15, .31 - BL / 2, .115, -.25], [.15, .31 - BL / 2, .115, .25], [0, .17 - BL / 2, sh.fin || .12, 0]]) {
    const y0 = (sh.r2 || .045) * Math.pow(-z / (BL / 2), 2.2) + .01, S = 6, pts = []; for (let i = 0; i <= S; i++) { const t = i / S; pts.push([[x + tilt * h * t * .4, y0 - h * t, z + .06 - .13 * t * t], [x + tilt * h * t * .4, y0 - h * t, z - .055 - .10 * t + .03 * t * t]]); }
    for (let i = 0; i < S; i++) for (const p of [pts[i][0], pts[i][1], pts[i + 1][1], pts[i][0], pts[i + 1][1], pts[i + 1][0]]) v.push(p[0], p[1], p[2] + oz, 1, 0, 0, .12, .16, .20, .8);
  }
  if (B.cut) { const r = rings[Math.round(N * .515)], m = [0, r[0][1] + .03, r[0][2]]; for (let k = 0; k < K; k++) for (const p of [m, r[k], r[(k + 1) % K]]) v.push(p[0], p[1], p[2] + oz, 0, 0, B.cut > 0 ? -1 : 1, .95, .88, .66, .1); }
  const o = makeVAO(new Float32Array(v), [3, 3, 4]); o.n = v.length / 10; if (B.art) o.v = v; return o;
};
/* Your three boards, one for each mode. Dimensions in metres, w = half the width, oz = how far the board sits forward under the body, sh = outline (n1 n2 nose, t tail) and rocker (r1 nose, r2 tail).
   turn = how fast it comes round, resp = how quickly it answers, snap 0 = only carves, drag = speed lost in a turn, trim = speed down the line, pad = paddling speed, float = how deep it lies in the water with you on it (a lot of foam floats high), padT = how quickly it comes round while paddling or sitting, sail = how hard white water drags it (and you) along: a big board is a sail in the wind, duck = how well it goes under, load = seconds until the dive is loaded */
const MYBOARDS = {
  easy: { name: "Beginner softy", dim: "8'0 x 22½ x 3¼ · 62 L", len: 2.44, w: .286, th: .080, oz: .10, art: 5, sh: { n1: 2.7, n2: .52, t: .40, r1: .090, r2: .030, fin: .19 }, gl: { dec: .38, e0: .02, e1: .34, need: -.24, lie: 2.6 }, turn: .44, om: .80, up: .62, mild: .3, resp: .42, snap: 0, drag: 0.36, trim: 1.08, plane: 1, flat: .6, pad: 1.16, padT: .56, float: .050, sail: 1.8, st: [.32, .97, .38, .86, 0.3], ctl: 0.3, pv: 11.3, pump: 0.45, duck: 0, load: 1 },
  mid: { name: "Funboard", dim: "7'6 x 21½ x 2⅞ · 52.4 L", len: 2.286, w: .273, th: .063, oz: .07, art: 2, sh: { n1: 2.5, n2: .55, t: .30, r1: .085, r2: .030, fin: .19 }, gl: { dec: .62, e0: .04, e1: .44, need: -.14, lie: 3.0 }, turn: .66, om: 1.25, up: 1.0, mild: .7, resp: .62, snap: 0, drag: 0.31, trim: 1.05, plane: .85, pad: 1.1, padT: .70, float: .044, sail: 1.6, st: [.50, .92, .52, .80, 0.45], ctl: 0.45, pv: 12.4, pump: 0.7, duck: 0, load: 1 },
  fish: { name: "Retro twin fish", dim: "5'2 x 21⅞ x 2 7/16 · 33.4 L", len: 1.575, w: .278, th: .062, oz: .02, art: 6, keel: { len: .235, h: .135, back: .150, rail: .064 }, sh: { n1: 2.15, n2: .62, t: .70, r1: .090, r2: .022, sw: .135 }, gl: { dec: .42, e0: .03, e1: .38, need: -.14, lie: 3.2 }, turn: 2.1, resp: 1.9, loose: 1, plane: .75, flat: .6, snap: .95, drag: 0.22, trim: 1.15, pad: 1.04, padT: 2.15, sail: 1.0, st: [.96, 1, .84, .62, .50], pv: 13.8, pump: .95, duck: .92, float: .060, load: 1.05, ctl: .50 },
  real: { name: "Hybrid shortboard", dim: "5'8 x 19¼ x 2⅜ · 27.9 L", len: 1.727, w: .2445, th: .052, oz: .01, art: 1, sh: { n1: 2.05, n2: .70, t: .42, r1: .130, r2: .050 }, gl: { dec: 1.45, e0: .11, e1: .60, need: .02, lie: 3.8 }, turn: 1.12, resp: 1.15, snap: 1, drag: 0.25, trim: 1.0, plane: .15, pad: .97, padT: 1.08, sail: .9, st: [.80, .62, .86, .56, 0.7], ctl: 0.7, pv: 14.8, pump: 1.1, duck: 1.03, float: .072, load: .98 },
  expert: { name: "High performance shortboard", dim: "5'8 x 18¾ x 2⅜ · 25.5 L", len: 1.727, w: .238, th: .051, oz: 0, art: 3, sh: { n1: 1.80, n2: .82, t: .38, r1: .165, r2: .070 }, gl: { dec: 2.1, e0: .16, e1: .66, need: .08, lie: 4.3 }, turn: 1.65, resp: 1.8, snap: 1.22, drag: 0.15, trim: 0.98, plane: -.2, pad: .90, padT: 1.3, spin: .546, spinQ: .70, sail: .72, st: [1, .48, 1, .46, 1], ctl: 1, pv: 16.2, pump: 1.4, duck: 1.15, float: .080, load: .78 },
  gun: { name: "70s single fin gun", dim: "10'0 x 22½ x 3½ · no leash", len: 3.048, w: .286, th: .089, oz: .16, art: 4, sf: .25, nol: 1, sh: { n1: 1.72, n2: .86, t: .03, r1: .150, r2: .050 }, gl: { dec: .55, e0: .08, e1: .55, need: -.05, lie: 3.2 }, turn: .32, drop: 1.7, crab: .15, om: .48, up: .66, mild: .4, resp: .34, snap: 0, drag: 0.42, trim: 1.13, plane: .9, pad: 1.45, padT: .26, float: .030, sail: 1.7, st: [.18, 1, .32, 1, 0.95], ctl: 0.95, pv: 11.6, pump: 0.35, duck: 0, load: 1 }, // like the pin tails of 1970: wide in the middle, both ends pointed, one big fin. Paddles into everything, runs straight and fast, turns very, very hard, and there is no leash (nol)
};
/* big waves run faster than she can paddle a small board. Up to the first height (ft) it still works, from the second on the wave always rolls through under her. Only the gun gets into everything */
const TOOBIG = { easy: [8, 11], mid: [9, 13], fish: [9, 12], real: [12, 15], expert: [11, 14], gun: [98, 99] };
const MAXFT = () => G.ww ? 4 : 20, GUN_FT = 15, myBoard = () => !G.real ? "easy" : G.bd;
for (const k in MYBOARDS) { const b = MYBOARDS[k]; b.tail = b.oz - b.len / 2; b.mesh = mkBoard(b); }
let BT = MYBOARDS.real, board = BT.mesh; const pickBoard = k => { BT = MYBOARDS[k]; board = BT.mesh; };
/* the whole surfer moved along the board (steps back over the fins to turn a long board, forward again to trim) */
const shiftPose = (p, dz) => { const q = Object.assign({}, p); for (const k of ["pel", "che", "head", "haL", "haR", "ftL", "ftR"]) q[k] = [p[k][0], p[k][1], p[k][2] + dz]; return q; };
/* Turtle roll, hanging under the board: hands on the rails next to the chest, arms nearly straight so that there is room between body and board, one foot pushes against the tail and keeps it steady */
function poseTurtle(t, k) {
  const a = .05 * Math.sin(t * 2.3) + .05 * k * Math.sin(t * 9), kick = Math.max(0, Math.sin(t * 3.4)), w = BT.w - .01, tz = Math.max(BT.tail + .10, -1.06);
  return Object.assign(poseProne(0, 0), { pel: [.03 * Math.sin(t * 1.7), .50 + a, -.26], hipAx: [1, .08 * Math.sin(t * 3.4), 0], che: [0, .56 + a * .5, .20], sp: [0, .03, 0], head: [0, .60, .42], look: [0, -.35, 1], haL: [w, .06, .24], haR: [-w, .06, .24], elL: [1, .4, -.3], elR: [-1, .4, -.3],
    ftL: [.10, .52 + a - .06 * kick, -1.06], ftR: [-.05, .12 + .16 * kick, tz], knL: [.3, .9, .2], knR: [-.3, 1, .1], toL: [0, .1, -1], toR: [0, -.5, -.8] });
}

// ================= poses =================
const HIP = .095, SHO = .185, THIGH = .44, SHIN = .45, UARM = .30, FARM = .29;
const P_KEYS = ["pel", "hipAx", "che", "shAx", "head", "look", "haL", "haR", "ftL", "ftR", "knL", "knR", "elL", "elR", "toL", "toR", "sp"]; // kn/el = bend direction, to = toe direction
const O3 = [0, 0, 0]; // sp = how far the middle of the spine bows away from the straight line hip-chest
function blendPose(a, b, t) { if (t <= 0) return a; if (t >= 1) return b; const o = {}; for (const k of P_KEYS) o[k] = V.lerp(a[k] || O3, b[k] || O3, t); return o; }

function armStroke(side, ph) { // hand path of one paddle stroke, side +1 = left
  const u = ((ph / 6.2832) % 1 + 1) % 1; let y, z, x = .33;
  if (u < .5) { const k = u / .5; z = lerp(.80, -.28, k); y = .05 - .46 * Math.sin(Math.PI * Math.min(1, k * 1.1)); x = .30 - .06 * Math.sin(Math.PI * k); const q = Math.exp(-Math.pow((u - .38) / .07, 2)); y += .09 * q; z += .09 * q; /* the hand comes up a little before the end of the pull */ }
  else { const k = ss(.5, 1, u); z = lerp(-.28, .80, k); y = .05 + .34 * Math.sin(Math.PI * k); x = .33 + .20 * Math.sin(Math.PI * k); }
  return [side * x, y, z];
}
/* Lying on the belly: hips and stomach on the deck, only the upper back arches up, legs straight with the feet slightly raised ("banana") */
function poseProne(pad, ph) {
  const rl = .06 * Math.sin(ph) * pad, up = .02 * pad, kk = .05 * pad;
  return { pel: [0, .178, -.21], hipAx: [1, rl * .4, 0], che: [0, .345 + up, .20], shAx: [1, rl * 2.4, .1 * Math.cos(ph) * pad], sp: [0, -.082, .02], head: [0, .525 + up, .345], look: [0, -.02, 1],
    haL: V.lerp([.25, .08, .34], armStroke(1, ph), pad), haR: V.lerp([-.25, .08, .34], armStroke(-1, ph + Math.PI), pad),
    ftL: [.085, .082 + kk * Math.max(0, Math.sin(ph * 2)), -1.093], ftR: [-.085, .082 + kk * Math.max(0, -Math.sin(ph * 2)), -1.093], // legs flat on the tail, knees down, tops of the feet down
    knL: [0, -1, 0], knR: [0, -1, 0], elL: [.7, .5, -.5], elR: [-.7, .5, -.5], toL: [0, -.10, -1], toR: [0, -.10, -1] };
}
/* Waiting: sitting up on the board, legs in the water left and right, water at the navel.
   lean 0..1 = sliding back to lift the nose (pivot turn, or the start of the leap forward); pitch = angle of the board; turn = -1..1 (+ = to the right) */
function poseSit(t, face, lean, pitch, turn) {
  const c = Math.cos(pitch), s = Math.sin(pitch), loc = (x, up, f) => [x, up * c - f * s, up * s + f * c], pel = [0, .175, lerp(-.27, -.46, lean)], at = (x, up, f) => V.add(pel, loc(x, up, f)); // loc: world up/forward -> board space
  const be = lerp(.03, .40, lean), br = .012 * Math.sin(t * 1.3), a = t * 1.1 + G.egg, r = .04 + .15 * lean, che = at(.01, .46 * Math.cos(be) + br, -.46 * Math.sin(be)), sd = turn >= 0 ? -1 : 1, w = Math.max(lean, .8) * Math.min(1, Math.abs(turn) * 1.5);
  const restL = [.20, .235, .06], restR = [-.20, .235, .06], rail = x => [x * .235, .10, -.02], sweep = x => at(x * .62, .10 + .06 * Math.sin(a), .10 - .28 * Math.sin(a * .8)); // one hand on the inside rail, the other sweeps the water
  return { pel, hipAx: [1, 0, 0], che, shAx: V.norm([1, 0, .05 * Math.sin(t * .6) - .35 * turn * lean]), sp: loc(0, 0, -.02 - .02 * lean), head: V.add(che, loc(0, .20, .02 + .05 * lean)), look: V.norm(loc(.45 * Math.sin(t * .37) * (1 - lean) + face - .7 * turn, .02, 1)),
    haL: V.lerp(V.lerp(restL, rail(1), lean), sd > 0 ? rail(1) : sweep(1), w), haR: V.lerp(V.lerp(restR, rail(-1), lean), sd < 0 ? rail(-1) : sweep(-1), w),
    ftL: at(.33 + r * Math.cos(a) * .7, -.66, .14 + r * Math.sin(a)), ftR: at(-.33 - r * Math.cos(a + 1.6) * .7, -.66, .14 + r * Math.sin(a + 1.6)), knL: loc(.7, .45, 1), knR: loc(-.7, .45, 1), elL: [1, -.1, -.5], elR: [-1, -.1, -.5], toL: loc(.2, -.6, .8), toR: loc(-.2, -.6, .8) };
}
/* From lying to sitting, u = 0..1: hands to the rails next to the ribs, arms push the chest up, legs swing out over both rails, hips settle on the middle of the board, hands let go. Backwards it is lying down again */
const SIT_T = 1.6, SIT_K = (() => {
  const k = (pel, che, head, ha, el, ft, kn, to, sp) => ({ pel, hipAx: [1, 0, 0], che, shAx: [1, 0, 0], sp, head, look: [0, .02, 1], haL: ha, haR: [-ha[0], ha[1], ha[2]], elL: el, elR: [-el[0], el[1], el[2]], ftL: ft, ftR: [-ft[0], ft[1], ft[2]], knL: kn, knR: [-kn[0], kn[1], kn[2]], toL: to, toR: [-to[0], to[1], to[2]] });
  return [[.15, k([0, .178, -.21], [0, .36, .19], [0, .54, .33], [.245, .085, .15], [.6, .6, -.7], [.085, .082, -1.09], [0, -1, 0], [0, -.1, -1], [0, -.08, .02])],
    [.38, k([0, .182, -.22], [0, .53, .10], [0, .725, .18], [.24, .085, .15], [.9, .1, -.7], [.11, .085, -1.08], [.25, -1, 0], [.05, -.1, -1], [0, -.05, .06])],
    [.60, k([0, .27, -.26], [0, .635, .02], [0, .835, .09], [.21, .085, .15], [.9, 0, -.6], [.47, .04, -.80], [1, -.15, .4], [.3, -.2, -1], [0, .01, -.05])],
    [.83, k([0, .185, -.29], [0, .64, -.21], [0, .84, -.15], [.17, .12, .03], [1, 0, -.5], [.44, -.36, -.28], [1, .4, .7], [.3, -.6, .3], [0, 0, -.04])]];
})();
function poseSitUp(pr, st, u) { if (u >= 1) return st; let a = pr, t0 = 0; for (const [t, k] of SIT_K) { if (u < t) return blendPose(a, k, ss(0, 1, (u - t0) / (t - t0))); a = k; t0 = t; } return blendPose(a, st, ss(0, 1, (u - t0) / (1 - t0))); }
const sitF = u => ss(.30, .88, u), sitPitch = u => -.025 * ss(.12, .36, u) * ss(.62, .42, u) + .07 * ss(.55, .80, u) * ss(1, .84, u); // how far the weight has moved back; the nose first dips, then comes up
/* From sitting to paddling, the way he describes it. u = 0..1, p = the sitting pose, everything in board axes:
   she reaches forward and grabs both rails far up - pulls with her weight back, the tail goes down under water, a little diagonal - lets go, the board pops up and shoots forward - she catches it, lies on it - both legs kick once like a frog - and paddles away with that speed */
const leapPull = u => ss(.07, .27, u) * (1 - ss(.31, .43, u)), leapPop = u => ss(.33, .47, u) * (1 - ss(.55, .97, u));
function poseLeap(p, pr, u) {
  const tip = (q, a) => { const c = Math.cos(a), s = Math.sin(a), r = v => { const y = v[1] - q.pel[1], z = v[2] - q.pel[2]; return [v[0], q.pel[1] + y * c - z * s, q.pel[2] + z * c + y * s]; }; return Object.assign({}, q, { che: r(q.che), head: r(q.head) }); }, sym = (o, x) => Object.assign({}, o, { haR: [-o.haL[0], o.haL[1], o.haL[2]], elR: [-o.elL[0], o.elL[1], o.elL[2]], ftR: [-o.ftL[0], o.ftL[1], o.ftL[2] + (x || 0)], knR: [-o.knL[0], o.knL[1], o.knL[2]], toR: [-o.toL[0], o.toL[1], o.toL[2]] });
  const a = tip(p, .52 * ss(0, .10, u) * (1 - ss(.10, .24, u)) + .10 * leapPull(u)), g = ss(.01, .09, u) * (1 - ss(.30, .36, u)), hz = lerp(.30, .23, leapPull(u)), free = ss(.30, .37, u); // free: the hands are off, a little above the board
  a.haL = V.lerp(V.lerp(p.haL, [.27, .30, .26], free), [.243, .070, hz], g); a.haR = V.lerp(V.lerp(p.haR, [-.27, .30, .26], free), [-.243, .070, hz], g); a.elL = V.lerp(p.elL, [.9, -.1, -.4], g); a.elR = V.lerp(p.elR, [-.9, -.1, -.4], g);
  const b = { hipAx: [1, 0, 0], shAx: [1, 0, 0], look: [0, .02, 1], elL: [1, .1, -.5] };
  const grab = sym(Object.assign({}, b, { pel: [0, .245, -.52], che: [0, .465, -.12], sp: [0, -.03, .02], head: [0, .66, -.01], haL: [.243, .070, .19], ftL: [.33, -.13, -.86], knL: V.norm([1, -.25, .55]), toL: V.norm([.75, -.2, -.6]) }));
  const cock = sym(Object.assign({}, b, { pel: [0, .200, -.36], che: [0, .375, .06], sp: [0, -.07, .02], head: [0, .565, .19], haL: [.243, .070, .25], ftL: [.30, -.08, -.80], knL: V.norm([1, -.35, .35]), toL: V.norm([.9, -.1, -.45]) })); // legs drawn up, knees out
  const wide = sym(Object.assign({}, cock, { pel: [0, .190, -.28], che: [0, .36, .13], head: [0, .55, .27], ftL: [.42, -.10, -1.02], knL: V.norm([.8, -.8, .1]), toL: V.norm([.7, 0, -.8]) })); // and pushed out and together
  const shut = sym(Object.assign({}, wide, { pel: [0, .180, -.22], che: [0, .35, .19], head: [0, .53, .33], haL: [.25, .08, .31], ftL: [.07, .02, -1.10], knL: V.norm([.2, -1, 0]), toL: [.03, -.05, -1] }));
  const K = [[.37, a], [.50, grab], [.60, cock], [.68, wide], [.77, shut], [1, pr]]; if (u <= K[0][0]) return a; let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; return blendPose(K[i][1], K[i + 1][1], ss(0, 1, (u - K[i][0]) / (K[i + 1][0] - K[i][0])));
}
/* Back foot on the tail pad, square across the board, front foot in the middle.
   Riding stance. u = "up" for the body in board space, c = crouch 0 (nearly upright) .. 1 (deep), tw = chest turned (+ = to the left), arms 0..1 = how high the arms are held, tube 0..1.
   o = {lead: where the front arm and the eyes already point, hip: how far the hips have followed, eF eB: arm height front/back, aF aB: arm direction, rF rB: how far the arms are stretched, lean, wide,
   z: where the stance is on the board, .13 = normal: the front foot about two thirds of the way up the board, back = weight on the tail 0..1} */
function poseStand(u, c, tw, arms, tube, t, o = {}) {
  const f3 = V.norm(V.sub([0, 0, 1], V.mul(u, u[2]))), l3 = V.cross(u, f3), dir = (r, up, f) => V.add(V.add(V.mul(l3, -r), V.mul(u, up)), V.mul(f3, f)); // r = to the rider's right
  const face = a => dir(Math.cos(a), 0, Math.sin(a)), left = a => dir(-Math.sin(a), 0, Math.cos(a)), lead = o.lead === undefined ? tw : o.lead, hip = o.hip === undefined ? tw * .3 : o.hip, wd = (o.wide || 1) * 1.12, z0 = o.z === undefined ? .13 : o.z, bk = o.back || 0;
  const ftL = [.055, .072, -.32 + z0 + .345 * wd], ftR = [.05, .080, -.32 + z0 - .345 * wd], mid = [0, .07, -.30 + z0 - .17 * bk], hF = face(.55 + hip * .42), cF = face(.88 + tw * .95), cL = left(.88 + tw * .95);
  const pel = V.mad(V.mad(mid, u, .83 - .43 * c), hF, -.03 - .15 * c), lean = .16 + .66 * c + .12 * tube - .22 * bk + (o.lean || 0), spine = V.norm(V.add(V.mul(u, Math.cos(lean)), V.mul(cF, Math.sin(lean)))), che = V.mad(pel, spine, .47);
  const head = V.add(V.mad(che, V.norm(V.add(V.mul(spine, .4), V.mul(u, .7))), .185), V.mul(f3, .045)), br = .03 * Math.sin(t * 2.1);
  // arms: loose, elbows a little bent, hands mostly between hip and chest. ang = direction seen from above (pi/2 = to the nose, 0 = to the right), el = up/down
  const arm = (s, ang, el, r) => V.add(V.add(V.mad(che, cL, s * .17), V.mul(spine, -.06)), V.add(V.mul(face(ang), r * Math.cos(el)), V.mul(u, r * Math.sin(el)))), tb = tube * .35;
  const eF = (o.eF === undefined ? -.72 : o.eF) + .55 * arms - tb + br, eB = (o.eB === undefined ? -.92 : o.eB) + .62 * arms - tb - br, aF = (o.aF === undefined ? 1.38 : o.aF) + lead * .85, aB = (o.aB === undefined ? -.30 : o.aB) + (lead * .35 + tw * .55);
  return { pel, hipAx: left(.55 + hip * .42), che, shAx: V.norm(V.add(cL, V.mul(u, -.06 + .10 * tw))), head, look: V.norm(V.add(V.mul(u, -.10), face(1.50 + lead * .75))), haL: arm(1, aF, eF, o.rF || .50), haR: arm(-1, aB, eB, o.rB || .47), ftL, ftR,
    knL: V.add(V.mul(hF, 1), V.mul(f3, .55)), knR: V.add(V.mul(hF, .85), V.mul(f3, .62)), elL: V.add(V.mul(u, -1), V.mul(cF, -.35)), elR: V.add(V.mul(u, -1), V.mul(f3, -.5)), toL: [-.93, 0, .36], toR: [-1, 0, 0] };
}
/* Weight on the front foot, for speed (arrow up), from photos of surfers racing through the tube: folded up small, hips and chest over the front foot, that shin upright, the back knee dropped in towards the front foot, hands low ahead of the knee.
   grab 0..1 = backside in the tube: the back hand holds the outer rail, the front arm points into the wall with the elbow up */
/* Backside in the barrel, after his two stills: A sitting deep on the back heel, chest up, the front arm points straight at the way out - B folded over the front knee, the front hand low ahead. The other hand holds the rail all the time. With little room under the lip she stays more bent. hi 0..1 = room */
function tubeBack(o, p, k, dt, hi) {
  tubeTime(o, k, dt); const q = o.taK, A = { pel: [.10, .265, -.03], che: V.lerp([-.03, .545, .25], [.02, .61, .19], hi), shAx: V.norm([.82, .08, .54]), hipAx: V.norm([.55, .03, .83]), sp: [.02, .03, -.02], look: V.norm([-.05, -.06, 1]), ftL: [.0, .068, .33], ftR: [.05, .07, -.51], knL: V.norm([-.55, .3, .85]), knR: V.norm([-.80, -.05, .66]), toL: [-.89, 0, .43], toR: V.norm([-.97, 0, .10]) };
  A.head = V.add(A.che, V.lerp([.0, .15, .10], [.05, .17, .05], hi)); const sA = V.mad(A.che, A.shAx, .16), sB = V.mad(p.che, p.shAx, .16); A.haL = V.mad(sA, V.norm([-.06, -.10, .99]), .52); A.elL = [.6, -.6, -.2]; A.haR = [-.232, .055, .08]; A.elR = V.norm([-.7, .2, -.6]);
  const B = { haL: V.mad(sB, V.norm([.02, -.46, .88]), .48), elL: V.norm([.6, -.5, -.3]), haR: [-.232, .055, .08] };
  return blendPose(p, blendPose(Object.assign({}, p, B), Object.assign({}, p, A), q), k);
}
function tubeTime(o, k, dt) { if (o.taN === undefined || k < .05) { o.taN = G.t + rnd(1.2, 2.2); o.taG = o.taG === undefined ? Math.random() < .5 ? 1 : 0 : o.taG; } if (G.t > o.taN) { o.taN = G.t + rnd(1.5, 2.8); o.taG = o.taG ? 0 : 1; } o.taK = damp(o.taK === undefined ? o.taG : o.taK, o.taG, 3.2, dt); }
/* Frontside in the barrel, after Alessandro's two stills: the front hand stays down at the rail, the back arm either points ahead to the way out or is stretched out behind. She changes slowly from one to the other. o keeps where the arm is, k = how much */
function tubeArms(o, p, k, dt) {
  tubeTime(o, k, dt);
  const q = o.taK, s = V.mad(p.che, p.shAx, -.16), A = V.norm([-.26, -.22, .86]), B = V.norm([-.30, -.12, -.93]), d = V.norm(V.add(V.lerp(A, B, q), [-.95 * Math.sin(Math.PI * clamp(q, 0, 1)), 0, 0])), hL = [.215, .085, clamp(p.che[2] + .12, .10, .34)];
  return blendPose(p, Object.assign({}, p, { haR: V.mad(s, d, lerp(.50, .53, q)), elR: V.norm(V.lerp([-.5, -.8, -.1], [-.4, .7, .2], q)), haL: hL, elL: V.norm([.7, .2, -.6]) }), k);
}
/* lo 0..1 = inside the barrel: as small as she can get, chest on the front knee */
function poseDrive(u, b, grab, t, lo = 0) {
  const f = V.norm(V.sub([0, 0, 1], V.mul(u, u[2]))), l = V.cross(u, f), at = (o, x, y, z) => V.add(o, V.add(V.add(V.mul(l, x), V.mul(u, y)), V.mul(f, z))), br = .010 * Math.sin(t * 2.6), O = [.03, .07, -.03]; // x = to the heels, y = up, z = to the nose
  const make = g => { const pel = at(O, lerp(.11, .13, g), lerp(.37, .33, g) - .055 * lo, lerp(-.02, -.04, g) - .05 * lo), sp = V.norm(at([0, 0, 0], lerp(-.34, -.42, g), lerp(lerp(.70, .62, g), .27, lo), .62 + .16 * lo)), che = V.mad(pel, sp, .46), cL = V.norm(at([0, 0, 0], lerp(.50, .72, g), lerp(-.05, .32, g), lerp(.80, .55, g))), head = at(che, -.03, lerp(.165, .125, lo), lerp(.085, .13, lo));
    return { pel, hipAx: V.norm(at([0, 0, 0], .55, 0, .80)), che, shAx: cL, sp: V.mul(V.norm(at([0, 0, 0], .5, .5, -.5)), .04), head, look: V.norm(at([0, 0, 0], -.05, -.06, 1)),
      haL: V.lerp(at(O, -.20, .36 + br, .56), at(O, .52, .62 + br, .50), g), elL: V.norm(at([0, 0, 0], lerp(.3, .1, g), lerp(-.9, .9, g), -.3)), haR: V.lerp(at(O, -.42, .34 - br, .26), [-.225, .055, .12], g), elR: V.norm(at([0, 0, 0], -.5, lerp(-.6, .3, g), -.7)) }; };
  const p = make(grab);
  return Object.assign({}, b, p, { ftL: [.045, .072, .235], ftR: [.05, .085, -.50], knL: V.norm(at([0, 0, 0], -.50, .35, .85)), knR: V.norm(at([0, 0, 0], -.62, -.45, .80)), toL: [-.88, 0, .46], toR: [-.90, 0, .42] });
}
/* Frontside, the right hand leads (regular foot): 1 poseFrontDrop: down the face folded up small, the leading hand reaches low towards the nose. 2 poseFrontBottom: she leans in, chest nearly level over the water, that hand flat on the water ahead of the shoulder, the other arm trailing back along the body.
   3 poseArc: the hand swings up to the sky while the body gets long and the board shoots up the face, 4 and for the top turn on in an arc over to the left, like a dial turned counter-clockwise, hips and board follow */
function poseFrontDrop(u, b, t) {
  const f = V.norm(V.sub([0, 0, 1], V.mul(u, u[2]))), l = V.cross(u, f), at = (o, x, y, z) => V.add(o, V.add(V.add(V.mul(l, x), V.mul(u, y)), V.mul(f, z))), n3 = (x, y, z) => V.norm(at([0, 0, 0], x, y, z));
  const pel = at([.05, .07, -.14], .10, .37, 0), che = V.mad(pel, n3(-.26, .58, .77), .46), cL = n3(.62, .22, .30);
  return Object.assign({}, b, { pel, hipAx: n3(.60, 0, .78), che, shAx: cL, sp: V.mul(n3(.4, .7, -.4), .045), head: V.add(che, at([0, 0, 0], -.02, .15, .105)), look: n3(-.46, .20, .86),
    haR: at([-.13, .07, .66 + .01 * Math.sin(t * 5)], 0, .13, 0), elR: n3(-.7, .1, -.5), haL: V.mad(V.mad(che, cL, .175), n3(.72, -.66, .10), .51), elL: n3(.7, .1, -.6), knL: n3(-.50, .4, .82), knR: n3(-.65, -.3, .72), toL: [-.90, 0, .42], toR: [-.95, 0, .30] });
}
function poseFrontBottom(v, b, n, h, t, th = -.75, g = 0) { // g 0..1 = not compressed: the same movement, but standing taller
  // v = the real vertical in board space, n and h = the water next to the board: normal and distance below the board, th = heading, -.75 down the face .. 1 up the face
  /* after Alessandro's stills: the eyes are on the lip from the start, the front arm stays low, the back hand slides along the water from ahead of her to behind her (a), and from the middle of the turn on she comes up out of the crouch, chest open to the wave (q) */
  const a = ss(-.70, .05, th), q = ss(-.15, .95, th), f = V.norm(V.sub([0, 0, 1], V.mul(v, v[2]))), l = V.cross(v, f), at = (o, x, y, z) => V.add(o, V.add(V.add(V.mul(l, x), V.mul(v, y)), V.mul(f, z))), n3 = (x, y, z) => V.norm(at([0, 0, 0], x, y, z)), mx = (A, B, k) => A.map((p, i) => lerp(p, B[i], k)); // x = away from the wave, y = up, z = to the nose
  const reach = (s, p, m) => { const d = V.sub(p, s), len = Math.hypot(...d); return len > m ? V.mad(s, d, m / len) : p; };
  const pel = at([0, 0, -.20 - .07 * q], lerp(-.17, -.34, q), lerp(.43, .63, q) + .17 * g, 0), che = V.mad(pel, n3(...mx([-.46, .26 + .50 * g, .84 - .30 * g], [-.58, .68, .40], q)), .47), cL = n3(...mx([.74, .40, -.10], [.78, .02, .46], q)), sR = V.mad(che, cL, -.175), sL = V.mad(che, cL, .175);
  const p0 = at([0, 0, 0], lerp(-.66, -.76, a), 0, lerp(.56, -.30, a) + .015 * Math.sin(t * 5)), wet = reach(sR, V.mad(p0, v, clamp((-h - V.dot(n, p0)) / Math.max(V.dot(n, v), .35), -.2, .6) + .03), .555), free = V.mad(sR, n3(-.70, .02, -.66), .52), hR = reach(sR, V.lerp(wet, free, ss(.10, .75, q)), .555);
  const hL = reach(sL, at([0, 0, 0], ...mx(mx([.48, .33, .27], [.06, .34, .32], a), [-.28, .52, .36], q)), .545);
  return Object.assign({}, b, { pel, hipAx: n3(...mx([.55, .10, .80], [.38, .02, .90], q)), che, shAx: cL, sp: V.mul(n3(.2, 1, -.1), .04), head: V.add(che, at([0, 0, 0], -.065, lerp(.115, .15, q), lerp(.13, .075, q))), look: n3(-.60, .30, .74),
    haR: hR, elR: n3(-.4, lerp(.5, .2, q), lerp(-.7, -.3, q)), haL: hL, elL: n3(.75, lerp(-.1, -.5, q), -.35), knL: n3(-.60, .30, .80), knR: n3(-.70, -.25, .70), toL: [-.90, 0, .42], toR: [-.95, 0, .30] });
}
/* the leading arm: a = direction seen from above (0 = right, pi/2 = nose, pi = left), e = up; q 0..1 = how far the other arm has swung back */
function poseArc(u, b, a, e, q) {
  const f = V.norm(V.sub([0, 0, 1], V.mul(u, u[2]))), l = V.cross(u, f), n3 = (x, y, z) => V.norm(V.add(V.add(V.mul(l, x), V.mul(u, y)), V.mul(f, z))), dir = (g, k) => n3(-Math.cos(g) * Math.cos(k), Math.sin(k), Math.sin(g) * Math.cos(k));
  return Object.assign({}, b, { haR: V.mad(V.mad(b.che, b.shAx, -.175), dir(a, e), .54), elR: n3(0, -.8, -.5), haL: V.mad(V.mad(b.che, b.shAx, .175), dir(lerp(2.25, 3.7, q), lerp(-.95, -.15, q)), .50), elL: n3(.3, -.8, -.4), look: dir(lerp(1.05, 2.0, q), lerp(.55, -.12, q)) });
}
/* Frontside, compressed: bottom turn into the top turn, after the video stills he sent on 01.01.2027. By heading:
   down the face: folded deep over the back foot, both hands low in front; the rear arm reaches for the water, and stays there until past the middle of the turn, the board high on its rail; then the legs get long and the rear arm is thrown behind her (coil);
   up the face she sits low over the tail, chest upright, front arm at the nose, rear arm straight behind. Top turn (q = 1): the board on its rail, she hangs beside it over the tail, front leg long, chest upright, front arm up
   v = real vertical in board space. Each key: heading, hips [x, y, z] (bd = in board axes), spine, rear hand and front hand from the chest, shoulder axis, look. x = away from the wave, y = up, z = to the nose */
const HIP0 = [.45, .04, .89], EWB = [
  { th: -1.20, p: [.08, .44, -.42], s: [-.20, .58, .78], r: [-.06, -.36, .34], l: [.06, -.40, .24], c: [.82, .10, .40], k: [-.45, .15, .88] },
  { th: -.60, p: [-.02, .44, -.42], s: [-.30, .48, .80], r: [-.28, -.42, .24], l: [.04, -.38, .30], c: [.84, .20, .30], k: [-.58, .22, .78] },
  { th: .05, p: [-.20, .60, -.40], s: [-.42, .32, .84], r: [-.30, -.44, .10], l: [.02, -.42, .24], c: [.78, .24, .40], k: [-.60, .30, .74] },
  { th: .55, p: [-.30, .70, -.34], s: [-.50, .66, .46], r: [-.34, .06, -.74], l: [.10, -.62, .44], c: [.34, -.06, .94], k: [-.50, .45, .74] },
  { th: 1.10, bd: 1, p: [-.02, .38, -.50], s: [-.12, .98, .06], r: [-.28, -.08, -.66], l: [.10, -.34, .76], c: [.30, -.02, .95], k: [-.25, .50, .82] }], EWT = [
  /* top turn, after his real footage of 01.01.2027, 14:54 (without the snap at its end). The shoulders turn through almost half a circle while the board comes round: up the face she still shows her back, the rear arm straight behind, the front hand low at the knee; the rear arm swings up over the head to the front, chest and shoulders follow it, hips low beside the board; pointing down the chest faces the beach, both arms spread wide, the rear one ahead to the nose, the front one behind */
  { th: -1.30, bd: 1, p: [.04, .44, -.36], s: [.10, .84, .46], r: [-.10, -.30, .66], l: [.40, -.44, .20], c: [.86, .0, .30], k: [.20, -.15, .96], h: [.72, .02, .69] },
  { th: -1.15, bd: 1, p: [.08, .44, -.40], s: [.08, .96, .20], r: [-.74, .06, .36], l: [.74, -.14, -.26], c: [.93, -.08, -.34], k: [.10, -.20, .97], h: [.90, .0, .42] },
  { th: -.85, bd: 1, p: [.09, .41, -.58], s: [.08, .99, -.02], r: [-.50, .16, .64], l: [.62, -.14, -.52], c: [.78, -.10, -.62], k: [.30, -.22, .90], h: [.94, .0, .34] },
  { th: -.40, bd: 1, p: [.10, .38, -.645], s: [.06, .98, -.14], r: [.06, .42, .72], l: [.40, -.46, -.50], c: [.72, -.25, -.65], k: [.50, -.28, .82], h: [.94, .0, .34] },
  { th: 0, bd: 1, p: [.08, .36, -.665], s: [.02, .98, -.20], r: [-.06, .60, .45], l: [.36, -.66, .05], c: [.94, -.30, .0], k: [.42, -.22, .88], h: [.86, .0, .50] },
  { th: .40, bd: 1, p: [.05, .37, -.64], s: [-.02, .98, -.18], r: [-.24, .66, .06], l: [.22, -.66, .36], c: [.80, -.32, .50], k: [.28, -.08, .95], h: [.70, .02, .71] },
  { th: .78, bd: 1, p: [.02, .40, -.60], s: [-.08, .99, -.10], r: [-.34, .32, -.50], l: [.12, -.58, .52], c: [.48, -.22, .85], k: [.05, .12, .99], h: [.52, .04, .85] },
  { th: 1.15, bd: 1, p: [-.02, .46, -.56], s: [-.12, .99, -.02], r: [-.26, .04, -.66], l: [.08, -.52, .60], c: [.30, -.05, .95], k: [-.20, .40, .89], h: [.45, .04, .89] }];
/* second style, from his second set of stills: the same deep reach and the inside rail, then the legs push long early, front arm stretched ahead at shoulder height, the rear arm drawn back with a bent elbow, and she stays tall on the way up. Every bottom turn picks one of the two */
const EWB2 = [
  { th: -1.20, p: [.06, .48, -.42], s: [-.16, .34, .92], r: [-.10, -.44, .26], l: [.08, -.42, .10], c: [.86, .06, .30], k: [-.45, .15, .88] },
  { th: -.60, p: [-.04, .48, -.42], s: [-.26, .30, .90], r: [-.22, -.38, .34], l: [.06, -.38, .28], c: [.86, .12, .26], k: [-.60, .24, .76] },
  { th: .05, p: [-.20, .58, -.42], s: [-.40, .34, .84], r: [-.28, -.38, .24], l: [.0, -.36, .34], c: [.80, .20, .36], k: [-.62, .30, .72] },
  { th: .55, p: [-.28, .74, -.34], s: [-.38, .84, .36], r: [-.34, -.30, -.56], l: [-.10, -.24, .78], c: [.38, -.02, .92], k: [-.52, .42, .74] },
  { th: 1.10, bd: 1, p: [-.02, .64, -.40], s: [-.14, .97, .16], r: [-.34, -.26, -.66], l: [.04, -.32, .76], c: [.34, -.02, .94], k: [-.25, .50, .82] }];
/* second top turn, after his footage of 01.01.2027, 14:58: the upper body starts the turn, the weight goes back and to the heels, then she looks back over the front shoulder to the curl and the front hand reaches for the water. It goes on into the cutback (also after the first one): she pushes through the back leg, lying far beside the board, then the upper body turns against it, and she is square and low again (that last part is EWB) */
const EWC = [
  { th: -2.85, bd: 1, p: [.0, .58, -.22], s: [-.36, .84, .24], r: [-.06, -.66, -.50], l: [.06, .10, .74], c: [.44, .18, .88], k: [-.30, -.45, .84], h: [.50, .0, .86] },
  { th: -2.40, bd: 1, p: [.18, .57, -.22], s: [.26, .93, .18], r: [.16, -.60, .36], l: [.46, -.30, .44], c: [.90, .05, .20], k: [.45, -.15, .88], h: [.80, .0, .60] },
  { th: -1.80, bd: 1, p: [.26, .54, -.26], s: [.46, .84, .10], r: [.28, -.30, .66], l: [.56, -.50, -.20], c: [.66, -.08, -.74], k: [.80, -.06, .55], h: [.92, .0, .38] }];
const EWT2 = [].concat([
  { th: -1.15, bd: 1, p: [.12, .48, -.38], s: [.18, .96, -.06], r: [-.62, .12, .50], l: [.66, -.34, -.34], c: [.86, -.12, -.48], k: [.93, -.05, .20], h: [.94, .0, .34] },
  { th: -.55, bd: 1, p: [.13, .39, -.64], s: [.16, .95, -.26], r: [.04, .24, .78], l: [.46, -.56, -.52], c: [.70, -.25, -.66], k: [.92, -.05, -.30], h: [.94, .0, .34] }], EWT.slice(EWT.findIndex(k => k.th === 0)));

/* the end of the top turn (his words, 01.01.2027, 15:43), by time q 0..1 (R.hg): arms wide out while the tail is pushed through; then no carve any more: she gets compressed, takes up the energy with the legs, knees to the body, levels the board and points it down the face again. Not a cutback, the board never points back to the curl */
const HANG = [
  { th: .0, bd: 1, p: [.10, .41, -.60], s: [.07, .98, -.06], r: [-.46, .18, .60], l: [.60, -.10, -.50], c: [.78, -.08, -.62], k: [.25, -.22, .93], h: [.94, .0, .34] },
  { th: .22, bd: 1, p: [.07, .31, -.48], s: [.08, .84, .34], r: [-.56, .0, .38], l: [.62, -.12, -.16], c: [.92, .0, -.30], k: [.05, -.22, .97], h: [.86, .0, .50] },
  { th: .48, bd: 1, p: [.03, .29, -.38], s: [.0, .66, .70], r: [-.48, -.20, .34], l: [.52, -.20, .16], c: [.95, .0, .10], k: [-.12, -.18, .97], h: [.70, .0, .70] },
  { th: 1.0, bd: 1, p: [.0, .38, -.40], s: [-.12, .60, .78], r: [-.26, -.36, .32], l: [.24, -.36, .26], c: [.88, .04, .32], k: [-.34, -.06, .94], h: [.54, .03, .84] }];
/* Roundhouse cutback, after his stills of 01.01.2027, 15:45 (hard, regular) and 15:46 (soft, goofy, mirrored). th runs on past -PI: -PI = straight back to the curl, -3.9 = 45 degrees up towards it.
   CUT[0] hard, CUT[1] soft: the way back on the heel rail (far off the board, back hand at the rail, front hand ahead to the curl, eyes back to the lip; then compressed, the front arm swings up to the pocket; the soft one extends the legs).
   CUT[2] hard, CUT[3] soft: the way round off the foam. Head and shoulders are already turned down the line while the board still points back; the body follows, drops with the foam, hands low ahead, and she is where the wave starts again */
const CUT = [[
  { th: -3.90, bd: 1, p: [.10, .44, -.44], s: [.10, .84, .52], r: [-.22, -.52, -.10], l: [.10, .40, .40], c: [.20, .48, .85], k: [-.30, -.20, .92], h: [.45, .0, .89] },
  { th: -3.45, bd: 1, p: [.14, .41, -.42], s: [.22, .72, .64], r: [.02, -.50, .06], l: [.16, -.30, .46], c: [.55, .05, .83], k: [.15, -.20, .96], h: [.60, .0, .80] },
  { th: -3.10, bd: 1, p: [.24, .36, -.38], s: [.30, .78, .52], r: [-.20, -.48, .02], l: [.42, -.44, .30], c: [.60, .0, .80], k: [.30, .05, .94], h: [.74, .0, .67] },
  { th: -2.45, bd: 1, p: [.34, .36, -.36], s: [.34, .90, .22], r: [-.40, -.40, -.10], l: [.50, -.36, .30], c: [.66, -.10, .74], k: [.55, .12, .82], h: [.82, .0, .57] },
  { th: -1.75, bd: 1, p: [.26, .38, -.48], s: [.24, .96, .06], r: [-.44, -.02, .46], l: [.60, -.36, .02], c: [.88, -.14, -.30], k: [.72, .04, .68], h: [.92, .0, .38] },
  { th: -1.05, bd: 1, p: [.14, .40, -.58], s: [.10, .98, -.06], r: [-.40, .20, .62], l: [.60, -.16, -.46], c: [.78, -.12, -.60], k: [.50, -.16, .84], h: [.94, .0, .34] }], [
  { th: -3.90, bd: 1, p: [.04, .58, -.32], s: [-.06, .98, .10], r: [-.24, -.44, -.18], l: [.10, .30, .48], c: [.15, .20, .96], k: [-.45, -.15, .88], h: [.45, .0, .89] },
  { th: -3.20, bd: 1, p: [.10, .62, -.28], s: [.14, .98, .12], r: [-.08, -.12, -.56], l: [.22, .14, .52], c: [.42, .04, .90], k: [.20, -.10, .97], h: [.60, .0, .80] },
  { th: -2.40, bd: 1, p: [.24, .54, -.32], s: [.24, .96, .06], r: [-.30, -.06, -.46], l: [.50, .0, .30], c: [.66, -.04, .75], k: [.55, .0, .83], h: [.80, .0, .60] },
  { th: -1.75, bd: 1, p: [.24, .46, -.42], s: [.22, .97, .02], r: [-.46, .12, .30], l: [.54, -.30, -.04], c: [.88, -.14, -.20], k: [.72, -.04, .68], h: [.90, .0, .44] },
  { th: -1.05, bd: 1, p: [.14, .44, -.54], s: [.10, .98, -.04], r: [-.42, .18, .58], l: [.58, -.20, -.44], c: [.80, -.12, -.58], k: [.50, -.16, .84], h: [.94, .0, .34] }], [
  { th: -3.90, bd: 1, p: [-.02, .48, -.30], s: [-.42, .48, -.76], r: [-.26, -.18, -.48], l: [-.14, -.34, .42], c: [.12, .10, .98], k: [-.66, -.30, -.68], h: [.25, .0, .97] },
  { th: -3.05, bd: 1, p: [-.06, .48, -.34], s: [-.66, .46, -.58], r: [-.36, -.28, -.34], l: [-.24, -.40, .30], c: [.05, .05, .99], k: [-.82, -.28, -.48], h: [.25, .0, .97] },
  { th: -2.10, bd: 1, p: [-.06, .48, -.40], s: [-.82, .56, .0], r: [-.34, -.44, -.10], l: [-.26, -.44, .24], c: [.08, .0, .99], k: [-.94, -.30, .0], h: [.30, .0, .95] },
  { th: -1.30, bd: 1, p: [-.02, .45, -.42], s: [-.58, .58, .56], r: [-.26, -.46, .14], l: [-.06, -.46, .30], c: [.45, .0, .88], k: [-.72, -.16, .66], h: [.45, .0, .89] },
  { th: -.50, bd: 1, p: [.0, .42, -.40], s: [-.22, .62, .75], r: [-.24, -.38, .32], l: [.20, -.38, .26], c: [.84, .04, .40], k: [-.35, -.02, .94], h: [.54, .03, .84] }], [
  { th: -3.90, bd: 1, p: [.0, .56, -.30], s: [-.20, .94, -.26], r: [-.34, -.40, -.14], l: [.02, .34, .44], c: [-.10, .14, .98], k: [-.74, -.25, -.60], h: [.30, .0, .95] },
  { th: -3.05, bd: 1, p: [-.02, .56, -.34], s: [-.34, .90, -.26], r: [-.44, -.22, -.24], l: [-.10, .16, .48], c: [-.10, .08, .99], k: [-.85, -.22, -.45], h: [.28, .0, .96] },
  { th: -2.10, bd: 1, p: [-.02, .52, -.40], s: [-.74, .66, .05], r: [-.48, -.20, -.10], l: [-.44, -.20, .24], c: [.05, .0, .99], k: [-.95, -.18, .10], h: [.30, .0, .95] },
  { th: -1.20, bd: 1, p: [.0, .58, -.38], s: [-.50, .76, .42], r: [-.40, -.24, .14], l: [-.12, -.26, .44], c: [.45, .0, .88], k: [-.72, -.06, .68], h: [.45, .0, .89] },
  { th: -.50, bd: 1, p: [.0, .54, -.36], s: [-.18, .76, .62], r: [-.34, -.28, .32], l: [.28, -.26, .34], c: [.84, .04, .40], k: [-.30, .0, .95], h: [.54, .03, .84] }]];
/* th, c2 = how far she is already turning the other way, h = hard */
const poseCut = (v, b, th, c2, h) => { const one = s => h > .99 ? poseEwing(v, b, th, 1, CUT[s]) : h < .01 ? poseEwing(v, b, th, 1, CUT[s + 1]) : blendPose(poseEwing(v, b, th, 1, CUT[s + 1]), poseEwing(v, b, th, 1, CUT[s]), h); return c2 < .01 ? one(0) : c2 > .99 ? one(2) : blendPose(one(0), one(2), c2); };
/* Backside (regular on a left), after his stills of 01.01.2027: 17:45 = the radical one, 17:46 = the softer one from the other side. Same axes: x = heels, y = up, z = nose; going up the face the toes point down the line.
   BSB = out of the bottom turn: she sits far out over the heel rail, shoulders open to the wave, the back arm reaches ahead down the line, the front arm lies out towards the curl; then the legs get long and the front arm swings up behind her.
   BST[0] = radical: the back shoulder leads, she folds over her toes, the back hand goes down into the water and she turns round it, the front arm is thrown up; the head hangs low beside the board, looks back down the wave; then the weight comes forward.
   BST[1] = soft: compressed over the toes, head up, eyes down the line; the front hand goes down to the board, the back arm up behind; then she stands up on long legs.
   BSH = the end, by time as in HANG: absorbs it in a crouch, back arm behind, front arm before the chest, eyes down the line */
const BSB = [ /* the bottom turn: eyes on the lip all the way (game.js turns the head there), the front arm stays low over the heel rail and leads, the shoulders open to the wave face, the back arm comes round over the nose; from th .5 on the legs get long */
  { th: -1.30, bd: 1, p: [.06, .48, -.30], s: [.02, .87, .48], r: [-.40, -.30, .26], l: [.42, -.44, .20], c: [.70, -.04, .70], k: [.84, .10, .54], h: [.52, .0, .85] },
  { th: -.85, bd: 1, p: [.19, .38, -.42], s: [.10, .90, .42], r: [-.44, -.12, .38], l: [.50, -.44, .06], c: [.88, -.12, .44], k: [.88, .14, .46], h: [.64, .0, .77] },
  { th: -.35, bd: 1, p: [.26, .37, -.42], s: [.26, .93, .22], r: [-.34, .0, .48], l: [.54, -.46, -.06], c: [.95, -.22, .04], k: [.84, .18, .50], h: [.74, .0, .67] },
  { th: .10, bd: 1, p: [.25, .40, -.41], s: [.20, .95, .24], r: [-.16, -.04, .55], l: [.55, -.42, -.12], c: [.94, -.16, -.28], k: [.60, .25, .76], h: [.80, .0, .60] },
  { th: .55, bd: 1, p: [.20, .53, -.37], s: [.12, .97, .18], r: [.0, -.08, .56], l: [.54, -.38, -.20], c: [.88, -.08, -.46], k: [.20, .25, .95], h: [.82, .0, .57] },
  { th: 1.05, bd: 1, p: [.11, .69, -.31], s: [.06, .99, .12], r: [-.06, -.14, .55], l: [.52, -.32, -.20], c: [.90, -.02, -.42], k: [-.06, .20, .98], h: [.82, .0, .57] }];
const BST = [[ /* the front arm goes from low on the heel side up into the air and all the way round to the toe side, one circle; head and shoulders are round first (th runs ahead of the board, see R.tq); the back hand goes down to the water, she turns round it; the legs fold again */
  { th: -1.30, bd: 1, p: [.03, .50, -.36], s: [-.60, .66, .40], r: [-.48, -.02, -.26], l: [-.08, -.46, .30], c: [.20, .0, .98], k: [-.20, -.15, .97], h: [.40, .0, .92] },
  { th: -.90, bd: 1, p: [.01, .46, -.40], s: [-.74, .50, .26], r: [-.44, -.14, -.36], l: [-.20, -.44, .32], c: [-.02, .02, .99], k: [-.45, -.30, .84], h: [.36, .0, .93] },
  { th: -.50, bd: 1, p: [.01, .42, -.43], s: [-.78, .40, .28], r: [-.38, -.24, -.36], l: [-.38, -.28, .34], c: [-.14, .04, .98], k: [-.68, -.38, .62], h: [.38, .0, .92] },
  { th: .0, bd: 1, p: [.0, .41, -.46], s: [-.76, .42, .44], r: [-.38, -.38, -.24], l: [-.50, .0, .26], c: [-.08, .12, .98], k: [-.84, -.32, .44], h: [.44, .0, .90] },
  { th: .45, bd: 1, p: [.02, .43, -.45], s: [-.70, .56, .42], r: [-.40, -.42, -.06], l: [-.38, .36, .26], c: [.10, .26, .95], k: [-.94, -.22, .30], h: [.54, .0, .84] },
  { th: .85, bd: 1, p: [.05, .50, -.42], s: [-.48, .78, .36], r: [-.46, -.34, .12], l: [-.02, .56, .18], c: [.42, .32, .84], k: [-.94, -.10, .32], h: [.64, .0, .77] },
  { th: 1.25, bd: 1, p: [.09, .67, -.33], s: [-.14, .96, .20], r: [-.34, -.24, .38], l: [.42, .34, .04], c: [.84, .16, .40], k: [-.80, .0, .60], h: [.76, .0, .65] }], [
  { th: -1.20, bd: 1, p: [.02, .56, -.30], s: [-.20, .92, .32], r: [-.44, -.20, -.26], l: [-.04, -.46, .28], c: [.36, .0, .93], k: [.10, -.10, .98], h: [.48, .0, .88] },
  { th: -.50, bd: 1, p: [.02, .48, -.36], s: [-.38, .82, .36], r: [-.42, -.16, -.34], l: [-.30, -.36, .32], c: [.06, .0, .99], k: [-.30, -.10, .95], h: [.46, .0, .89] },
  { th: .0, bd: 1, p: [.02, .43, -.40], s: [-.54, .68, .46], r: [-.42, -.26, -.24], l: [-.48, -.02, .28], c: [.04, .06, .98], k: [-.66, -.10, .74], h: [.50, .0, .86] },
  { th: .45, bd: 1, p: [.04, .44, -.41], s: [-.54, .72, .38], r: [-.44, -.32, -.02], l: [-.36, .36, .26], c: [.16, .20, .95], k: [-.88, -.08, .46], h: [.58, .0, .81] },
  { th: .85, bd: 1, p: [.07, .51, -.40], s: [-.34, .88, .30], r: [-.46, -.28, .16], l: [.0, .54, .18], c: [.46, .26, .84], k: [-.92, -.04, .38], h: [.66, .0, .75] },
  { th: 1.25, bd: 1, p: [.10, .66, -.33], s: [-.10, .97, .18], r: [-.34, -.22, .38], l: [.42, .32, .04], c: [.84, .14, .40], k: [-.78, .02, .62], h: [.76, .0, .65] }]];
/* pumping frontside, after the clip of 02.01. (th = where in the pump, 0..1): on the rail, low, the front hand down at the knee, the back arm bent behind; the legs shoot out and she comes up the face, arms up and out like wings; on top she folds like a spring, the back hand before her face; pushes the board down the slope */
const PUMP = [
  { th: 0, bd: 1, p: [.09, .42, -.20], s: [-.26, .74, .62], r: [.02, -.20, -.44], l: [-.10, -.52, .24], c: [-.22, .0, .97], k: [-.10, -.02, .99], h: [-.06, .0, .99] },
  { th: .16, bd: 1, p: [.09, .37, -.19], s: [-.30, .72, .62], r: [.04, -.14, -.46], l: [-.08, -.55, .20], c: [-.22, .0, .97], k: [-.14, .04, .99], h: [-.06, .0, .99] },
  { th: .42, bd: 1, p: [.02, .86, -.11], s: [-.06, .99, .10], r: [-.16, .20, -.70], l: [-.16, .08, .72], c: [-.12, .0, .99], k: [-.16, .04, .98], h: [-.04, .0, 1] },
  { th: .56, bd: 1, p: [.04, .74, -.12], s: [-.20, .90, .38], r: [-.50, .24, -.34], l: [-.26, -.06, .66], c: [-.16, .0, .99], k: [-.14, -.12, .98], h: [-.05, .0, 1] },
  { th: .74, bd: 1, p: [.09, .38, -.15], s: [-.26, .78, .57], r: [-.46, .04, .18], l: [-.08, -.52, .22], c: [-.18, .0, .98], k: [-.12, -.16, .98], h: [-.06, .0, .99] },
  { th: 1, bd: 1, p: [.09, .42, -.20], s: [-.26, .74, .62], r: [.02, -.20, -.44], l: [-.10, -.52, .24], c: [-.22, .0, .97], k: [-.10, -.02, .99], h: [-.06, .0, .99] }];
const BSH = [
  { th: .0, bd: 1, p: [.02, .46, -.40], s: [-.66, .52, .38], r: [-.48, -.04, -.28], l: [.06, -.44, .34], c: [.24, .0, .97], k: [-.30, -.25, .92], h: [.42, .0, .91] },
  { th: .28, bd: 1, p: [.03, .37, -.38], s: [-.40, .70, .52], r: [-.52, .04, -.20], l: [.10, -.44, .32], c: [.52, .0, .85], k: [-.06, -.20, .98], h: [.48, .0, .88] },
  { th: .55, bd: 1, p: [.06, .33, -.36], s: [-.14, .82, .54], r: [-.50, .06, -.20], l: [.20, -.36, .36], c: [.80, .0, .60], k: [.14, -.10, .98], h: [.56, .0, .83] },
  { th: 1.0, bd: 1, p: [.08, .37, -.37], s: [.0, .84, .52], r: [-.44, -.16, -.16], l: [.16, -.26, .42], c: [.92, .0, .38], k: [.28, .02, .96], h: [.62, .0, .78] }], BSH2 = [
  { th: .0, bd: 1, p: [.02, .50, -.32], s: [-.34, .82, .42], r: [-.50, -.02, -.34], l: [.0, -.50, .28], c: [.34, .0, .94], k: [-.05, .0, 1], h: [.46, .0, .89] },
  { th: .30, bd: 1, p: [.02, .44, -.34], s: [-.28, .80, .52], r: [-.50, .02, -.34], l: [.04, -.48, .32], c: [.44, .0, .90], k: [.05, .0, 1], h: [.50, .0, .87] },
  { th: .65, bd: 1, p: [.02, .56, -.29], s: [-.16, .92, .36], r: [-.50, -.20, -.26], l: [.08, -.48, .28], c: [.52, .0, .85], k: [.20, -.02, .98], h: [.54, .0, .84] },
  { th: 1.0, bd: 1, p: [.03, .56, -.30], s: [-.08, .90, .42], r: [-.46, -.26, -.14], l: [.16, -.40, .34], c: [.72, .0, .69], k: [.28, .0, .96], h: [.60, .0, .80] }];
function poseEwing(v, b, th, q, B2) {
  const f = V.norm(V.sub([0, 0, 1], V.mul(v, v[2]))), l = V.cross(v, f), at = a => V.add(V.add(V.mul(l, a[0]), V.mul(v, a[1])), V.mul(f, a[2]));
  const key = T => { const t = clamp(th, T[0].th, T[T.length - 1].th); let i = 0; while (i < T.length - 2 && t > T[i + 1].th) i++; const A = T[i], B = T[i + 1], k = ss(0, 1, (t - A.th) / (B.th - A.th)), o = {}; o.p = V.lerp(A.bd ? A.p : at(A.p), B.bd ? B.p : at(B.p), k); for (const n of ["s", "r", "l", "c", "k", "h"]) o[n] = at(V.lerp(A[n] || HIP0, B[n] || HIP0, k)); return o; };
  const a = q < 1 ? key(B2 ? EWB2 : EWB) : null, c = q > 0 ? key(Array.isArray(B2) ? B2 : B2 === 2 ? HANG : B2 ? EWT2 : EWT) : null, g = n => !a ? c[n] : !c ? a[n] : V.lerp(a[n], c[n], q), pel = g("p"); pel[1] = Math.max(pel[1], .30); const che = V.mad(pel, V.norm(g("s")), .47), cL = V.norm(g("c")), lim = (s, p) => { const d = V.sub(p, s), n = Math.hypot(...d); return n > .585 ? V.mad(s, d, .585 / n) : p; }, haR = lim(V.mad(che, cL, -.175), V.add(che, g("r"))), haL = lim(V.mad(che, cL, .175), V.add(che, g("l")));
  return Object.assign({}, b, { pel, hipAx: V.norm(g("h")), che, shAx: cL, sp: V.mul(V.norm(at([.2, 1, -.1])), .03), head: V.add(V.mad(che, V.norm(g("s")), .10), at([-.02, .10, .06])), look: V.norm(g("k")), haR, haL, elR: V.norm(at(V.lerp([-.75, .10, -.60], [-.35, -.90, .05], ss(.15, .6, th)))), elL: V.norm(at(V.lerp([.75, .10, -.60], [.35, -.90, -.10], ss(.15, .6, th)))), knL: V.norm(V.lerp(at([-.55, .35, .75]), B2 === 2 || Array.isArray(B2) ? [-.50, .50, .70] : [-.20, .65, .72], q)), knR: V.norm(V.lerp(at([-.60, -.05, .80]), B2 === 2 || Array.isArray(B2) ? [-.85, .05, .52] : [-.30, .62, .72], q)) /* top turn: the knees stay above the deck */, toL: [-.90, 0, .42], toR: [-.95, 0, .30] });
}
/* Frontside top turn, after Alessandro's stills: the eyes go first, over the front shoulder to where she wants to go, then waist and hips turn ahead of the board, she drops low early with the weight on the back foot, the front arm stays down and the back arm swings round wide.
   In the second half (x, and x1 until the board points down) the chest goes on opening down the line, the front knee turns out with it, the front arm swings up behind her and the back arm stays low and bent.
   k = how much of it, e = the first part of the turn, l = the middle. Board axes: x = to the heels, y = up, z = to the nose */
function poseTopLead(p, k, e, l, x, x1, e2) {
  const U = [0, 1, 0], o = Object.assign({}, p), mv = [.02 * k, -.11 * k - .07 * e - .04 * l - .07 * x1, -.17 * l], sp = V.norm(V.sub(p.che, p.pel)), tr = .36 * k + .66 * x1, C = V.add(p.che, mv), sw = q => V.add(C, rotAx(V.sub(p[q], p.che), sp, tr));
  o.pel = V.add(p.pel, mv); o.che = C; o.hipAx = rotAx(p.hipAx, U, .62 * k + .30 * e + .28 * x1); for (const q of ["knL", "knR"]) o[q] = rotAx(p[q], U, .22 * k); o.head = sw("head"); o.shAx = rotAx(p.shAx, sp, tr); o.elL = rotAx(p.elL, sp, tr); o.elR = rotAx(p.elR, sp, tr); o.look = rotAx(p.look, U, tr * .8 + .92 * e2);
  o.haL = V.add(sw("haL"), [-.14 * k * (1 - x) - .12 * x, -.32 * k * (1 - x) + .16 * x, .05 * l * (1 - x) - .14 * x]); o.haR = V.add(sw("haR"), [-.20 * e, -.13 * k * (1 - x) - .27 * x, -.04 * k - .11 * x]);
  { const ax = V.norm(V.sub(o.haR, V.mad(o.che, o.shAx, -.16))); o.elR = rotAx(o.elR, ax, -1.7 * Math.max(k * (1 - e * .4), .6 * x)); } o.knL = rotAx(o.knL, V.norm(V.sub(p.ftL, o.pel)), -.80 * x); return o;
}
/* small corrections of a finished pose, in the measures of the editor: h fw = whole body up, forward (m); rx ry rz, lx ly lz = right and left hand out, up, forward (m), re le = elbow; hr tr = hips, waist, lf ls = lean forward, sideways, hy hp = head, ak bk bt = front knee, back knee and toes (degrees), ac = weight sideways */
function nudge(p, q, k) {
  const g = n => (q[n] || 0) * k, R = Math.PI / 180, U = [0, 1, 0], o = Object.assign({}, p), about = (n, c, ax, a) => { o[n] = V.add(c, rotAx(V.sub(o[n], c), ax, a)); }, up = ["pel", "che", "head", "haL", "haR"];
  for (const n of up) o[n] = V.add(o[n], [g("ac"), g("h"), g("fw")]); if (g("hr")) o.hipAx = rotAx(o.hipAx, U, g("hr") * R);
  if (g("tr")) { const sp = V.norm(V.sub(o.che, o.pel)), a = g("tr") * R; for (const n of ["head", "haL", "haR"]) about(n, o.che, sp, a); for (const n of ["shAx", "look", "elL", "elR"]) o[n] = rotAx(o[n], sp, a); }
  const sd = V.norm([p.hipAx[0], 0, p.hipAx[2]]); for (const [fr, a] of [[sd, g("lf") * R], [V.cross(sd, U), -g("ls") * R]]) if (a) { for (const n of ["che", "head", "haL", "haR"]) about(n, o.pel, fr, a); for (const n of ["shAx", "elL", "elR"]) o[n] = rotAx(o[n], fr, a); }
  if (g("hy")) o.look = rotAx(o.look, U, g("hy") * R); if (g("hp")) o.look = rotAx(o.look, V.norm(V.cross(U, o.look)), -g("hp") * R);
  for (const [h, e, s, c] of [["haL", "elL", 1, "l"], ["haR", "elR", -1, "r"]]) { o[h] = V.add(o[h], [s * g(c + "x"), g(c + "y"), g(c + "z")]); const a = g(c + "e"); if (a) o[e] = rotAx(o[e], V.norm(V.sub(o[h], V.mad(o.che, o.shAx, .16 * s))), s * a * R); }
  for (const [n, s, c] of [["ftL", 1, "a"], ["ftR", -1, "b"]]) if (g(c + "x") || g(c + "y") || g(c + "z")) o[n] = V.add(o[n], [s * g(c + "x"), g(c + "y"), g(c + "z")]); if (g("ak")) o.knL = rotAx(o.knL, V.norm(V.sub(o.ftL, o.pel)), -g("ak") * R); if (g("bk")) o.knR = rotAx(o.knR, V.norm(V.sub(o.ftR, o.pel)), g("bk") * R); if (g("bt")) o.toR = rotAx(o.toR, U, -g("bt") * R); return o;
}
/* Frontside bottom turn, after his third round of stills. By heading (-.8 down the face .. 1 up the face): he starts with the weight ahead, the back arm up and the front hand still behind him, it swings past the hip to the front while he leans back into the turn;
   out of the turn the back arm goes far back and up and he comes up tall */
const FBK = ["rx", "ry", "rz", "re", "lx", "ly", "lz", "h", "fw"], FBT = [[-.79, -.07, .30, -.02, 0, -.11, -.06, -.51, .02, .12], [-.64, -.02, .11, 0, 0, .10, -.01, -.30, .01, .03], [-.46, 0, 0, 0, 0, .05, 0, -.12, 0, -.05], [-.27, 0, 0, 0, 0, .01, 0, -.02, 0, -.11], [.02, .03, 0, -.03, 0, 0, 0, 0, 0, -.05], [.27, .08, 0, -.08, -12, 0, 0, 0, .01, 0], [.46, .04, .03, -.19, -38, .04, 0, -.01, .03, 0], [.70, 0, .12, -.20, -22, .11, .01, -.02, .07, 0], [.98, 0, .24, -.30, -14, .05, 0, -.01, .13, -.04], [1.35, 0, .12, -.14, 0, 0, 0, 0, .06, -.02], [1.8, 0, 0, 0, 0, 0, 0, 0, 0, 0]];
const fbTouch = th => { const q = {}; FBK.forEach((k, i) => q[k] = tab(FBT, clamp(th, -.79, 1.8), i + 1)); return q; };
/* Backside bottom turn, after his stills. u = heading + bank, so -.8 = still going straight down, .7 = in the middle, 1.6 = coming out of it: he drops low at once, the front hand down to the water;
   then chest and hips turn far down the line and the weight goes back over the tail, the back arm swings past the front of the body, and he comes out of it tall */
const BBK = ["h", "fw", "ac", "lf", "ls", "hr", "tr", "hy", "hp", "lx", "ly", "lz", "le", "rx", "ry", "rz", "re", "ak", "bk"], BBT = [[-.80, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [-.66, -.20, 0, 0, 0, 0, 0, 0, 13, 13, -.18, -.39, -.13, 0, 0, .02, .05, 0, 0, 0], [-.55, -.18, 0, 0, -4, -3, 0, 4, 12, 12, -.04, -.45, -.20, 10, -.04, .02, .11, 0, 0, 0], [-.42, -.17, -.02, 0, -12, -7, 0, 10, 16, 14, -.02, -.64, -.28, 25, -.10, -.18, .13, 0, 0, 0],
  [-.07, -.04, -.14, 0, -4, -2, 6, 39, 5, 9, -.12, -.51, -.13, 10, .0, -.28, .15, 0, 8, 0], [.69, 0, -.20, .01, 7, 0, 37, 56, -5, 12, -.02, -.06, .22, -12, -.36, .15, .18, 0, 46, -7], [1.10, .03, -.13, 0, 3, 0, 48, 51, -13, 12, -.08, .29, .14, -40, -.34, 0, .24, 4, 34, -2],
  [1.45, .14, -.03, -.01, -4, 0, 18, 28, -26, 7, -.16, 0, -.21, 0, -.32, .33, .48, 34, 8, 0], [1.62, .32, 0, -.05, -12, 0, 5, 8, -8, 2, -.16, .03, -.10, 0, -.09, -.06, .27, 6, 0, 0], [2.1, .18, 0, 0, -3, 0, 0, 0, 0, 0, -.04, 0, 0, 0, 0, 0, .08, 0, 0, 0], [2.7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]];
const bbTouch = u => { const q = {}; BBK.forEach((k, i) => q[k] = tabL(BBT, clamp(u, -.8, 2.7), i + 1)); return q; };
/* THE NEUTRAL STANCE, his own still (basic stance, frame 1, 02.01.2027): the base of everything that is not a turn, on both sides and on every board. NEU is that pose in the axes of the board (x heels, y up, z nose), NEU_U the body's upright in it: the body is turned about the feet to the upright of the moment, the feet stay.
   Small life in it: the knees give, the arms move a little, the chest breathes. Only the eyes are mirrored: down the line, on the frontside to the other side */
const NEU = {pel:[0.032,0.688,-0.198],hipAx:[0.888,0.011,0.46],che:[-0.156,1.031,0.063],shAx:[0.93,0.22,0.296],head:[-0.202,1.207,0.142],look:[0.32,0.108,0.941],haL:[0.218,0.523,0.189],haR:[-0.423,0.67,0.386],ftL:[0.045,0.052,0.176],ftR:[0.05,0.04,-0.576],knL:[-0.844,-0.13,1.072],knR:[-0.717,-0.118,1.063],elL:[0.249,-0.524,-0.815],elR:[-0.314,-0.637,-0.704],toL:[-0.93,0,0.36],toR:[-1,0,0],sp:[0,0,0]}, NEU_FX = [-1.745,0,0,0.681,0,0,0,0,0,0,0,0,-0.05,-0.03,0,0,0], NEU_U = V.norm([-.099, 1.0375, .048]);
function poseNeutral(u, t, dir, v = 8) {
  const ax0 = V.cross(NEU_U, u), s = V.len(ax0), a = Math.atan2(s, V.dot(NEU_U, u)), ax = s > 1e-5 ? V.mul(ax0, 1 / s) : [1, 0, 0], ft = V.mul(V.add(NEU.ftL, NEU.ftR), .5), r = Object.assign({}, NEU), q = ss(4, 12, v);
  for (const k of ["pel", "che", "head", "haL", "haR"]) r[k] = V.add(ft, rotAx(V.sub(NEU[k], ft), ax, a)); for (const k of ["hipAx", "shAx", "elL", "elR", "look"]) r[k] = rotAx(NEU[k], ax, a); for (const k of ["knL", "knR"]) r[k] = rotAx(NEU[k], ax, a * .5);
  if (dir < 0) r.look = V.norm(rotAx([-.30, NEU.look[1], .95], ax, a));
  const b = Math.sin(t * 2.3) * .6 + Math.sin(t * 3.9 + 1) * .4, c = Math.sin(t * 1.35 + .6), d = Math.sin(t * 1.75 + 2.1);
  return nudge(r, { h: -.008 + (.010 + .010 * q) * b, tr: 2.2 * c, hr: 1.2 * c, lx: .012 * d, ly: .022 * c - .006 * b, lz: .015 * d, rx: .014 * c, ry: .024 * d, rz: .012 * c, hy: 2.5 * d }, 1);
}
/* Take-off, his stills of 02.01.2027. Lying down she looks far along the wave and up at it, head tilted (k = how far she is pushed up); while she stands up she looks down at the board for a moment, the front knee comes out, and after standing up she gives in the knees a little. t = seconds since the jump. dir: everything of the head is the other way round on the other side */
const PUK = ["hy", "hp", "hz", "n1", "n2", "h", "ak"], PUT = [[0, -10, 6, 0, 0, -2, 0, 0], [.08, 0, 0, 0, 0, 0, 0, 0], [.23, 24, -24, 22, 10, -2, 0, 0], [.37, 20, -17, 8, 0, 6, .06, 50], [.46, 0, 0, 0, 0, 0, .01, 0], [.58, 0, 0, 0, 0, 0, 0, 0], [.74, 0, 0, 0, 0, 0, -.07, 0], [1.05, 0, 0, 0, 0, 0, 0, 0]];
const headUp = p => p.hup || V.norm(V.lerp(V.norm(V.sub(p.che, p.pel)), [0, 1, 0], .5));
function popTouch(p, prone, k, t, dir) {
  const q = {}, R = Math.PI / 180, m = dir > 0 ? -1 : 1; if (prone) { q.hy = lerp(-31, -12, k); q.hp = lerp(16, 7, k); q.hz = lerp(28, 2, k); q.n2 = -2 * k; } else PUK.forEach((n, i) => q[n] = tabL(PUT, clamp(t, 0, 1.05), i + 1)); q.hy *= m; q.hz *= m; q.n2 = (q.n2 || 0) * m;
  const o = nudge(p, { hy: q.hy, hp: q.hp, h: q.h, ak: q.ak }, 1), sd = V.norm([p.hipAx[0], 0, p.hipAx[2]]), fr = V.cross(sd, [0, 1, 0]); if (q.n1) o.head = V.add(o.che, rotAx(V.sub(o.head, o.che), sd, q.n1 * R)); if (q.n2) o.head = V.add(o.che, rotAx(V.sub(o.head, o.che), fr, -q.n2 * R)); if (Math.abs(q.hz) > .1) o.hup = rotAx(headUp(o), o.look, q.hz * R); return o;
}
/* Backside top turn, his stills of 02.01.2027, by seconds since the turn began: hips and shoulders go ahead and the back knee turns out, the chest does not fall forward, the back hand stays low next to her, and she sinks right down (topLowB) */
const TBK = ["hr", "tr", "lf", "bk", "bt", "rx", "ry", "rz"], TBT = [[0, 0, 0, 0, 0, 0, 0, 0, 0], [.06, -8, -8, -8, 10, -3, 0, 0, 0], [.11, -18, -18, -16, 23, -8, 0, -.02, 0], [.15, -24, -22, -20, 25, -4, -.03, -.05, -.02], [.19, -18, -14, -19, 22, 0, -.08, -.10, -.05], [.23, -8, -5, -17, 12, 0, -.13, -.17, -.08], [.27, 0, 0, -15, 4, 0, -.15, -.22, -.10], [.31, 0, 0, -12, 0, 0, -.14, -.20, -.06], [.38, 0, 0, -8, 0, 0, -.06, -.12, 0], [.55, 0, 0, 0, 0, 0, 0, 0, 0]];
const tbTouch = t => { const q = {}; TBK.forEach((k, i) => q[k] = tabL(TBT, clamp(t, 0, .55), i + 1)); return q; }, topLowB = (p, t) => -clamp(p.pel[1] - lerp(.45, .33, ss(.14, .30, t)), 0, .26) * ss(.03, .16, t);
/* Frontside bottom turn, his stills of 02.01.2027: not compressed she starts it half low and comes up tall on the way out */
const btRise = (p, th) => clamp(lerp(.64, .79, ss(-.35, .50, th)) - p.pel[1], -.20, .08);
/* Frontside top turn, his stills of 02.01.2027, by seconds since the turn began: waist and shoulders go ahead, the front knee turns out at once and comes back slowly, the front hand a little wider. How low she sits is topLow */
const TQK = ["ak", "tr", "hr", "lx", "ly", "lz"], TQT = [[0, 0, 0, 0, 0, 0, 0], [.06, 8, 7, 0, 0, 0, 0], [.11, 30, 17, 2, .02, -.03, .02], [.16, 32, 17, 2, .03, -.04, .03], [.22, 13, 9, 1, .01, -.02, .01], [.27, 15, 5, 0, 0, 0, 0], [.33, 4, 3, 0, 0, 0, 0], [.45, 0, 0, 0, 0, 0, 0], [.7, 0, 0, 0, 0, 0, 0]];
const tqTouch = t => { const q = {}; TQK.forEach((k, i) => q[k] = tabL(TQT, clamp(t, 0, .7), i + 1)); return q; }, topLow = (p, t) => -clamp(p.pel[1] - lerp(.45, .41, ss(.15, .32, t)), 0, .16) * ss(.03, .15, t);
/* Backside top turn, after his stills, by heading (.95 up the face .. -.75 down again): eyes and chest go into the turn first, the front arm comes down past the face instead of over the head, both hands stay low in front of her,
   and she sinks down over the board and stays there until it points down */
const BTK = ["h", "fw", "ac", "hr", "tr", "hy", "hp", "lx", "ly", "lz", "rx", "ry", "rz", "ak", "az", "bx", "bz", "dr"], BTT = [[-1.30, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [-.75, -.21, .20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [-.52, -.27, .12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [-.21, -.27, .06, 0, -3, 0, 0, 6, -.12, -.10, .06, -.07, -.06, .06, 0, -.03, 0, 0, 0],
  [-.06, -.19, .05, 0, -10, -8, 4, 13, -.27, -.25, .10, -.14, -.15, .13, 0, -.06, 0, 0, 0], [.16, -.10, 0, 0, -22, -46, 24, 14, -.38, -.33, -.05, -.07, -.23, .14, -6, 0, 0, 0, 0], [.38, -.08, 0, 0, -24, -60, 4, 4, -.44, -.42, -.13, -.14, -.32, .02, -20, 0, -.02, 0, 5],
  [.62, -.02, 0, -.02, -12, -57, -20, 3, -.50, -.29, -.05, -.09, -.33, 0, -32, 0, -.04, .02, 15], [.82, 0, 0, 0, -12, -40, -44, 6, -.22, -.34, .14, 0, -.06, 0, -22, 0, -.01, .07, 4], [.90, 0, 0, 0, -2, -20, -48, -2, -.01, -.16, .21, 0, 0, 0, 0, 0, 0, 0, 0], [1.4, 0, 0, 0, 0, -12, -40, 0, 0, -.06, .12, 0, 0, 0, 0, 0, 0, 0, 0]];
const btTouch = th => { const q = {}; BTK.forEach((k, i) => q[k] = tabL(BTT, clamp(th, -1.3, 1.4), i + 1)); return q; };
/* Frontside top turn, his stills as whole bodies (feet stay as they are), by heading from .90 up the face to -.75 down again: she opens the chest to the turn early and looks there, drops down while the front arm comes down in front of the face,
   both arms stay low before her, and at the end chest and front arm swing round after the board. Values: heading, the points TFK, the turns of both hands (P.fx) */
const TFK = ["pel", "hipAx", "che", "shAx", "head", "look", "haL", "haR", "knL", "knR", "elL", "elR", "sp"], TFT = [
  [-.75, .032, .515, -.31, .978, -.161, -.134, -.012, .936, -.106, .955, .207, -.214, -.025, 1.11, -.017, .417, .11, .902, .313, .544, -.387, -.09, .616, .126, -.388, -.294, 1.312, -1.024, -.169, .811, .306, -.729, -.612, -.443, -.885, -.144, 0, 0, 0, 0, 0, 0, 0, -1.4, -.14, -.42, 0],
  [-.51, .032, .515, -.31, .978, -.161, -.134, -.012, .936, -.106, .955, .207, -.214, -.025, 1.11, -.018, .569, -.064, .819, .344, .614, -.417, .09, .646, .136, -.388, -.294, 1.312, -1.024, -.169, .811, .307, -.729, -.612, -.444, -.885, -.144, 0, 0, 0, 0, 0, 0, 0, -1.4, -.14, -.42, 0],
  [-.13, .032, .515, -.31, .95, -.161, -.269, -.013, .935, -.106, .607, .4, -.687, -.024, 1.112, -.02, .904, .181, .387, .151, .604, -.524, .333, .801, .072, -.388, -.294, 1.312, -1.024, -.169, .811, .128, -.707, -.695, -.072, -.52, .851, 0, 0, 0, 0, 0, 0, 0, 0, -.14, -.42, 0],
  [.17, .032, .515, -.31, .91, -.161, -.383, -.015, .918, -.074, .266, .512, -.817, -.028, 1.089, .023, .921, .295, -.255, .056, .626, -.544, .368, .985, -.005, -.388, -.294, 1.312, -1.024, -.169, .811, .012, -.665, -.746, -.273, -.621, .735, 0, 0, 0, 0, 0, 0, 0, 0, -.26, -.51, 0],
  [.38, .032, .615, -.31, .91, -.161, -.383, -.015, 1.018, -.074, .266, .512, -.817, -.028, 1.189, .023, .921, .295, -.255, .056, .726, -.544, .368, 1.085, -.005, -.388, -.294, 1.312, -1.024, -.169, .811, .012, -.665, -.746, -.273, -.621, .735, 0, 0, 0, 0, 0, 0, 0, 0, -.26, -.51, 0],
  [.63, .032, .615, -.31, .91, -.161, -.383, -.015, 1.018, -.074, .266, .512, -.817, -.028, 1.189, .022, .921, .295, -.255, .086, .676, -.563, .438, 1.055, .075, -.388, -.294, 1.312, -1.024, -.169, .811, .012, -.665, -.746, -.273, -.62, .736, 0, 0, 0, 0, 0, 0, 0, 0, -.26, -.51, 0],
  [.82, .017, .627, -.268, .908, -.169, -.383, -.026, 1.013, -.002, .537, .521, -.663, -.039, 1.175, .107, .93, .267, -.251, .191, .74, -.461, .317, .998, .338, -.391, -.3, 1.309, -1.024, -.166, .811, .109, -.599, -.793, -.538, -.623, .568, 0, 0, 0, 0, 0, 0, 0, 0, -.26, -.51, 0],
  [.9, .042, .542, .009, .977, -.208, .047, .068, .92, .287, .779, .576, -.25, .09, 1.076, .401, .98, -.146, -.135, .355, .467, -.138, -.068, .982, .731, -.564, -.332, 1.227, -.447, -.324, 1.186, .108, -.608, -.786, -.614, -.239, -.752, -.081, 0, .016, 0, 0, 0, 0, 0, 0, 0, 0]];
function topFront(p, th, k) { // a smooth curve through the stills
  const T = TFT, n = T.length; let j = 0; while (j < n - 2 && th > T[j + 1][0]) j++; const A = T[j], B = T[j + 1], Z = T[j - 1], Y = T[j + 2], h = B[0] - A[0], u = clamp((th - A[0]) / h, 0, 1), u2 = u * u, u3 = u2 * u;
  const at = i => { const s = (B[i] - A[i]) / h, m0 = Z ? ((A[i] - Z[i]) / (A[0] - Z[0]) + s) / 2 : s * .5, m1 = Y ? ((Y[i] - B[i]) / (Y[0] - B[0]) + s) / 2 : s * .5; return (2 * u3 - 3 * u2 + 1) * A[i] + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * B[i] + (u3 - u2) * h * m1; }, o = Object.assign({}, p);
  TFK.forEach((q, i) => o[q] = V.lerp(p[q] || O3, [at(1 + i * 3), at(2 + i * 3), at(3 + i * 3)], k)); const a = 1 + TFK.length * 3; o.fx = FX.map((_, i) => i < 8 ? at(a + i) * k : 0); return o;
}
/* In the air, from a photo: feet wide apart, the back foot in front of the tail pad, the front foot well forward, knees pulled up, hips hanging out over the heel side, chest folded down over the board, front hand next to the back foot, back arm over the tail */
const poseAir = t => ({ pel: [.40, .40, -.10], hipAx: V.norm([.15, .10, 1]), che: [.27, .72, -.38], shAx: V.norm([.10, -.35, .85]), sp: [.06, .03, 0], head: [.10, .80, -.44], look: V.norm([-.72, -.45, .50]), haL: [-.02, .30 + .02 * Math.sin(t * 7), -.62], haR: [-.10, .62, -.98], elL: [.5, .4, -.6], elR: [.5, 1, -.3], ftL: [.04, .085, .34], ftR: [.02, .085, -.50], knL: V.norm([-.55, .75, .45]), knR: V.norm([-.6, .8, -.15]), toL: [-.95, 0, .30], toR: [-1, 0, .05] });
/* The radical frontside bottom turn (Space held): the board on its rail, the nose out of the water, and she lies next to it almost level over the water. The leading hand reaches far ahead over the surface, the other one hangs down at the front knee, the eyes go up to the pocket. Axes as in poseFrontBottom */
function poseRadFront(v, b, n, h, t, th = 0) { // b = poseFrontBottom at this moment: the hands travel as in that sequence, only lower and further
  const a = ss(-.70, .05, th), q = ss(-.15, .95, th), f = V.norm(V.sub([0, 0, 1], V.mul(v, v[2]))), l = V.cross(v, f), at = (o, x, y, z) => V.add(o, V.add(V.add(V.mul(l, x), V.mul(v, y)), V.mul(f, z))), n3 = (x, y, z) => V.norm(at([0, 0, 0], x, y, z));
  /* after Alessandro's picture "Bottom turn": the hips stay high above the rail, higher than the shoulders, the back is level, the leading hand is on the water ahead of her, the other arm hangs straight down beside the front knee */
  const reach = (s, p, m) => { const d = V.sub(p, s), len = Math.hypot(...d); return len > m ? V.mad(s, d, m / len) : p; }, water = p => (h + V.dot(n, p)) / Math.max(V.dot(n, v), .35), wet = p => V.mad(p, v, clamp(.03 - water(p), -.25, .6));
  const pel = at([0, 0, -.13], -.30, .43, 0), che0 = V.mad(pel, n3(-.52, -.12 - .30 * a * (1 - q), .84), .47), cL = n3(.80, .10, .05), che = V.mad(che0, v, Math.max(0, .20 - water(che0))), sR = V.mad(che, cL, -.175), sL = V.mad(che, cL, .175);
  const hR = reach(sR, wet(at([0, 0, 0], lerp(-.66, -.80, a), 0, lerp(.86, .30, ss(-.35, .55, th)) + .015 * Math.sin(t * 5))), .55), hL = wet(V.mad(sL, n3(.02, -.98, .10), .52));
  return Object.assign({}, b, { pel, hipAx: n3(.62, 0, .74), che, shAx: cL, sp: V.mul(v, .035), head: V.add(che, at([0, 0, 0], -.085, .095, .155)), look: n3(-.58, .42, .62), haR: hR, elR: n3(-.5, .3, -.4), haL: hL, elL: n3(.8, .2, -.5), knL: n3(-.45, .10, .88), knR: n3(-.62, -.15, .74), toL: [-.90, 0, .42], toR: [-.95, 0, .30] });
}
/* Backside bottom turn, from photos: sitting out over the heel rail like on a low chair, back to the wave, chest turned down the line, the front hand on the water on the wave side, the back arm stretched out behind at shoulder height, eyes down the line and up at the lip.
   Only the board tips over, the upper body stays fairly upright: v = the real vertical in board space. The feet stay where they are. b = the riding pose, n and h = the water next to the board: normal and distance below the board */
function poseBackBottom(v, b, n, h, t, k = 0, g = 0) { // k = compressed (Space): lower and further out, g = not compressed: taller, the same hands
  const f = V.norm(V.sub([0, 0, 1], V.mul(v, v[2]))), l = V.cross(v, f), at = (o, x, y, z) => V.add(o, V.add(V.add(V.mul(l, x), V.mul(v, y)), V.mul(f, z))), n3 = (x, y, z) => V.norm(at([0, 0, 0], x, y, z)); // x = to the wave, y = up, z = to the nose
  const pel = at([0, 0, -.17], .37 + .07 * k, .33 - .09 * k + .15 * g, 0), che = V.mad(pel, n3(.46 + .22 * k, .84 - .34 * k, .30 + .26 * k), .47), cL = n3(.72, -.46, .52), sL = V.mad(che, cL, .175), p0 = at([0, 0, 0], .92, 0, .30 + .015 * Math.sin(t * 5)); let hand = V.mad(p0, v, clamp((-h - V.dot(n, p0)) / Math.max(V.dot(n, v), .35), -.2, .6) + .03); const dl = V.sub(hand, sL), len = Math.hypot(...dl); if (len > .565) hand = V.mad(sL, dl, .565 / len);
  return Object.assign({}, b, { pel, hipAx: n3(.50, -.08, .86), che, shAx: cL, sp: O3, head: V.add(che, at([0, 0, 0], .0, .185, .05)), look: n3(.42, .12, 1),
    haL: hand, elL: n3(-.2, .3, -1), haR: V.mad(V.mad(che, cL, -.175), n3(-.80, .10, -.58), .53), elR: n3(0, -.6, -.6), knL: n3(-.35, .75, .65), knR: n3(-.55, .45, .62) });
}
/* Backside off the lip, also from photos: tucked up low over the tail, chest turned to the nose, front arm thrown up high on the heel side, back arm stretched out to where the turn goes, and the eyes go there first */
function poseBackTop(u, b, t) {
  const f = V.norm(V.sub([0, 0, 1], V.mul(u, u[2]))), l = V.cross(u, f), at = (o, x, y, z) => V.add(o, V.add(V.add(V.mul(l, x), V.mul(u, y)), V.mul(f, z)));
  const pel = at([0, .07, -.44], .16, .36, 0), che = V.mad(pel, V.norm(at([0, 0, 0], -.16, .80, .48)), .46), cL = V.norm(at([0, 0, 0], .90, .28, .22)), sL = V.mad(che, cL, .175), sR = V.mad(che, cL, -.175);
  return Object.assign({}, b, { pel, hipAx: V.norm(at([0, 0, 0], .55, 0, .80)), che, shAx: cL, sp: V.mul(V.norm(at([0, 0, 0], .1, .5, -.8)), .045), head: at(che, -.05, .165, .09), look: V.norm(at([0, 0, 0], -.80, -.22, .55)),
    haL: V.mad(sL, V.norm(at([0, 0, 0], .42, .88, -.12)), .56), elL: V.norm(at([0, 0, 0], .6, -.2, -1)), haR: V.mad(sR, V.norm(at([0, 0, 0], -.86, -.28, .30)), .55), elR: V.norm(at([0, 0, 0], 0, -.4, -1)),
    knL: at([0, 0, 0], -.65, .3, .80), knR: at([0, 0, 0], -.85, .2, .45) });
}
/* On the way up from the bottom turn to the snap (photo "transition"): the legs get long, the chest turns to the nose and the wave, both arms spread wide, the front one level towards the curl, the back one lower on the toe side, eyes on the lip */
function poseBackRise(u, b, t) {
  const f = V.norm(V.sub([0, 0, 1], V.mul(u, u[2]))), l = V.cross(u, f), at = (o, x, y, z) => V.add(o, V.add(V.add(V.mul(l, x), V.mul(u, y)), V.mul(f, z)));
  const pel = at([0, .07, -.33], .05, .60, 0), che = V.mad(pel, V.norm(at([0, 0, 0], -.10, .86, .46)), .47), cL = V.norm(at([0, 0, 0], .90, .16, .22)), sL = V.mad(che, cL, .175), sR = V.mad(che, cL, -.175), w = .03 * Math.sin(t * 3);
  return Object.assign({}, b, { pel, hipAx: V.norm(at([0, 0, 0], .62, 0, .72)), che, shAx: cL, sp: O3, head: at(che, -.01, .18, .06), look: V.norm(at([0, 0, 0], .05, .22, 1)),
    haL: V.mad(sL, V.norm(at([0, 0, 0], .95, .05 + w, -.10)), .56), elL: V.norm(at([0, 0, 0], 0, .3, -1)), haR: V.mad(sR, V.norm(at([0, 0, 0], -.82, -.42 - w, .28)), .53), elR: V.norm(at([0, 0, 0], -.1, .4, -1)),
    knL: at([0, 0, 0], -.55, .2, .85), knR: at([0, 0, 0], -.60, .1, .75) });
}
/* Just before and at the start of the snap (photos "pre-snap", "head direction"): the board stands straight up the face, the back foot on the tail. She is folded right down over her knees with the back flat, elbows high, both hands hanging, and the head has already turned: eyes down the face and down the line, where the spray will go. w as in poseBackSnap */
function posePreSnap(u, b, w) {
  const f = V.norm(V.sub([0, 0, 1], V.mul(u, u[2]))), l = V.cross(u, f), at = (o, x, y, z) => V.add(o, V.add(V.add(V.mul(l, x), V.mul(u, y)), V.mul(f, z)));
  const pel = V.mad(at([0, .07, -.40], .12, .38, 0), w(0, 1, 0), .05), che = V.mad(pel, V.norm(w(-.62, .06, .66)), .46), cL = V.norm(w(-.80, .28, -.52)), sL = V.mad(che, cL, .175), sR = V.mad(che, cL, -.175);
  return Object.assign({}, b, { pel, hipAx: V.norm(at([0, 0, 0], .30, 0, .92)), che, shAx: cL, sp: V.mul(w(-.2, .6, .6), .055), head: V.mad(che, V.norm(w(-.50, -.52, .52)), .19), look: V.norm(w(-.62, -.74, .30)),
    haL: V.mad(sL, V.norm(w(-.52, -.62, .10)), .43), elL: V.norm(w(-.55, 1, .1)), haR: V.mad(sR, V.norm(w(.50, -.74, .22)), .46), elR: V.norm(w(.9, .7, .3)),
    knL: at([0, 0, 0], -.80, .3, .55), knR: at([0, 0, 0], -.85, .2, .35) });
}
/* The end of the backside snap (photo): nose straight down the face, folded low at the hips with the chest out over the toe side, both arms hanging, head turned back to the white water and the spray. eye = where to look, in board space */
function poseBackSnap(u, b, eye, w) { // w(back, up, out) = direction in board space from: back towards the curl, up, out to the beach. The upper body follows the real vertical, only the legs follow the board
  const f = V.norm(V.sub([0, 0, 1], V.mul(u, u[2]))), l = V.cross(u, f), at = (o, x, y, z) => V.add(o, V.add(V.add(V.mul(l, x), V.mul(u, y)), V.mul(f, z)));
  const pel = V.mad(at([0, .07, -.42], .07, .42, 0), w(0, 1, 0), .10), che = V.mad(pel, V.norm(w(.80, .02, .52)), .47), cL = V.norm(w(-.42, -.14, .84)), sL = V.mad(che, cL, .175), sR = V.mad(che, cL, -.175);
  return Object.assign({}, b, { pel, hipAx: V.norm(at([0, 0, 0], .50, 0, .85)), che, shAx: cL, sp: V.mul(w(0, 1, 0), .055), head: V.mad(che, V.norm(w(.66, -.30, .42)), .19), look: eye,
    haL: V.mad(sL, V.norm(w(-.96, -.06, .22)), .55), elL: w(.1, .9, .5), haR: V.mad(sR, V.norm(w(.46, -.86, .16)), .55), elR: w(.8, .5, -.2), /* the front arm reaches back over the knee towards the tail, the other hand touches the water */
    knL: at([0, 0, 0], -.70, .2, .80), knR: at([0, 0, 0], -.80, .1, .50) });
}
/* The frontside snap (photo): the tail slides. The back leg is stretched and kicks it out, the front knee is bent deep under the body, hips low over the front foot, chest upright and a little back towards the tail, the front arm up in the air behind her, the back hand low over the stretched knee, eyes down to the tail and the spray. k = 0 while the tail kicks out (drawing): both arms stretched out wide, the chest turned back; 1 = the photo */
function poseFrontSnap(u, b, k) {
  const f = V.norm(V.sub([0, 0, 1], V.mul(u, u[2]))), l = V.cross(u, f), d = (x, y, z) => V.norm(V.add(V.add(V.mul(l, x), V.mul(u, y)), V.mul(f, z))), m = (a, c) => V.norm(V.lerp(d(...a), d(...c), k)), pel = V.add([0, .07, .17], V.add(V.mul(l, .12), V.mul(u, .37))), che = V.mad(pel, d(-.22, .92, -.26), .47), cL = m([-.10, .12, .98], [.30, .30, .90]), sL = V.mad(che, cL, .175), sR = V.mad(che, cL, -.175);
  return Object.assign({}, b, { pel, hipAx: d(.42, -.10, .90), che, shAx: cL, sp: V.mul(d(.5, 0, -.3), .045), head: V.mad(che, d(-.30, .78, -.34), .19), look: d(-.52, -.52, -.62), haL: V.mad(sL, m([.12, .12, .98], [.34, .66, .66]), .55), elL: d(.4, -.5, .6), ftR: V.add(b.ftR, [0, 0, -.09]), haR: V.mad(sR, m([-.34, .04, -.94], [-.42, -.80, -.36]), .53), elR: d(-.2, .3, -1), knL: d(-.86, .25, .42), knR: d(-.60, .75, -.10) });
}
/* The frontside snap, after Alessandro's stills, on top of the pose above. a = THE position of the snap, his still 7, held for more than .6 s while the tail slides: chest and hips stay behind, wound up against the board, the back leg long, the front knee deep, both arms up with bent elbows, eyes down to the tail.
   w = then the weight sits back over the tail. r = the way out: low, the front arm down in front of her, the back foot moves up, eyes and chest go where the board goes. s = seconds in the position (she keeps working in it, never frozen). Board axes */
/* The wind-up before the kick (stills 1 to 4): no big swing of the arms. She gets lower, the chest turns back against the turn that comes, the back hand stays bent next to the head, the front hand low in front. k = how much, g 0..1 = from the climb into the turn */
function poseSnapWind(p, k, g) {
  const o = Object.assign({}, p), sp = V.norm(V.sub(p.che, p.pel)), tr = -lerp(.25, .85, g), mv = [0, -.14 * g, -.04 * g], C = V.add(p.che, mv); o.pel = V.add(p.pel, mv); o.che = C; o.head = V.add(p.head, mv); o.shAx = rotAx(p.shAx, sp, tr); o.hipAx = rotAx(p.hipAx, [0, 1, 0], -.10 * g);
  o.haR = V.add(C, V.lerp([-.42, .30, -.16], [-.27, .10, .02], g)); o.haL = V.add(C, [.30, -.36, .42]); o.elR = V.norm([-.5, -.5, -.7]); o.elL = V.norm([.6, -.7, -.2]); return blendPose(p, o, k);
}
/* THE position of the frontside snap, after his photo (a goofy surfer, mirrored): the board points down the face on its heel rail, the tail throws the lip. The hips hang far out beside the board, low, level with the front foot: the front leg is folded up, the back leg pushed through, nearly straight to the tail. The chest is open to the beach, both arms are up, the eyes go down to the board.
   Worked out in 3D from the photo, axes of the photo: x = to the right in the picture, y = up, z = to the camera, metres from the front ankle. u = up in board axes */
const FKZ = [-.55, .16, .81], FKU = [-.61, .55, -.54];
function poseFrontKick(b, t, u) {
  const U = V.norm(V.lerp(FKU, u, .85)), Z = V.norm(V.mad(FKZ, U, -V.dot(FKZ, U))), X = V.cross(U, Z), d = (x, y, z) => V.add(V.add(V.mul(X, x), V.mul(U, y)), V.mul(Z, z)), n = (x, y, z) => V.norm(d(x, y, z)), at = (x, y, z) => V.add(b.ftL, d(x, y, z)), y = .008 * Math.sin(t * 11);
  return Object.assign({}, b, { pel: at(.47, .035 + y, -.12), hipAx: n(.75, -.35, .45), che: at(.675, .455 + y, -.10), shAx: n(.92, -.26, .12), sp: d(.02, 0, -.03), head: at(.63, .615 + y, -.02), look: n(-.35, -.55, .75),
    haR: at(.30, 1.00 + 2 * y, .02), elR: n(-.8, -.3, .1), haL: at(.86, .84 - 2 * y, .10), elL: n(.75, -.2, .5), ftR: [-.02, .078, b.ftL[2] - .68], knL: n(-.30, .60, .75), knR: n(-.10, .60, .70), toL: V.norm([-.97, 0, .22]), toR: V.norm([-.99, 0, .10]) });
}
function poseSnapPhases(p, a, w, r, s, u) {
  const U = [0, 1, 0], o = Object.assign({}, p), sp = V.norm(V.sub(p.che, p.pel)), tr = .36 * r, mv = [.03 * r, -.02 * w - .12 * r, -.13 * w - .15 * r], C = V.add(p.che, V.add(mv, [.05 * r, 0, 0])), sw = q => V.add(C, rotAx(V.sub(p[q], p.che), sp, tr));
  o.pel = V.add(p.pel, mv); o.che = C; o.head = sw("head"); o.hipAx = rotAx(p.hipAx, U, .40 * r); o.shAx = rotAx(p.shAx, sp, tr); o.elL = rotAx(p.elL, sp, tr); o.elR = rotAx(p.elR, sp, tr); o.knL = rotAx(p.knL, U, .10 * r); o.knR = V.norm(V.lerp(p.knR, [-.95, .20, .14], .5 * r));
  o.haL = V.lerp([-.30, .64, -.10], [-.09, .63, .24], r); o.elL = V.norm(V.lerp([.55, -.70, .20], [.75, -.60, 0], r)); o.haR = V.add(sw("haR"), V.mul([-.06, .04, .06], r)); o.ftR = V.add(p.ftR, [0, 0, .09 * r]); o.look = V.norm(V.lerp(p.look, [-.42, -.30, .86], r)); if (a < .004) return o;
  const g = ss(0, .6, s), y = -.035 * g + .008 * Math.sin(s * 11), K = { pel: [.14, .43 + y, .19], che: [.05, .85 + y, .04 - .02 * g], hipAx: V.norm([-.45, .01, .89]), shAx: V.norm([-.87, -.17 - .05 * g, .34]), sp: p.sp, head: [.03, 1.02 + y, -.05 - .02 * g], look: V.norm([-.30, -.51, -.73]), haL: [-.49, .97 + 1.5 * y, -.15], haR: [.54, 1.19 + 2 * y, -.34], elL: rotAx(p.elL, sp, -1.2), elR: rotAx(p.elR, sp, -1.2), ftL: [-.01, p.ftL[1], .19], ftR: p.ftR, knL: V.norm([-.92, .40, .08]), knR: V.norm([-.95, .17, .14]), toL: [-.99, 0, .14], toR: [-.98, 0, .19] };
  const q = blendPose(o, u ? poseFrontKick(o, s, u) : K, a), b = s < .05 ? .10 * 4 * a * (1 - a) : 0; if (b > .002) for (const k of ["pel", "che", "head", "haL", "haR"]) q[k] = V.add(q[k], [b, 0, 0]); return q; // on the way there the hips swing out to the heel side
}
/* The backside snap while the tail slides (photo): legs only half bent, folded far forward over the toes, the front elbow high and the hand hanging, the back hand reaches down in front of the knees, eyes down past the front foot */
function poseBackSit(u, b) {
  const f = V.norm(V.sub([0, 0, 1], V.mul(u, u[2]))), l = V.cross(u, f), d = (x, y, z) => V.norm(V.add(V.add(V.mul(l, x), V.mul(u, y)), V.mul(f, z))), pel = V.add([0, .07, -.12], V.add(V.mul(l, .20), V.mul(u, .56))), che = V.mad(pel, d(-.72, .48, .40), .47), cL = d(-.05, .30, .95), sL = V.mad(che, cL, .175), sR = V.mad(che, cL, -.175);
  return Object.assign({}, b, { pel, hipAx: d(.10, 0, .99), che, shAx: cL, sp: V.mul(d(.3, .9, 0), .06), head: V.mad(che, d(-.74, .20, .42), .19), look: d(-.60, -.72, .34), haL: V.mad(sL, d(-.30, -.38, .86), .37), elL: d(.1, 1, .5), haR: V.mad(sR, d(-.52, -.80, .34), .54), elR: d(-.2, .2, -1), knL: d(-.80, .40, .45), knR: d(-.80, .40, .10) });
}
/* The backside snap when the tail is kicked round, after his photo: the board points down the face, the tail is still up in the lip, and she hangs there for more than half a second. Seen from the board the hips are over the middle, the body is folded forward over the toes and towards the nose, the front knee far over the toes, the back leg folded in with the shin flat and pushed through to the tail. Both arms hang down round as a C, the front hand next to the front knee, the back hand further out.
   Hips stay with the board, but the shoulders are turned strongly to the left, the front shoulder pulled back: the chest opens to the beach and the back shoulder reaches out past the head.
   Worked out in 3D from the photo. All in the axes of the photo: x = to the right in the picture, y = up, z = to the camera, metres from the front ankle. u = up in board axes: so the body hangs right in the air, however far the board is over. t = clock, she keeps working a little */
const BKZ = [.589, .168, .790], BKU = [.38, .81, -.45];
function poseBackKick(b, t, u) {
  const U = V.norm(V.lerp(BKU, u, .96)), Z = V.norm(V.mad(BKZ, U, -V.dot(BKZ, U))), X = V.cross(U, Z), d = (x, y, z) => V.add(V.add(V.mul(X, x), V.mul(U, y)), V.mul(Z, z)), n = (x, y, z) => V.norm(d(x, y, z)), at = (x, y, z) => V.add(b.ftL, d(x, y, z)), y = .008 * Math.sin(t * 11);
  return Object.assign({}, b, { pel: at(-.21, .67 + y, -.27), hipAx: n(.55, .10, .83), che: at(-.60, .62 + y, -.04), shAx: n(.95, .05, .30), sp: d(-.04, -.05, -.02), head: at(-.625, .755 + y, .08), look: n(.22, -.42, .88),
    haL: at(-.36, .15 + 2 * y, .10), elL: n(.5, .1, .6), haR: at(-.96, .31 - 2 * y, .12), elR: n(-.8, .5, -.1), ftR: [-.02, .078, b.ftL[2] - .68], knL: V.norm([-.90, .25, .35]), knR: V.norm([-.70, .10, .75]), toL: V.norm([-.95, 0, .30]), toR: V.norm([-.99, 0, .05]) });
}
/* THE frame of the vertical backside top turn, after his photo: the board stands straight up, the nose through the lip, the tail about to be kicked. She sits very low and tight over the tail, back to the beach and the curl, the shoulders already turned, the front arm over the head up to the front rail, the back arm bent close to the hip, the head turned along the wave.
   Worked out in 3D from the photo, axes of the photo: x = to the right in the picture (open wave), y = up, z = to the camera, metres from the front ankle. u = up in board axes */
const VTZ = [-.46, .78, -.42], VTU = [.37, .60, .71];
function poseBackVert(b, t, u) {
  const U = V.norm(V.lerp(VTU, u, .85)), Z = V.norm(V.mad(VTZ, U, -V.dot(VTZ, U))), X = V.cross(U, Z), d = (x, y, z) => V.add(V.add(V.mul(X, x), V.mul(U, y)), V.mul(Z, z)), n = (x, y, z) => V.norm(d(x, y, z)), at = (x, y, z) => V.add(b.ftL, d(x, y, z));
  return Object.assign({}, b, { pel: at(-.13, -.22, .43), hipAx: n(.10, .62, -.75), che: at(-.04, .235, .42), shAx: n(-.24, .55, -.80), sp: d(-.03, 0, .03), head: at(.05, .36, .36), look: n(.85, -.30, .30),
    haL: at(.15, .58, .10), elL: n(-.50, .85, .15), haR: at(-.01, -.10, .62), elR: n(-.55, -.25, .60), ftR: [-.01, .078, b.ftL[2] - .68], knL: n(.75, .30, .45), knR: n(.35, .85, .20), toL: V.norm([-.97, 0, .20]), toR: V.norm([-.99, 0, .05]) });
}
/* On the nose of a longboard, origin = where the feet are. k = 0 hang five (one foot at the tip) .. 1 hang ten (both), standing tall, slightly arched, arms low and quiet */
function poseNose(k, t) {
  const s = .03 * Math.sin(t * 1.3), b = .025 * Math.sin(t * 1.9 + 1), bk = lerp(-.40, -.02, k); return { pel: [s, .845 - .05 * (1 - k), lerp(-.21, -.10, k)], hipAx: V.norm([1, 0, lerp(-.55, -.08, k)]), che: [s * 1.6, 1.30 - .05 * (1 - k), lerp(-.25, -.17, k)], shAx: V.norm([1, 0, lerp(-.35, -.05, k)]), sp: [0, 0, .035], head: [s * 1.8, 1.49 - .05 * (1 - k), lerp(-.20, -.12, k)], look: [0, -.12, 1],
    haL: [.40 + b, .94 + b, -.12], haR: [-.42 + b, .92 - b, -.24], ftL: [.075, .012, .02], ftR: [-.085, .010, bk], knL: [.15, 0, 1], knR: [-.35, 0, 1], elL: [.5, -.4, -1], elR: [-.5, -.4, -1], toL: [.08, -.10, 1], toR: V.norm([lerp(-.9, -.10, k), -.05 * k, 1]) };
}
/* walking to the nose, one foot across the other. ph = step phase */
function poseCross(ph, t) { const p = poseNose(.3, t), c = Math.sin(ph), l = Math.max(0, Math.cos(ph)), r = Math.max(0, -Math.cos(ph)); return Object.assign(p, { hipAx: V.norm([1, 0, -.75]), shAx: V.norm([1, 0, -.55]), ftL: [.02 + .05 * l, .012 + .07 * l, .22 * c], ftR: [-.02 - .05 * r, .012 + .07 * r, -.22 * c - .04], toL: [-.75, 0, .7], toR: [-.8, 0, .6] }); }
/* Duck dive in two phases.
   LOAD (Space held): arms grip the rails and push the front of the board down. The longer the hold, the more weight on the front and the higher the back leg goes.
   GO (Space released): the board slides under, levels out, and comes up nose first. q = load 0..1 decides depth and duration. */
const diveDepth = q => lerp(.62, 1.75, q), diveTime = q => lerp(1.35, 2.5, q);
const loadKey = (q, t) => ({ depth: .07 + .22 * q, pitch: lerp(2, -9 - 27 * q, ss(0, .34, t)) * Math.PI / 180, push: ss(0, .30, t), kick: q, tail: 1, flat: 0, hd: ss(.02, .32, t) }); // hd = head up: she keeps an eye on the wave over the water until she lets go
/* a smooth line through the points [u, value]: never stops in between, so the movements flow into each other */
function curve(K, u) { let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; const sl = j => (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]), tg = j => { if (j <= 0 || j >= K.length - 1) return 0; const a = sl(j - 1), b = sl(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }, h = K[i + 1][0] - K[i][0], t = clamp((u - K[i][0]) / h, 0, 1), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * K[i][1] + (t3 - 2 * t2 + t) * h * tg(i) + (3 * t2 - 2 * t3) * K[i + 1][1] + (t3 - t2) * h * tg(i + 1); }
/* takes the last corners off the dive: the body follows its target a little late. out = coming back to paddling */
function smoothDive(p, dt, out) { const s = P.sm; if (!s || G.t - s.t > .05) { P.sm = { t: G.t, p: actor.pose && actor.pose.pel ? actor.pose : p, e: .5 }; return P.sm.p; } s.p = blendPose(s.p, p, 1 - Math.exp(-dt * (out ? 9 : 15))); s.t = G.t; s.e = out ? s.e - dt : .5; return s.p; }
/* after the release, from photos: nose steeply down with straight arms - one foot on the tail pad levels the board, hips high, the other leg up - gliding flat under the wave, body free above the board, legs trailing - board angled up, pulled to the surface */
function diveKey(e, q, stuck) { // e = seconds since release
  const u = clamp(e / diveTime(q), 0, 1), a = loadKey(q, 1), top = diveDepth(q), lev = ss(.03, .27, u) * (1 - ss(.27, .56, u)), gl = ss(.27, .56, u) * (1 - ss(.72, 1, u));
  const r = { depth: curve([[0, a.depth], [.18, lerp(a.depth, top, .55)], [.40, top], [.60, top * .93], [.80, top * .46], [.93, top * .10], [1, .05]], u), push: 1 - ss(.27, .58, u), kick: lerp(q, 1, ss(0, .22, u)) * (1 - ss(.27, .60, u)), tail: lev, flat: 0, lev, gl, up: ss(.46, .78, u), hd: 1 - ss(0, .12, u) };
  r.u = u; r.pitch = curve([[0, a.pitch], [.09, a.pitch - .13 - .08 * (1 - q)], [.33, .0], [.52, .15], [.71, .40 + .24 * q], [.88, .14], [1, .03]], u);
  if (stuck) { const k = ss(.62, 1, u); r.depth = stuck.depth * (1 - k); r.pitch = lerp(stuck.pitch, .03, ss(.62, .9, u)); r.kick = stuck.kick * (1 - k); r.push = lerp(stuck.push, 0, k); r.lev = r.gl = 0; } // nose was in the sand: just floats up from there
  return r;
}
function poseDive(k, ph) {
  const base = poseProne(0, ph);
  // world directions "up" and "back" seen from the pitched board
  const c = Math.cos(k.pitch), s = Math.sin(k.pitch), toLocal = (y, z) => [0, y * c - z * s, y * s + z * c], add = (a, ...b) => b.reduce(V.add, a);
  const pushP = { // arms locked, shoulders over the hands, hips hanging a little lower
    pel: [0, .47, -.31], hipAx: [1, .10, 0], che: [0, .60, .20], shAx: [1, 0, 0], sp: [0, -.04, .01], head: [0, .66, .39], look: [0, -.30, 1], haL: [.235, .075, .32], haR: [-.235, .075, .32],
    ftL: [.05, .085, -.72], ftR: [-.09, .20, -1.12], knL: [.25, .2, 1], knR: [0, -1, .2], elL: [1, 0, -.35], elR: [-1, 0, -.35], toL: [0, -.1, 1], toR: [0, 0, -1] };
  const kd = V.norm(toLocal(.90, -.42)), kickFt = V.add(V.add(pushP.pel, [-.10, 0, 0]), V.mul(kd, .885)); // straight leg, steeply up and back
  const kickP = Object.assign({}, pushP, { pel: [0, .51, -.31], ftR: kickFt, knR: V.cross([-1, 0, 0], kd), toR: V.norm(V.add(kd, [0, 0, -.25])), hipAx: [1, -.28, 0] });
  let p = blendPose(base, blendPose(pushP, kickP, k.kick), Math.max(k.push, k.kick * .9));
  if (k.lev > .01) { // the foot stamps on the pad: hips over it as high as they go, that leg long, arms still straight
    const pel = [0, .655, -.52], kl = V.norm(toLocal(.62, -.78)), lv = Object.assign({}, pushP, { pel, hipAx: [1, -.26, 0], che: [0, .53, -.05], sp: [0, .05, 0], head: [0, .505, .14], look: [0, -.08, 1], ftL: [.04, .085, -.70], knL: [.15, .1, 1], toL: [0, -.05, 1], ftR: add(pel, [-.10, 0, 0], V.mul(kl, .87)), knR: V.cross([-1, 0, 0], kl), toR: V.norm(V.add(kl, [0, 0, -.2])) }); p = blendPose(p, lv, k.lev);
  }
  if (k.gl > .01) { // under the wave, after Alessandro's stills: she pulls herself flat onto the board, chest just above the deck, the arms stretched out ahead to the rails, the legs trail behind with the knees a little bent. Towards the surface she slides forward again
    const u = k.u === undefined ? .6 : k.u, w = .025 * Math.sin(ph * 1.6), z = lerp(.02, .24, ss(.66, .96, u)), y = .03 * ss(.50, .62, u) * ss(.92, .74, u), che = [0, .195 + y, z], pel = [0, .235 + y * .5, z - .465], f = s => [s * .09, .50 - .16 * ss(.70, .95, u) + s * .05 + w * s, pel[2] - lerp(.62, .76, ss(.70, .95, u))];
    p = blendPose(p, Object.assign({}, base, { pel, hipAx: [1, .03 * Math.sin(ph), 0], che, shAx: [1, 0, 0], sp: [0, -.03, 0], head: [0, .325 + y, z + .185], look: toLocal(lerp(.06, .45, k.up || 0), 1), haL: [.205, .075, z + .36], haR: [-.205, .075, z + .39], elL: [1, .15, -.35], elR: [-1, .15, -.35], ftL: f(1), ftR: f(-1), knL: [.25, -1, .2], knR: [-.25, -1, .2], toL: V.norm([0, .45, -1]), toR: V.norm([0, .45, -1]) }), k.gl);
  }
  if (k.hd > .01) { const hd = k.hd, up = toLocal(.10, 0), che = V.add(p.che, V.mul(up, .35 * hd)); p = Object.assign({}, p, { che, head: V.lerp(p.head, V.add(che, toLocal(.185, .085)), hd), look: V.norm(V.lerp(p.look, toLocal(.06, .97), hd)) }); } // head up, face a little down, eyes over the water at the wave
  return p;
}
/* cobra: hands flat on the deck next to the ribs, arms pushed out, chest up, hips and legs still on the board. k = 0 flat .. 1 arms straight, ready to jump up */
function poseCobra(k, t, dir = 0) { // after his still: arms long, chest right up, hips and legs stay flat on the board, eyes down the line
  const a = poseProne(0, 0), br = .008 * Math.sin(t * 9) * k; // the arms tremble a little under the load
  return lookLine(blendPose(a, Object.assign({}, a, { pel: [0, .172, -.215], che: [0, .555 + br, .055], sp: [0, -.10, .05], shAx: [1, 0, -.10 * dir], head: [0, .765 + br, .115], look: [0, -.02, 1], haL: [.205, .082, .30], haR: [-.205, .082, .30], elL: [.8, 0, -.8], elR: [-.8, 0, -.8] }), ss(0, .75, k)), dir, .75 + .25 * k);
}
/* head turned to where the wave runs: left on a left, right on a right, a little up the face */
function lookLine(p, dir, k) { if (!dir || k < .01) return p; const y = p.look, n = V.norm([dir * .66, .17, .74]); return Object.assign({}, p, { look: V.norm(V.lerp(y, n, k)), head: V.add(p.head, [dir * .012 * k, 0, 0]) }); }
function posePopup(u, up, dir = 0) { // u 0..1: 0 - .28 push up to the cobra, - .54 the hips drive up over the hands, - .80 the legs come through under the body, - 1 stand
  const a = poseProne(0, 0), push = poseCobra(1, 0), st = poseStand(up, .95, 0, .3, 0, 0);
  const pike = Object.assign({}, push, { pel: [0, .635, -.29], hipAx: V.norm([1, 0, .15]), che: [0, .575, .155], shAx: [1, 0, .05], sp: [0, .055, 0], head: [0, .70, .325], look: [0, -.10, 1], haL: [.235, .08, .27], haR: [-.235, .08, .25], elL: [1, 0, -.5], elR: [-1, 0, -.5], ftL: [.07, .20, -.66], ftR: [-.05, .12, -.94], knL: [.15, -.35, 1], knR: [-.1, -.45, 1], toL: [0, -.95, .1], toR: [0, -.95, -.2] });
  const tuck = Object.assign({}, st, { pel: [-.02, .51, -.22], sp: [0, .03, 0], che: [0, .59, .15], head: [0, .73, .31], haL: [.24, .08, .29], haR: [-.24, .08, .22], hipAx: V.norm([.8, 0, .6]), shAx: [1, 0, .2] });
  let p = u < .28 ? blendPose(a, push, ss(0, .28, u)) : u < .54 ? blendPose(push, pike, ss(.28, .54, u)) : u < .80 ? blendPose(pike, tuck, ss(.54, .80, u)) : blendPose(tuck, st, ss(.80, 1, u));
  if (u > .54 && u < .80) { const h = .07 * Math.sin(Math.PI * (u - .54) / .26); p = Object.assign({}, p, { ftL: V.add(p.ftL, [0, h, 0]), ftR: V.add(p.ftR, [0, h * .6, 0]) }); } // the feet are carried through, not dragged over the deck
  return lookLine(p, dir, lerp(1, .55, ss(.7, 1, u)));
}
/* feet first, straight as a pencil: hands beside the hips, toes pointed, to get as deep as possible */
const posePencil = () => ({ pel: [0, -.55, 0], hipAx: [1, 0, 0], che: [0, -.08, 0], shAx: [1, 0, 0], sp: [0, 0, 0], head: [0, .12, .03], look: [0, .02, 1], haL: [.205, -.62, .03], haR: [-.205, -.62, .03], ftL: [.055, -1.47, .0], ftR: [-.055, -1.47, -.02], knL: [.05, 0, 1], knR: [-.05, 0, 1], elL: [.7, 0, -1], elR: [-.7, 0, -1], toL: [.02, -.95, .3], toR: [-.02, -.95, .3] });
function poseTumble(t) { const w = (a, b) => Math.sin(t * a + b); return Object.assign(poseProne(0, 0), { pel: [0, 0, -.2], sp: [0, .05 * w(3, 0), 0], che: [.05 * w(5, 0), .12 * w(4, 1), .27], head: [0, .10 + .1 * w(6, 2), .52], haL: [.45 + .1 * w(6, 0), .35 * w(5, 1), .5], haR: [-.45, .35 * w(5.5, 3), .45], ftL: [.24, .3 * w(4.4, 1), -.95], ftR: [-.24, .3 * w(4.9, 4), -.9], knL: [0, -1, .4], knR: [0, -1, .4] }); }

/* Walking upright, origin on the ground. ph = gait phase, k = 0 standing .. 1 full stride */
function poseWalk(ph, k) {
  const leg = (s, a) => { const c = Math.sin(a), sw = Math.max(0, Math.cos(a)); return [s * .085, .02 + .13 * sw * k, .02 + .33 * c * k]; }, bob = .018 * Math.cos(ph * 2) * k, L = leg(1, ph), Rr = leg(-1, ph + Math.PI), sn = Math.sin(ph) * k;
  return { pel: [0, .940 + bob, 0], hipAx: V.norm([1, 0, -.18 * sn]), che: [.01, 1.415 + bob, .045], shAx: V.norm([1, .03, .16 * sn]), sp: [0, 0, .015], head: [.01, 1.605 + bob, .08], look: [.05, -.03, 1],
    haL: [.27, .86 + .05 * Math.abs(sn), .06 - .26 * sn], haR: [-.30, .86, .10], ftL: L, ftR: Rr, knL: [.05, 0, 1], knR: [-.05, 0, 1], elL: [.4, -.2, -1], elR: [-1, 0, -.35], toL: V.norm([.12, -.5 * Math.max(0, -Math.sin(ph)) * k, 1]), toR: V.norm([-.12, -.5 * Math.max(0, Math.sin(ph)) * k, 1]) };
}
/* k = careful steps on rocks: knees soft, looking down, the free arm out for balance. s = a stumble: she pitches forward, one foot slips away (d = which), the arm flies up */
function poseRocks(p, k, s, d, e = 1) { // e = -1: a wave pushes her, so she goes over backwards
  if (e < 0) { const q = Object.assign({}, poseRocks(p, k, 0, d)); q.pel = V.add(q.pel, [.02 * d * s, -.12 * s, -.10 * s]); q.che = V.add(q.che, [.06 * d * s, -.17 * s, -.30 * s]); q.head = V.add(q.head, [.06 * d * s, -.18 * s, -.34 * s]); q.haL = V.lerp(q.haL, V.add(q.che, [.50, .22, .20]), s); q.elL = V.norm([.5, -.5, -.6]); const h = d > 0 ? "ftL" : "ftR"; q[h] = V.add(p[h], [.06 * d * s, .16 * s, .26 * s]); return q; }
  const q = Object.assign({}, p), a = .55 * k + s, L = d > 0; q.pel = V.add(p.pel, [.02 * d * s, -.07 * k - .13 * s, -.03 * k - .05 * s]); q.che = V.add(p.che, [.09 * d * s, -.09 * k - .22 * s, .07 * k + .23 * s]); q.head = V.add(p.head, [.11 * d * s, -.10 * k - .27 * s, .11 * k + .32 * s]); q.look = V.norm([.05, -.75 * k - .2 * s, .8]);
  q.haL = V.add(q.che, V.lerp([.44, -.22, .12], [.56, .24, .14], s)); q.haL = V.lerp(p.haL, q.haL, Math.min(1, a)); q.elL = V.norm([.5, -.5, -.6]); q.haR = V.add(p.haR, [0, -.09 * k - .12 * s, .05 * k + .08 * s]); q[L ? "ftL" : "ftR"] = V.add(p[L ? "ftL" : "ftR"], [.13 * d * s, .10 * s, .20 * s]); return q;
}
/* knocked over in shallow water, origin on the ground. a = 1 thrown back, feet in the air, 0 = sitting on her backside, one hand behind her. fw = the wave came from behind: on hands and knees. w = -1..1 wobble of the water, h = where the right hand holds the board */
function poseDown(a, fw, w, h) {
  const n = V.norm, sit = fw ? { pel: [0, .43, -.20], che: [.02 * w, .56, .30], head: [.03 * w, .66, .53], look: n([.1 * w, -.25, 1]), haL: [.24, .05, .42], ftL: [.13, .06, -.62], ftR: [-.12, .06, -.56], knL: [.05, -1, .5], knR: [-.05, -1, .5], elL: n([1, 0, -.5]), toL: [0, -.3, -1], toR: [0, -.3, -1], sp: [0, .03, 0] }
    : { pel: [0, .135, -.26], che: [.04 * w, .60, -.44 + .03 * w], head: [.06 * w, .80, -.38 + .04 * w], look: n([.12 * w, .02, 1]), haL: [.34, .06, -.66], ftL: [.17, .07, .40], ftR: [-.14, .07, .30], knL: [.18, 1, .2], knR: [-.15, 1, .2], elL: n([.6, .1, -1]), toL: n([.15, .55, 1]), toR: n([-.1, .5, 1]), sp: [0, 0, -.035] };
  const fall = fw ? { pel: [0, .72, -.05], che: [0, 1.02, .30], head: [0, 1.10, .50], look: n([0, -.4, 1]), haL: [.34, .80, .72], ftL: [.12, .10, -.42], ftR: [-.12, .22, -.55], knL: [.05, -.3, 1], knR: [-.05, -.3, 1], elL: [.8, 0, -.5], toL: [0, -.7, .7], toR: [0, -.9, .3], sp: [0, .02, 0] }
    : { pel: [0, .50, -.30], che: [0, .90, -.55], head: [0, 1.07, -.52], look: n([.1, .12, 1]), haL: [.60, 1.10, -.30], ftL: [.18, .36, .42], ftR: [-.15, .24, .46], knL: [.12, 1, .5], knR: [-.12, 1, .5], elL: [.6, -.5, -.5], toL: n([.1, .8, .8]), toR: n([-.1, .7, .8]), sp: [0, 0, -.04] };
  const o = { hipAx: [1, 0, 0], shAx: n([1, .10 * w, 0]), haR: h, elR: n([-1, -.3, -.4]) }; return blendPose(Object.assign({}, sit, o), Object.assign({}, fall, o), a);
}
/* how the upper body has moved from pose a to pose b: what she holds under the arm goes with it, so that the arm never cuts through the board. Returns [point, direction] */
function torsoMove(a, b) {
  const fr = p => { const Y = V.norm(V.sub(p.che, p.pel)), Z = V.norm(V.cross(p.shAx, Y)); return [V.cross(Y, Z), Y, Z]; }, A = fr(a), B = fr(b), d = v => { const q = A.map(e => V.dot(e, v)); return V.add(V.add(V.mul(B[0], q[0]), V.mul(B[1], q[1])), V.mul(B[2], q[2])); }; return [v => V.add(b.che, d(V.sub(v, a.che))), d];
}
/* jogging with the board under the arm: long stride, heel up behind, knee up in front, free arm pumps. hi = extra knee lift for running through water */
function poseRun(ph, hi) {
  const leg = (s, a) => { const c = Math.sin(a), sw = Math.max(0, Math.cos(a)), bk = Math.max(0, -c); return [s * .08, .03 + (.20 + .24 * hi) * sw + .20 * bk * bk, .03 + .47 * c]; }, sn = Math.sin(ph), bob = .045 * Math.cos(ph * 2 + .5), L = leg(1, ph), Rr = leg(-1, ph + Math.PI);
  return { pel: [0, .915 + bob, -.02], hipAx: V.norm([1, 0, -.26 * sn]), che: [.01, 1.375 + bob, .11], shAx: V.norm([1, .03, .20 * sn]), sp: [0, 0, .02], head: [.01, 1.565 + bob, .19], look: [.02, -.02, 1], haL: [.27 - .06 * Math.abs(sn), 1.10 - .10 * sn + bob, .20 - .34 * sn], haR: [-.30, .87 + bob * .6, .13], ftL: L, ftR: Rr, knL: [.04, .15, 1], knR: [-.04, .15, 1], elL: [.35, -.3, -1], elR: [-1, 0, -.35], toL: V.norm([.08, -.95 * Math.max(0, -Math.sin(ph)), 1]), toR: V.norm([-.08, -.95 * Math.max(0, Math.sin(ph)), 1]) };
}
/* board under the right arm, nose forward, deck against the body (matrix columns in body space) */
const CARRY = { X: [0, -1, 0], Y: [1, 0, 0], Z: [0, .07, 1], P: [-.265, 1.06, .06] };

// ================= body mesh =================
/* The body is built new every frame from the pose: tubes with muscle profiles for torso and limbs, plus ready-made heads, hands and feet that are only moved.
   LK = look of the surfer being built (colours), DET = detail 1 (you) or .55 (the others) */
const BODY_MAX = 84000, bodyBuf = new Float32Array(BODY_MAX * 10), body = makeVAO(bodyBuf, [3, 3, 4], gl.DYNAMIC_DRAW); let bodyN = 0;
const suit = (c, a) => ({ top: [...c, .5], sh: [...c, .5], top2: [...a, .5], sh2: [...a, .5], sl: 1, long: 1 }); // full wetsuit: main colour, colour of the panels
let PANIC = 0; // 1 = draw this face with wide eyes and an open mouth
const LOOKS_S = [ // everybody wears a wetsuit
  { fem: 1, skin: [.80, .56, .43, .35], hair: [.50, .34, .19, .3], ...suit([.10, .22, .32], [.92, .45, .32]), pan: [.50, .66, .74, .5], cap: [.93, .89, .80, .15], brim: [.92, .45, .32, .15] }, // you
  { skin: [.80, .58, .46, .35], hair: [.62, .47, .27, .3], ...suit([.10, .11, .13], [.75, .22, .16]) },
  { skin: [.45, .29, .21, .35], hair: [.09, .07, .06, .3], ...suit([.12, .16, .28], [.88, .68, .22]) },
  { skin: [.74, .49, .36, .35], hair: [.16, .11, .08, .3], ...suit([.25, .28, .30], [.20, .58, .66]), cap: [.80, .78, .72, .15], brim: [.60, .20, .16, .15] },
  { skin: [.66, .43, .31, .35], hair: [.12, .09, .07, .3], ...suit([.10, .18, .15], [.55, .66, .40]) },
  { fem: 1, skin: [.72, .47, .34, .35], hair: [.14, .09, .07, .3], ...suit([.10, .10, .13], [.86, .66, .25]) },
  { fem: 1, skin: [.84, .62, .50, .35], hair: [.70, .54, .32, .3], ...suit([.36, .12, .22], [.95, .82, .74]) },
  { stu: 1, skin: [.78, .55, .44, .35], hair: [.36, .24, .15, .3], ...suit([.07, .08, .10], [.07, .08, .10]), top: [.98, .84, .06, .4], top2: [.98, .84, .06, .4] }, // surf students: yellow rash vest over the wetsuit, sunscreen all over the face
  { stu: 1, fem: 1, skin: [.80, .57, .46, .35], hair: [.58, .40, .22, .3], ...suit([.07, .08, .10], [.07, .08, .10]), top: [.98, .84, .06, .4], top2: [.98, .84, .06, .4] },
  { vest: 1, skin: [.70, .46, .33, .35], hair: [.30, .21, .13, .3], ...suit([.07, .08, .10], [.07, .08, .10]), top: [.82, .09, .08, .4], top2: [.82, .09, .08, .4], cap: [.95, .95, .93, .15], brim: [.82, .09, .08, .15] }, // the coach: red lycra over the wetsuit, surf cap
  /* the avatars, 10 and 11: the friend of a two-player game wears these. The own one is copied into look 0, see setAvatar */
  { av: "sarah", fem: 1, skin: [.80, .56, .43, .35], hair: [.80, .565, .36, .15], ...suit([.10, .22, .32], [.92, .45, .32]), pan: [.50, .66, .74, .5] },
  { av: "alex", skin: [.67, .43, .31, .35], hair: [.085, .062, .052, .3], ...suit([.050, .056, .064], [.125, .145, .115]), beard: [.075, .058, .052, .3], curl: 1, zinc: 1 }, // after his photo: dark curls, short full beard, zinc on nose and cheeks, black wetsuit with olive panels
  { av: "schmutz", skin: [.72, .47, .36, .35], hair: [.42, .30, .19, .2], ...suit([.095, .125, .110], [.80, .62, .25]), beard: [.30, .16, .09, .3] }, // Dr. Schmutz: hair in a bun, reddish beard, dark green suit
  { av: "tbro", skin: [.71, .47, .36, .35], hair: [.24, .23, .22, .3], ...suit([.050, .068, .125], [.18, .42, .70]), beard: [.30, .28, .27, .3] }, // T-Bro: short greying hair and beard, navy suit with a black chest
]; let LK = LOOKS_S[0], DET = 1, GRAV = [0, -1, 0]; // GRAV = which way is down, seen from the body (for the ponytail)
const LP = new Float32Array(64 * 64 * 3), LN = new Float32Array(64 * 64 * 3), LC = new Float32Array(64 * 64 * 4);
/* rings: [{p, x, y (unit), rx, ry, rb (radius on the -y side), c = colour or function(angle), m = function(angle) -> extra radius}] -> smooth closed tube */
function loft(R, S) {
  const N = R.length, W = S + 1; for (let i = 0; i < N; i++) { const r = R[i], fc = typeof r.c === "function" ? r.c : null, rb = r.rb === undefined ? r.ry : r.rb; for (let k = 0; k <= S; k++) { const a = (k % S) / S * 6.283185, c = Math.cos(a), s = Math.sin(a), e = r.m ? r.m(a) : 0, u = c * (r.rx + e), v = s * ((s > 0 ? r.ry : rb) + e), o = (i * W + k) * 3; for (let j = 0; j < 3; j++) LP[o + j] = r.p[j] + r.x[j] * u + r.y[j] * v; const q = fc ? fc(a) : r.c, h = (i * W + k) * 4; LC[h] = q[0]; LC[h + 1] = q[1]; LC[h + 2] = q[2]; LC[h + 3] = q[3]; } }
  for (let i = 0; i < N; i++) for (let k = 0; k <= S; k++) { const o = (i * W + k) * 3, a = (i * W + (k + 1 > S ? 1 : k + 1)) * 3, b = (i * W + (k ? k - 1 : S - 1)) * 3, c = (Math.min(i + 1, N - 1) * W + k) * 3, d = (Math.max(i - 1, 0) * W + k) * 3, ux = LP[a] - LP[b], uy = LP[a + 1] - LP[b + 1], uz = LP[a + 2] - LP[b + 2], vx = LP[c] - LP[d], vy = LP[c + 1] - LP[d + 1], vz = LP[c + 2] - LP[d + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const p = R[i].p, l = Math.hypot(x, y, z) || 1, f = x * (LP[o] - p[0]) + y * (LP[o + 1] - p[1]) + z * (LP[o + 2] - p[2]) < 0 ? -1 / l : 1 / l; LN[o] = x * f; LN[o + 1] = y * f; LN[o + 2] = z * f; }
  for (let i = 1; i < N; i++) for (let k = 0; k < S; k++) { if (bodyN + 6 > BODY_MAX) return; const a = (i - 1) * W + k, b = a + 1, d = i * W + k, c = d + 1; for (const q of [a, b, c, a, c, d]) { const o = bodyN++ * 10, t = q * 3, h = q * 4; bodyBuf[o] = LP[t]; bodyBuf[o + 1] = LP[t + 1]; bodyBuf[o + 2] = LP[t + 2]; bodyBuf[o + 3] = LN[t]; bodyBuf[o + 4] = LN[t + 1]; bodyBuf[o + 5] = LN[t + 2]; bodyBuf[o + 6] = LC[h]; bodyBuf[o + 7] = LC[h + 1]; bodyBuf[o + 8] = LC[h + 2]; bodyBuf[o + 9] = LC[h + 3]; } }
}
function ellipsoid(p, x, y, z, rx, ry, rz, c, S = 12, N = 8) { const R = []; for (let i = 0; i <= N; i++) { const a = Math.PI * i / N; R.push({ p: V.mad(p, z, -Math.cos(a) * rz), x, y, rx: Math.max(.0008, Math.sin(a) * rx), ry: Math.max(.0008, Math.sin(a) * ry), c }); } loft(R, S); }
const shd = (c, k) => [c[0] * k, c[1] * k, c[2] * k, c[3]], mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)], gau = (x, s) => Math.exp(-x * x / (s * s));
/* smooth interpolation in a table [t, a, b, ...] */
function tab(T, t, k) { let j = 0; while (j < T.length - 2 && t > T[j + 1][0]) j++; return lerp(T[j][k], T[j + 1][k], ss(T[j][0], T[j + 1][0], t)); }
const tabL = (T, t, k) => { let j = 0; while (j < T.length - 2 && t > T[j + 1][0]) j++; return lerp(T[j][k], T[j + 1][k], clamp((t - T[j][0]) / (T[j + 1][0] - T[j][0]), 0, 1)); };
/* scratches that bleed a little, on an arm or leg: [t along the limb, angle around it, size, how long the blood runs down] */
const bruN = () => P.bru || 0; // how often she has hit the rocks
function scratch(A, K, B, h, T, L) { for (const [t, a, r, run] of L) { const q = limbAt(A, K, B, h, t), c = Math.cos(a), s = Math.sin(a), n = V.norm(V.add(V.mul(q.x, c), V.mul(q.y, s))), z = V.norm(V.cross(q.x, q.y)), p = V.add(q.p, V.add(V.mul(q.x, c * tab(T, t, 1)), V.mul(q.y, s * tab(T, t, 2)))); ellipsoid(p, V.norm(V.cross(z, n)), z, n, r * .75, r * .75 + run, .004, run ? [.38, .035, .03, .3] : [.29, .04, .035, .15], 10, 5); } }
// ---- ready-made parts. Head: x = left, y = up, z = face. Hand: z = fingers, y = back of the hand. Foot: z = toes, y = instep
const HEAD_T = [[-.112, .016, .078, .050], [-.107, .032, .088, .020], [-.096, .041, .092, -.012], [-.078, .049, .090, -.040], [-.055, .055, .088, -.060], [-.025, .064, .087, -.080], [0, .070, .086, -.090], [.025, .0725, .085, -.096], [.05, .0745, .088, -.099], [.075, .073, .083, -.097], [.095, .066, .070, -.087], [.112, .049, .045, -.064], [.122, .028, .016, -.036], [.126, .003, -.008, -.012]]; // y, half width, front, back
const parts3 = new Map();
function capture(f) { const n0 = bodyN; f(); const a = bodyBuf.slice(n0 * 10, bodyN * 10); bodyN = n0; return a; }
function part(name, side) { const key = name + side + LOOKS_S.indexOf(LK) + (LK.av || "") + DET + (PANIC && name === "head" ? "p" : "") + (name === "head" && LK === LOOKS_S[0] && !G.title && P.bru ? "b" + P.bru : ""); let q = parts3.get(key); if (!q) { q = capture(() => PARTS[name](side)); parts3.set(key, q); } return q; }
function put(a, p, X, Y, Z) { const n = a.length / 10; if (bodyN + n > BODY_MAX) return; let o = bodyN * 10; for (let i = 0; i < a.length; i += 10, o += 10) { const x = a[i], y = a[i + 1], z = a[i + 2], nx = a[i + 3], ny = a[i + 4], nz = a[i + 5]; for (let j = 0; j < 3; j++) { bodyBuf[o + j] = p[j] + X[j] * x + Y[j] * y + Z[j] * z; bodyBuf[o + 3 + j] = X[j] * nx + Y[j] * ny + Z[j] * nz; } bodyBuf[o + 6] = a[i + 6]; bodyBuf[o + 7] = a[i + 7]; bodyBuf[o + 8] = a[i + 8]; bodyBuf[o + 9] = a[i + 9]; } bodyN += n; }
const PARTS = {
  head() {
    const hi = DET === 1, NR = hi ? 38 : 16, S = hi ? 46 : 18, X = [1, 0, 0], Y = [0, 0, 1], sk = LK.skin, fe = LK.fem ? 1 : 0, lip = fe ? [sk[0] * .92, sk[1] * .58, sk[2] * .62, .5] : [sk[0] * .93, sk[1] * .72, sk[2] * .74, .4], brow = mixc(sk, LK.hair, fe ? .75 : .8);
    const nose = y => y > .034 ? 0 : y > -.014 ? .021 * Math.pow((.034 - y) / .048, 1.15) : .021 * Math.max(0, 1 - Math.pow((-.014 - y) / .013, 2));
    const relief = (x, y) => (fe ? .66 : 1) * nose(y) * gau(x, lerp(.0085, .0135, ss(.02, -.014, y))) - .0095 * gau(Math.abs(x) - .031, .0135) * gau(y - .021, .0105) + .0045 * gau(Math.abs(x) - .026, .018) * gau(y - .043, .008) + .0045 * gau(Math.abs(x) - .046, .016) * gau(y + .008, .016) + (fe ? 1.25 : 1) * gau(x, .021) * (.0055 * gau(y + .0475, .0055) + .0060 * gau(y + .0595, .006) - .0035 * gau(y + .0535, .0022) - .003 * gau(y + .072, .007)) + .005 * gau(x, .017) * gau(y + .096, .012);
    const bd = LK.beard ? (x, y, z) => { const X1 = Math.abs(x), lips = gau(x, .0175) * Math.min(1, gau(y + .0475, .0042) + gau(y + .0585, .0050)); return Math.max(ss(-.031, -.044, y) * ss(-.112, -.104, y), ss(.004, -.008, y + (.058 - X1) * 1.35) * ss(.030, .040, X1), ss(.053, .058, X1) * ss(.046, .034, y), gau(y + .0345, .0066) * ss(.036, .029, X1)) * ss(-.040, -.022, z) * (1 - .97 * lips); } : null;
    const col = (x, y, z) => { let c = sk; const f = z > .02 ? 1 : 0; if (LK.stu) c = mixc(sk, [.97, .96, .94, .25], (z > .005 ? .93 : .55) * ss(-.112, -.085, y) * ss(.085, .06, y) * (.90 + .10 * Math.sin(x * 160 + y * 90))); if (f) { c = mixc(c, lip, gau(x, fe ? .0175 : .022) * Math.min(1, gau(y + .0475, .005) + gau(y + .059, .0055)) * .85); c = mixc(c, shd(lip, .55), gau(x, .021) * gau(y + .0535, .0018)); c = mixc(c, brow, ss(.010, .016, Math.abs(x)) * ss(.050, .042, Math.abs(x)) * gau(y - .0435 - .003 * fe + .10 * Math.max(0, Math.abs(x) - .034), .0042 - .0014 * fe)); c = shd(c, 1 - .28 * gau(Math.abs(x) - .031, .014) * gau(y - .022, .010) - .25 * gau(Math.abs(x) - .007, .004) * gau(y + .026, .004)); c = mixc(c, [sk[0] * 1.02, sk[1] * .86, sk[2] * .84, .35], .5 * gau(Math.abs(x) - .044, .018) * gau(y + .012, .018) + .5 * gau(x, .012) * gau(y + .010, .012)); } if (LK.zinc && z > .02) c = mixc(c, [.95, .95, .94, .25], .74 * gau(y - .001 + .10 * Math.max(0, Math.abs(x) - .02), .0085) * ss(.055, .046, Math.abs(x)));
      if (bd) { const g = [.40, .38, .36, .3], n = .82 + .36 * (.5 + .5 * Math.sin(x * 900 + y * 400) * Math.sin(y * 1100 - x * 300)); c = mixc(c, shd(mixc(LK.beard, g, .42 * gau(x, .024) * ss(-.066, -.088, y) + .16 * ss(.045, .06, Math.abs(x))), n), (.80 + .14 * gau(x, .03)) * bd(x, y, z)); } return shd(c, y < -.10 ? .82 : 1); };
    const R = [], wr = a => { const d = wrapPi(a - Math.PI / 2); return Math.PI / 2 + d * (.52 + .48 * Math.abs(d) / Math.PI) ; }; // more points on the face
    for (let i = 0; i <= NR; i++) { const y = lerp(-.112, .126, i / NR), w = tab(HEAD_T, y, 1) * (1 - fe * (.10 * ss(-.02, -.075, y) + .02)), zf = tabL(HEAD_T, y, 2), zb = tabL(HEAD_T, y, 3), zc = lerp(zf, zb, .5), d = (zf - zb) / 2; R.push({ y, w, zc, d }); }
    headGrid(R, S, wr, (r, a) => { const c = Math.cos(a), s = Math.sin(a), e = s > 0 ? .86 : 1, x = r.w * Math.sign(c) * Math.pow(Math.abs(c), e); let z = r.zc + r.d * s; if (s > 0) z += relief(x, r.y) + (bd ? .0042 * bd(x, r.y, .05) : 0); if (fe) { const k = ss(-.03, -.10, r.y); z -= (s > 0 ? .007 : 0) * k; } return [x, fe && r.y < -.025 ? -.025 + (r.y + .025) * .82 : r.y, z]; }, fe ? (x, y, z) => col(x, y < -.025 ? -.025 + (y + .025) / .82 : y, z) : col); // softer, shorter jaw
    // hair: a second shell that sinks into the head below the hairline
    const hc = LK.hair, lg = LK === LOOKS_S[1] || LK.fem && (LK === LOOKS_S[0] || LK.av) ? 1 : 0;
    headGrid(R.filter(r => !fe || r.y > -.072).concat([{ y: .1265, w: .001, zc: -.012, d: .001 }]).map((r, i) => i > NR ? r : r), S, a => a, (r, a) => { const c = Math.cos(a), s = Math.sin(a), side = Math.abs(c), hl = s > 0 ? lerp(.030, .074 - .008 * Math.sin(a * 5), ss(.05, .75, s)) : lerp(.018, lg ? -.105 : -.062, ss(0, .7, -s)), k = ss(hl - .004, hl + .012, r.y) * (LK.cap ? 1 - ss(.040, .060, r.y) : 1), tx = .0032 * Math.sin(a * 17 + r.y * 60) + .0022 * Math.sin(a * 31 - r.y * 90) + .003 * Math.sin(r.y * 130 + a * 6) + (LK.curl ? .006 + .010 * ss(.05, .11, r.y) : 0), o = lerp(fe && r.y < -.02 && s > -.2 ? -.03 : -.012, .0105 + .004 * ss(.05, .11, r.y) + (lg && s < 0 ? .006 * ss(0, -.1, r.y) : 0) + tx, k) * Math.min(1, r.w / .034 + .12 * (r.y < .1 ? 1 : 0)); return [(r.w + o) * Math.sign(c) * Math.pow(side, .95), (fe && r.y < -.025 ? -.025 + (r.y + .025) * (s > -.3 ? .35 : .9) : r.y) + (r.y > .1 ? .007 * k : 0), r.zc + (r.d + o) * s]; }, (x, y, z) => { const a = Math.atan2(z, x), q = .5 + .5 * Math.sin(a * 23 + y * 50) * Math.sin(a * 9 - y * 30); return shd(hc, .62 + .62 * q + .25 * ss(.02, .12, y)); });
    if (LK.curl) for (let i = 0; i < (hi ? 46 : 22); i++) { const a = i * 2.39996, y = lerp(.052, .128, Math.pow(hash2(i, 5), .8)), s = Math.sin(a), c = Math.cos(a); if (s > .15 && y < .074) continue; const w = tab(HEAD_T, Math.min(y, .118), 1), zf = tabL(HEAD_T, Math.min(y, .118), 2), zb = tabL(HEAD_T, Math.min(y, .118), 3), k = .011 + .006 * hash2(i, 8), r = .0135 + .0070 * hash2(i, 9), T = V.norm([Math.cos(i * 1.7), .5 * Math.sin(i * 2.9), Math.sin(i * 1.7)]), Q = V.norm(V.cross(T, [.1, 1, .2])); ellipsoid([(w + k) * c, y + .012 + .010 * ss(.1, .128, y), lerp(zb, zf, .5) + ((zf - zb) / 2 + k) * s], Q, V.cross(T, Q), T, r * .80, r * .72, r * 1.35, shd(hc, .72 + .75 * hash2(i, 11)), hi ? 7 : 5, hi ? 5 : 4); } // loose curls, short at the sides
    if (LK.beard && !PANIC) { const z = tabL(HEAD_T, -.053, 2); for (const s of [-1, 0, 1]) ellipsoid([.0088 * s, -.0530 + .0012 * Math.abs(s), z - .0012 - .0026 * Math.abs(s)], V.norm([1, .10 * s, -.22 * s]), [0, 1, 0], [0, 0, 1], .0082, .0036, .0046, [.84, .82, .78, .4], 10, 5); } // a smile
    if (LK.cap) { // cap: dome over the skull, curved brim, button
      const cp = LK.cap; headGrid(R.filter(r => r.y > -.01).concat([{ y: .1265, w: .001, zc: -.012, d: .001 }]), S, a => a, (r, a) => { const c = Math.cos(a), s = Math.sin(a), hl = lerp(.026, .054, ss(-.6, .5, s)), k = ss(hl - .003, hl + .003, r.y), o = lerp(-.014, .0125 + .0022 * ss(hl + .012, hl + .006, r.y), k) * Math.min(1, r.w / .034 + (r.y < .1 ? .12 : 0)); return [(r.w + o) * Math.sign(c) * Math.pow(Math.abs(c), .95), r.y + .010 * ss(.07, .12, r.y), r.zc + (r.d + o) * s]; }, (x, y, z) => { const a = Math.atan2(x, z + .01), seam = Math.min(...[-2.094, -1.047, 0, 1.047, 2.094, 3.1416, -3.1416].map(q => Math.abs(a - q))); return shd(cp, (seam < .05 ? .72 : 1) * (y < .062 && y > .02 ? .86 : 1)); });
      const N = hi ? 16 : 8, BR = []; for (let i = 0; i <= N; i++) { const t = -1 + 2 * i / N, dp = Math.max(.001, .036 * Math.pow(1 - Math.pow(Math.abs(t), 2.6), .6)); BR.push({ p: [t * .074, .057 - .020 * t * t, .092 - .030 * t * t + dp], x: V.norm([0, 1, .16]), y: V.norm([0, -.16, 1]), rx: .0022, ry: dp, c: a => Math.cos(a) < 0 ? shd(LK.brim, .5) : LK.brim }); } loft(BR, hi ? 14 : 8); ellipsoid([0, .1365, -.012], X, Y, [0, 1, 0], .007, .007, .004, LK.brim, 8, 4); }
    if (LK === LOOKS_S[0] && !G.title && P.bru) for (const [x, y, r, c] of [[-.030, .046, .009, [.50, .05, .05, .6]], [-.031, .030, .0045, [.55, .03, .03, .7]], [.040, -.010, .0055, [.55, .16, .14, .5]]].slice(0, P.bru + 1)) ellipsoid([x, y, tabL(HEAD_T, y, 2) - .010 - Math.abs(x) * .28], X, [0, 1, 0], [0, 0, 1], r, r * (r < .006 ? 3 : .75), .012, c, 10, 5); // scratches from the rocks, one of them bleeds
    if (PANIC) { const z = tabL(HEAD_T, -.058, 2); ellipsoid([0, -.058, z - .003], X, [0, 1, 0], [0, 0, 1], .0165, .0195, .0085, [.62, .30, .29, .3], 14, 6); ellipsoid([0, -.058, z + .0015], X, [0, 1, 0], [0, 0, 1], .0125, .0155, .0062, [.10, .03, .03, .2], 12, 6); ellipsoid([0, -.0475, z + .0045], X, [0, 1, 0], [0, 0, 1], .0085, .0028, .0030, [.92, .90, .86, .6], 8, 4); }
    for (const s of PANIC ? [1, -1] : []) { ellipsoid([.0312 * s, .0215, .0755], X, [0, 1, 0], [0, 0, 1], .0135, .0125, .0075, [.95, .94, .92, .6], 14, 8); ellipsoid([.0312 * s, .0215, .0822], X, [0, 1, 0], [0, 0, 1], .0044, .0046, .0022, [.10, .08, .07, .9], 8, 4); ellipsoid([.0320 * s, .0440, .0775], V.norm([1, .30 * s, 0]), [0, 1, 0], [0, 0, 1], .0150, .0026, .0050, brow, 10, 4); }
    for (const s of [1, -1]) { // eyes and ears
      ellipsoid([.0305 * s, .0205, .0725], X, [0, 1, 0], [0, 0, 1], .0100 + .0012 * fe, .0040 + .0009 * fe, .0070, [.80, .77, .73, .6], hi ? 12 : 6, 6); ellipsoid([.0302 * s, .0207, .0777], X, [0, 1, 0], [0, 0, 1], .0043, .0038 + .0008 * fe, .0022, [.20, .14, .10, .9], 8, 4);
      if (hi) { ellipsoid([.0305 * s, .0250 + .0013 * fe, .0735], V.norm([1, .04 * s, 0]), [0, 1, 0], [0, 0, 1], .0135, .0034, .0078, fe ? mixc(sk, [.12, .08, .07, .3], .72) : shd(sk, .82), 10, 5); ellipsoid([.0305 * s, .0162, .0728], X, [0, 1, 0], [0, 0, 1], .0130, .0026, .0068, shd(sk, .93), 10, 5); }
      const ex = V.norm([.35 * s, 0, 1]), ez = V.norm([s, 0, -.35]); ellipsoid([.0745 * s, .006, -.008], ex, [0, 1, .15], ez, .0165, .0300, .0075, shd(sk, .97), hi ? 14 : 6, 6); if (hi) ellipsoid([.0795 * s, .009, -.0065], ex, [0, 1, .15], ez, .0090, .0190, .0050, shd(sk, .66), 10, 5); }
  },
  hand(s) { // relaxed, fingers slightly bent
    const X = [1, 0, 0], Y = [0, 1, 0], c = LK.skin, hi = DET === 1, r = (z, x, y, rx, ry, k = 1) => ({ p: [x, y, z], x: X, y: Y, rx, ry, c: shd(c, k) }), n = hi ? 8 : 5;
    loft([r(-.012, 0, 0, .024, .017), r(.010, 0, 0, .027, .017), r(.040, -.001 * s, 0, .037, .016), r(.070, 0, -.001, .041, .014), r(.090, 0, -.002, .040, .011), r(.097, 0, -.003, .030, .005)], hi ? 14 : 7);
    [[-.0300, .062, .0082], [-.0100, .070, .0086], [.0100, .066, .0084], [.0290, .050, .0074]].forEach(([x, l, w], i) => { x *= -s; const sp = x * .05; loft([0, .33, .40, .68, .74, .94, 1].map((t, j) => r(.086 + l * t * .985, x + sp * t, -.003 - .030 * t * t, j === 6 ? .001 : w * (1 - .22 * t) * (j === 1 || j === 3 ? 1.05 : 1), j === 6 ? .001 : w * .92 * (1 - .22 * t), j === 5 ? 1.08 : 1)), n); });
    const T = V.norm([-.75 * s, -.25, .75]), tx = V.norm(V.cross(Y, T)), ty = V.cross(T, tx); loft([0, .35, .55, .75, .95, 1].map((t, j) => ({ p: V.mad([-.022 * s, -.002, .018], T, .070 * t), x: tx, y: ty, rx: j === 5 ? .001 : lerp(.0145, .0085, t), ry: j === 5 ? .001 : lerp(.0125, .0080, t), c })), n);
  },
  /* hanging loosely: every finger bends in its joints, the little finger most, the thumb lies next to the index finger */
  soft(s) {
    const X = [1, 0, 0], c = LK.skin, hi = DET === 1, r = (z, x, y, rx, ry) => ({ p: [x, y, z], x: X, y: [0, 1, 0], rx, ry, c }), n = hi ? 8 : 5;
    loft([r(-.012, 0, 0, .023, .017), r(.010, 0, 0, .026, .017), r(.040, -.001 * s, -.001, .035, .016), r(.068, 0, -.003, .038, .014), r(.086, 0, -.006, .036, .011), r(.094, 0, -.008, .027, .005)], hi ? 14 : 7);
    [[-.0270, .060, .0082, .75], [-.0092, .067, .0085, .95], [.0088, .063, .0083, 1.12], [.0255, .049, .0074, 1.28]].forEach(([x, l, w, k], i) => {
      let y = -.004 - .001 * i, z = .080 - .003 * i; x *= -s; const R = [], J = [0, .10, .36, .43, .68, .75, .93, 1], A = [.18, .30, .34, .72, .76, 1.05, 1.08, 1.08]; J.forEach((t, j) => { const a = A[j] * k, d = j ? (t - J[j - 1]) * l : 0; y -= Math.sin(a) * d; z += Math.cos(a) * d; const e = j === 7 ? .001 : w * (1 - .20 * t) * (j === 2 || j === 4 ? 1.05 : 1); R.push({ p: [x + x * .10 * t, y, z], x: X, y: [0, Math.cos(a), Math.sin(a)], rx: e, ry: j === 7 ? .001 : e * .94, c: shd(c, j === 6 ? 1.07 : 1) }); }); loft(R, n); });
    let q = [-.021 * s, -.004, .016]; const R = [], G3 = [[-.55 * s, -.42, .72], [-.42 * s, -.45, .80], [-.12 * s, -.42, .92], [.04 * s, -.40, .92]], J = [0, .3, .5, .72, .93, 1]; J.forEach((t, j) => { const T = V.norm(G3[Math.min(3, Math.floor(j * .8))]); if (j) q = V.mad(q, T, (t - J[j - 1]) * .066); const x = V.norm(V.cross([0, 1, 0], T)); R.push({ p: q, x, y: V.cross(T, x), rx: j === 5 ? .001 : lerp(.0140, .0085, t), ry: j === 5 ? .001 : lerp(.0122, .0080, t), c }); }); loft(R, n);
  },
  foot(s) { // origin at the ankle
    const X = [1, 0, 0], Y = [0, 1, 0], c = LK.skin, hi = DET === 1, r = (z, h, rx, ry, rb, x = 0) => ({ p: [x * s, h, z], x: X, y: Y, rx, ry, rb, c });
    loft([r(-.066, -.036, .004, .004, .004), r(-.060, -.034, .022, .022, .020), r(-.040, -.026, .031, .036, .029), r(-.008, -.012, .034, .046, .042), r(.030, -.020, .034, .040, .032, .002), r(.070, -.031, .039, .029, .022, .003), r(.105, -.039, .045, .019, .014, .003), r(.128, -.043, .044, .013, .010, .002), r(.138, -.045, .038, .007, .006, .001)], hi ? 16 : 8);
    [[.0300, .046, .0125], [.0090, .043, .0085], [-.0075, .037, .0080], [-.0225, .030, .0075], [-.0360, .022, .0072]].forEach(([x, l, w]) => { x *= -s; loft([0, .5, .85, 1].map((t, j) => ({ p: [x * 1.02, -.044 - .004 * t, .122 + l * t], x: X, y: Y, rx: j === 3 ? .001 : w * (1 - .1 * t), ry: j === 3 ? .001 : w * .85 * (1 - .15 * t), c })), hi ? 7 : 4); });
  }
};
function headGrid(R, S, wr, at, col) { // like loft, but with free points
  const G2 = R.map(r => { const o = []; for (let k = 0; k <= S; k++) o.push(at(r, wr((k % S) / S * 6.283185))); return o; }), N = R.length, nr = G2.map((r, i) => r.map((p, k) => { const a = r[k + 1 > S ? 1 : k + 1], b = r[k ? k - 1 : S - 1], c = G2[Math.min(i + 1, N - 1)][k], d = G2[Math.max(i - 1, 0)][k]; let n = V.cross(V.sub(a, b), V.sub(c, d)); if (V.len(n) < 1e-10) n = [0, i ? 1 : -1, 0]; n = V.norm(n); return V.dot(n, V.sub(p, [0, clamp(p[1], -.05, .06), 0])) < 0 ? V.mul(n, -1) : n; }));
  for (let i = 1; i < N; i++) for (let k = 0; k < S; k++) for (const [a, b] of [[i - 1, k], [i - 1, k + 1], [i, k + 1], [i - 1, k], [i, k + 1], [i, k]]) { if (bodyN >= BODY_MAX) return; const p = G2[a][b], c = col(p[0], p[1], p[2]); bodyBuf.set([...p, ...nr[a][b], c[0], c[1], c[2], c[3]], bodyN++ * 10); }
}
function ik(A, B, l1, l2, pole) { // elbow / knee position; also returns the axis of the hinge
  let d = V.sub(B, A), L = V.len(d); const max = (l1 + l2) * .998; if (L > max) { B = V.mad(A, d, max / L); d = V.sub(B, A); L = max; } const n = V.mul(d, 1 / (L || 1)), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L || 1), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let q = V.sub(pole, V.mul(n, V.dot(pole, n))); if (V.len(q) < 1e-4) { q = [0, 1, 0]; q = V.sub(q, V.mul(n, n[1])); if (V.len(q) < 1e-3) q = [1, 0, 0]; } q = V.norm(q); return [V.add(V.mad(A, n, a), V.mul(q, h)), B, V.cross(q, n)];
}
/* muscle profiles: [t (0 hip/shoulder, 1 knee/elbow, 2 ankle/wrist), half width, towards the bend (knee cap, elbow), other side] */
const LEG_P = [[0, .086, .082, .096], [.3, .086, .090, .088], [.6, .073, .079, .071], [.88, .058, .061, .050], [1, .056, .058, .048], [1.12, .052, .049, .056], [1.34, .055, .043, .071], [1.6, .043, .036, .051], [1.84, .032, .031, .035], [2, .032, .034, .036]];
/* a woman's leg: fuller at the hip, so that it runs into the pelvis without an edge */
const LEG_F = [[0, .090, .090, .092], [.10, .094, .095, .094], [.22, .094, .096, .094], [.4, .086, .091, .087], [.6, .075, .081, .073], [.88, .058, .061, .050], [1, .056, .058, .048], [1.12, .052, .049, .056], [1.34, .055, .043, .071], [1.6, .043, .036, .051], [1.84, .032, .031, .035], [2, .032, .034, .036]];
const ARM_P = [[0, .040, .040, .040], [.10, .053, .053, .055], [.20, .055, .054, .057], [.45, .046, .047, .053], [.85, .036, .037, .037], [1, .036, .038, .033], [1.2, .041, .038, .039], [1.5, .034, .030, .032], [1.84, .026, .021, .021], [2, .026, .018, .018]];
const limbAt = (A, J, B, h, t) => { const seg = t < 1 ? V.lerp(A, J, t) : V.lerp(J, B, t - 1), k = Math.max(0, 1 - Math.abs(t - 1) / .3), mid = V.lerp(V.lerp(A, J, .7), V.lerp(J, B, .3), .5), d = V.norm(V.lerp(V.norm(V.sub(J, A)), V.norm(V.sub(B, J)), ss(.65, 1.35, t))); return { p: V.lerp(seg, mid, k * k * .40), x: h, y: V.cross(d, h) }; };
function limb(A, J, B, h, T, colf, S, N, cap = 0) { const R = []; for (let i = 0; i <= N; i++) { const t = i / N * 2; R.push(Object.assign(limbAt(A, J, B, h, t), { rx: tab(T, t, 1), ry: tab(T, t, 2), rb: tab(T, t, 3), c: colf(t) })); } if (cap) { const d = V.norm(V.sub(A, J)), r0 = R[0]; for (const [u, k] of [[.35, .94], [.65, .76], [.87, .49], [1, .04]]) R.unshift(Object.assign({}, r0, { p: V.mad(r0.p, d, cap * u), rx: r0.rx * k, ry: r0.ry * k, rb: r0.rb * k })); } /* rounded over the joint */ else R.unshift(Object.assign({}, R[0], { rx: .004, ry: .004, rb: .004 })); loft(R, S); }
const TORSO_F = [[-.215, .010, .008, .010], [-.20, .060, .020, .046], [-.175, .098, .034, .078], [-.14, .126, .046, .102], [-.09, .144, .060, .118], [-.04, .152, .074, .125], [.02, .155, .086, .124], [.08, .153, .089, .116], [.14, .147, .087, .104], [.22, .130, .083, .087], [.31, .117, .080, .076], [.45, .124, .084, .080], [.60, .140, .094, .090], [.74, .149, .100, .096], [.85, .150, .092, .098], [.94, .138, .076, .092], [1.01, .104, .060, .078], [1.06, .070, .050, .062], [1.10, .055, .046, .054]];
const TORSO_T = [ // t along the spine, half width, front, back
  [-.17, .030, .030, .040], [-.13, .105, .068, .090], [-.06, .152, .092, .122], [.02, .166, .098, .130], [.10, .160, .096, .116], [.20, .143, .095, .092], [.31, .134, .093, .084], [.45, .141, .099, .090], [.60, .158, .110, .101], [.74, .171, .121, .108], [.85, .172, .114, .110], [.94, .158, .092, .104], [1.01, .122, .072, .090], [1.06, .084, .060, .074], [1.10, .066, .056, .064]];
/* how the hand is turned: [x, back of the hand, fingers] */
function handAxes(P, s, ha, A, E, B, fsx) { const d = V.norm(V.sub(B, E)), flat = ss(.10, .03, Math.abs(ha[1] - .08)) * ss(-.25, -.6, d[1]) * (Math.abs(ha[0]) < .3 ? 1 : 0); let hz = V.norm(V.lerp(d, V.norm([-.12 * s, -.06, 1]), flat * .92)); if (d[1] > .1 && flat < .1) hz = V.norm(V.sub(hz, [0, .18 * d[1], 0])); let by = V.lerp(V.cross(d, V.norm(V.cross(d, fsx))), [0, 1, 0], flat); if (flat < .5 && V.dot(by, V.sub(A, P.che)) * 0 + by[1] < 0) by = V.mul(by, -1); by = V.sub(by, V.mul(hz, V.dot(by, hz))); if (V.len(by) < 1e-3) by = V.cross(hz, [1, 0, 0]); by = V.norm(by); const bk = P.back && P.back[s > 0 ? 0 : 1]; /* a pose may say how the hand is turned, then it hangs loosely */ if (bk) { hz = V.norm(V.add(d, bk[1])); by = V.norm(V.sub(bk[0], V.mul(hz, V.dot(bk[0], hz)))); } return [V.cross(by, hz), by, hz]; }
function buildBody(P, look = 0, det = 1) {
  AVON = null; { const l = LOOKS_S[look] || LOOKS_S[0], o = l.av && det === 1 && avLoad(l.av); if (o) return avParts(o, l, P, look); }
  LK = LOOKS_S[look] || LOOKS_S[0]; DET = det; const hi = det === 1; bodyN = 0; const hx = V.norm(P.hipAx), sx = V.norm(P.shAx), SP = P.sp || O3, d0 = V.sub(P.che, P.pel), sp = V.norm(V.mad(d0, SP, -4)), fsx = V.norm(V.cross(sx, sp)), sk = LK.skin, fem = !!LK.fem, TT = fem ? TORSO_F : TORSO_T, LS = fem ? .92 : 1, AS = fem ? .82 : 1, SH = fem ? SHO * .86 : SHO, slim = (T, k) => fem ? T.map(r => [r[0], r[1] * k, r[2] * k, r[3] * k]) : T, LGP = slim(fem ? LEG_F : LEG_P, LS), AMP = slim(ARM_P, AS);
  // legs
  for (const [s, ft, kp, to] of [[1, P.ftL, P.knL, P.toL], [-1, P.ftR, P.knR, P.toR]]) {
    const A = V.mad(P.pel, hx, HIP * s), T = V.norm(to), ank0 = V.add(ft, [0, .055, 0]), [K, B, h] = ik(A, ank0, THIGH, SHIN, kp), L = LK.long;
    const fit = LK.fit || 0; limb(A, K, B, h, LGP, t => fit ? (t < fit - .035 ? LK.sh : t < fit ? LK.sh2 : t > .92 && t < 1.08 ? shd(sk, .96) : sk) : L ? (t < 1.90 ? t > 1.80 ? LK.sh2 : hi ? a => { const c = Math.cos(a) * s, e = Math.sin(a); let q = LK.sh; if (LK.pan && t < .92) q = mixc(q, LK.pan, ss(.66, .80, c) * ss(.92, .84, t)); if (LK.pan && t > 1.16) q = mixc(q, LK.sh2, ss(-.10, .10, c - lerp(.95, -.1, ss(1.16, 1.8, t)))); return mixc(q, [.045, .05, .055, .4], ss(.0, .25, e) * ss(.82, .88, t) * ss(1.20, 1.13, t)); } : t > .90 && t < 1.12 ? shd(LK.sh, 1.35) : LK.sh : sk) : t < .76 ? LK.sh : t > .92 && t < 1.08 ? shd(sk, .96) : sk, hi ? 26 : 9, hi ? (fit ? 40 : 40) : 11, fem ? .085 : 0);
    if (hi && LK === LOOKS_S[0] && !G.title && bruN()) scratch(A, K, B, h, LGP, s > 0 ? [[1.02, 1.3, .018, 0], [1.13, 1.45, .006, .045]] : bruN() > 1 ? [[1.35, 1.2, .014, 0], [1.45, 1.1, .005, .045]] : []);
    if (!L && !fit) { const q = (t, e, c, ins) => { const r = limbAt(A, K, B, h, t); return Object.assign(r, { rx: tab(LEG_P, t, 1) + e, ry: tab(LEG_P, t, 2) + e, rb: tab(LEG_P, t, 3) + e, c: ins ? shd(c, .35) : a => shd(c, .93 + .07 * Math.sin(a * 5 + t * 9)), m: a => hi ? .0035 * t * Math.sin(a * 6 + t * 7) : 0 }); }; loft([q(.02, .006, LK.sh), q(.2, .010, LK.sh), q(.4, .014, LK.sh), q(.58, .018, LK.sh), q(.66, .020, LK.sh), q(.67, .021, LK.sh2), q(.76, .023, LK.sh2), q(.765, .018, LK.sh2, 1), q(.72, .004, LK.sh2, 1)], hi ? 20 : 9); }
    const up = V.norm(V.sub(B, V.mul(T, V.dot(B, T)))), n0 = V.add(V.norm(V.sub(K, B)), V.norm(kp)), n = V.norm(V.sub(n0, V.mul(T, V.dot(n0, T)))); put(part("foot", s), B, V.mul(V.cross(n, T), LS), V.mul(n, LS), V.mul(T, LS));
    if (s < 0) { const d = limbAt(A, K, B, h, 1.90), q = (t, e) => Object.assign(limbAt(A, K, B, h, t), { rx: .033 * LS + e, ry: .034 * LS + e, rb: .037 * LS + e, c: [.12, .13, .15, .3] }); loft([q(1.845, 0), q(1.85, .006), q(1.93, .006), q(1.935, 0)], hi ? 12 : 6); } // leash cuff
  }
  // torso with chest, shoulder blades and the groove of the spine
  const bare = !LK.sl, TN = hi ? 42 : 13, TS = hi ? 34 : 13, len = V.len(d0), tr = []; for (let i = 0; i <= TN; i++) {
    const t = lerp(fem ? -.215 : -.17, 1.10, i / TN), x = V.norm(V.lerp(hx, sx, ss(.1, .85, t))), tc = clamp(t, 0, 1), tg = V.norm(V.mad(d0, SP, 4 * (1 - 2 * tc))), xo = V.norm(V.sub(x, V.mul(tg, V.dot(x, tg)))), p = V.add(V.mad(P.pel, d0, tc), V.mul(SP, 4 * tc * (1 - tc)));
    const m = !hi ? undefined : a => { const c = Math.cos(a), s = Math.sin(a); return s > 0 ? (fem ? .030 * gau(t - .69, .088) * gau(Math.abs(c) - .44, .27) : .0085 * gau(t - .76, .10) * gau(Math.abs(c) - .45, .30)) - .006 * gau(c, .10) * ss(.35, .7, t) * (t < 1 ? 1 : 0) - .004 * gau(c, .10) * ss(.5, .3, t) * ss(.12, .22, t) + (bare ? .003 * Math.sin(t * 46) * gau(Math.abs(c) - .22, .16) * ss(.62, .5, t) * ss(.14, .24, t) : .0022 * Math.sin(t * 40 + a * 3) * ss(.55, .25, t) * ss(.08, .16, t)) : -.011 * gau(c, .16) * ss(-.02, .2, t) * ss(1, .85, t) + .007 * gau(t - .76, .12) * gau(Math.abs(c) - .55, .25) + (fem ? .009 * gau(t + .07, .10) * gau(Math.abs(c) - .52, .30) - .012 * gau(c, .13) * ss(.12, .0, t) : .008 * gau(t - .02, .10) * gau(Math.abs(c) - .5, .35)); };
    const w = LK.sl && (LK.long || LK.fit && LK.sh === LK.top) ? -1 : .095, col = t < w || (LK.stu || LK.vest) && t < .17 ? LK.sh : t > 1.045 ? (bare ? sk : shd(LK.top, .8)) : a => { const c = Math.abs(Math.cos(a)), e = Math.sin(a); if (bare) return shd(sk, e > 0 ? 1 - .10 * gau(c, .08) : 1 - .12 * gau(c, .12)); const b = LK.top; return c > .93 && t < .86 ? LK.pan && t < .30 ? LK.pan : LK.top2 : shd(b, 1 + .06 * Math.sin(t * 30 + a * 2)); };
    tr.push({ p: V.mad(p, tg, (t - tc) * len), x: xo, y: V.cross(xo, tg), rx: tab(TT, t, 1), ry: tab(TT, t, 2), rb: tab(TT, t, 3), m, c: col }); }
  loft(tr, TS);
  // head sits close on the shoulders
  let hv = V.sub(P.head, P.che); const hl = V.len(hv), HL = .158; const hd = hl > HL ? V.mad(P.che, hv, HL / hl) : P.head, L = V.norm(P.look), sd = V.norm(V.cross(P.hup || V.lerp(sp, [0, 1, 0], .5), L)), hu = V.cross(L, sd);
  { const a = V.mad(P.che, sp, -.015), b = V.add(hd, V.add(V.mul(hu, -.035), V.mul(L, -.022))), ax = V.norm(V.sub(b, a)), at = (t, rx, ry, rb, c) => { const nk = fem ? .80 : 1; rx *= nk; ry *= nk; rb *= nk; const x0 = V.lerp(sx, sd, t), x = V.norm(V.sub(x0, V.mul(ax, V.dot(x0, ax)))); return { p: V.lerp(a, b, t), x, y: V.cross(x, ax), rx, ry, rb, c }; }; loft([at(0, .088, .058, .074, sk), at(.22, .070, .055, .066, sk), at(.45, .0600, .054, .061, sk), at(.75, .0565, .055, .060, shd(sk, .92)), at(1, .055, .056, .060, shd(sk, .85))], hi ? 18 : 8); }
  // arms
  for (const [s, ha, ep] of [[1, P.haL, P.elL], [-1, P.haR, P.elR]]) {
    const A = V.add(V.mad(P.che, sx, SH * .93 * s), V.mul(sp, -.062)), [E, B, h] = ik(A, ha, UARM, FARM, ep), slv = LK.sl ? 1.74 : 0;
    const c0 = V.mad(V.mad(P.che, sx, .055 * AS * s), sp, .012), dx = V.norm(V.sub(A, c0)), ty = V.norm(V.sub(sp, V.mul(dx, V.dot(sp, dx)))), tz = V.cross(dx, ty), tq = (t, a, b) => ({ p: V.mad(V.lerp(c0, A, t), sp, .010 * Math.sin(Math.PI * t)), x: tz, y: ty, rx: a * (fem ? .84 : 1), ry: b * (fem ? .84 : 1), c: LK.top }); loft([tq(-.05, .004, .004), tq(0, .036, .016), tq(.35, .062, .040), tq(.7, .064, .050), tq(1, .060, .055), tq(1.25, .046, .042), tq(1.42, .004, .004)], hi ? 16 : 8); // trapezius and shoulder cap
    if (hi && LK === LOOKS_S[0] && !G.title && bruN() && (s < 0 || bruN() > 2)) scratch(A, E, B, h, AMP, [[1.30, 1.4, .013, 0], [1.40, 1.5, .005, .04], [1.84, 1.5, .007, .012]]);
    limb(A, E, B, h, AMP, t => t < slv ? ((LK.stu || LK.vest) && t > .66 ? LK.sh : t > 1.02 && t < 1.18 ? LK.top2 : LK.top) : sk, hi ? 15 : 8, hi ? 24 : 10); if (slv && hi) { const q = (t, e) => Object.assign(limbAt(A, E, B, h, t), { rx: tab(AMP, t, 1) + e, ry: tab(AMP, t, 2) + e, rb: tab(AMP, t, 3) + e, c: shd(LK.top, .75) }); loft([q(1.71, 0), q(1.715, .003), q(1.755, .003), q(1.76, 0)], 14); }
    const bk = P.back && P.back[s > 0 ? 0 : 1], [, by, hz] = handAxes(P, s, ha, A, E, B, fsx); { const q = fem ? .88 : 1; put(part(bk ? "soft" : "hand", s), V.mad(B, hz, .012), V.mul(V.cross(by, hz), q), V.mul(by, q), V.mul(hz, q)); }
  }
  { const q = fem ? .95 : 1; put(part("head", 0), V.mad(hd, hu, .008), V.mul(sd, q), V.mul(hu, q), V.mul(L, q)); }
  if (fem) ponytail(P, hd, L, hu, sd, sx, fsx, hi);
}
/* ponytail: leaves the back of the head, then hangs down. It slides over neck and back instead of going through them */
function ponytail(P, hd, L, hu, sd, sx, fsx, hi) {
    const p = V.add(hd, V.add(V.mul(L, -.098), V.mul(hu, .018))), R = [], N = hi ? 18 : 6, ln = .36, g = V.norm(GRAV), sw = V.mul(sx, .16 * Math.sin(G.t * 2.3 + P.che[0] * 9)); let q = p, dir = V.norm(V.add(V.mul(L, -1), V.mul(hu, .15)));
    const out = (o, a, b, r) => { const ab = V.sub(b, a), t = clamp(V.dot(V.sub(o, a), ab) / (V.dot(ab, ab) || 1), 0, 1), c = V.mad(a, ab, t); let d = V.sub(o, c); const l = V.len(d); if (l >= r) return o; d = l > .01 ? V.mul(d, 1 / l) : V.mul(fsx, -1); return V.mad(c, d, r); }, tipR = t => (.011 + .020 * Math.sin(Math.PI * Math.min(1, t * 1.25 + .12))) * (1 - ss(.75, 1, t) * .85), hc = LK.hair;
    for (let i = 0; i <= N; i++) { const t = i / N, y = V.norm(V.cross(dir, V.norm(V.add(sd, [.001, .002, 0])))), x = V.cross(y, dir); R.push({ p: q, x, y, rx: tipR(t) * 1.15, ry: tipR(t), m: hi ? a => t > .07 && t < .97 ? (.0024 * Math.sin(a * 7 + t * 5) + .0014 * Math.sin(a * 11 - t * 7)) * (1 - ss(.7, 1, t)) : 0 : undefined, c: t < .07 ? LK.top2 : a => shd(hc, .86 + .16 * Math.sin(a * 7 + t * 5 - .6) + .10 * t) }); dir = V.norm(V.add(V.mul(dir, .62), V.add(V.mul(g, .42), V.mul(sw, t * .35)))); let nx = V.mad(q, dir, ln / N); nx = out(nx, P.che, hd, .068); nx = out(nx, P.pel, P.che, .118); dir = V.norm(V.sub(nx, q)); q = nx; }
    R.unshift(Object.assign({}, R[0], { rx: .003, ry: .003 })); R.push(Object.assign({}, R[R.length - 1], { rx: .001, ry: .001 })); loft(R, hi ? 30 : 6);
}
/* one of the avatars: the skin comes from body.js, here only what hangs on it: ponytail, leash cuff, scratches */
let AVON = null, CUFF = 1;
function avParts(o, l, P, look) {
  LK = l; DET = 1; bodyN = 0; const me = l === LOOKS_S[0], j = avBody(o, P, avFace(me)), [hd, sd, hu, L, sp, sx, fsx] = j.head; AVON = [o, l]; const LS = l.fem ? .92 : 1;
  if (!DN.on && !(me ? (G.title ? MYBOARDS[myBoard()] : BT).nol || !G.title && P.sd && P.sd.off : CUFF === 0)) { const [A, K, B, h] = j.leg, q = (t, e) => Object.assign(limbAt(A, K, B, h, t), { rx: .034 * LS + e, ry: .036 * LS + e, rb: .040 * LS + e, c: [.10, .11, .12, .3] }); loft([q(1.80, -.004), q(1.805, .005), q(1.90, .005), q(1.905, -.004)], 16); }
  if (me && !G.title && bruN()) { const k = r => r.map(x => [x[0], x[1] * LS * .92, x[2] * LS * .92, x[3] * LS * .92]), n = bruN(); scratch(...j.legL, k(LEG_P), [[1.02, 1.3, .018, 0], [1.13, 1.45, .006, .045]]); if (n > 1) { scratch(...j.leg, k(LEG_P), [[1.35, 1.2, .014, 0], [1.45, 1.1, .005, .045]]); } scratch(...j.arm, ARM_P, [[1.30, 1.4, .013, 0], [1.40, 1.5, .005, .04]]); }
  if (l.fem) ponytail(P, hd, L, hu, sd, sx, fsx, 1);
}
function drawObj(vao, n, M, ter, shade = 1) { if (vao === body && AVON) { avDraw(AVON[0], AVON[1], M, shade); AVON = null; if (!n) return; } gl.uniformMatrix4fv(pObj.u("uM"), false, M); gl.uniform1f(pObj.u("uTer"), ter); gl.uniform1f(pObj.u("uShade"), shade); gl.bindVertexArray(vao.vao); gl.drawArrays(gl.TRIANGLES, 0, n); }
const setGrav = M => { const k = cam.under ? .25 : 1; GRAV = [-M[1] * k, -M[5] * k, -M[9] * k]; if (k < 1) GRAV = V.add(GRAV, [.3 * Math.sin(G.t * 1.1), .35 * Math.sin(G.t * .8 + 1), -.55]); }; // under water the hair floats
/* real sizes: the body is modelled 1.66 m tall. Women 1.74 m, men 1.80 m, against a 5'8 board of 1.73 m */
const TALL = { f: 1.046, m: 1.083, me: 1.07 }, tall = (M, k = TALL.me) => { const o = Array.from(M); for (let i = 0; i < 11; i++) if (i % 4 < 3) o[i] *= k; return o; };
function drawSurfer(M, pose, shade, look = 0, k = TALL.me) { setGrav(M); buildBody(pose, look); gl.bindBuffer(gl.ARRAY_BUFFER, body.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bodyBuf.subarray(0, bodyN * 10)); drawObj(body, bodyN, tall(M, k), 0, shade); }

/* ---------------- who you are ----------------
   h = height in metres, k = scale of the body model, m = man (voice, he / she) */
/* lv = how good they are, a place in SKILL */
const SKILL = ["Beginner", "Beginner–Intermediate", "Intermediate", "Intermediate–Advanced", "Advanced", "Expert", "Pro"];
const AVATARS = [{ id: "sarah", name: "Sarah", h: 1.78, k: 1.070, look: 10, lv: 3 }, { id: "alex", name: "Ale", h: 1.77, k: 1.065, look: 11, m: 1, lv: 3 }, { id: "schmutz", name: "Dr. Schmutz", h: 1.82, k: 1.095, look: 12, m: 1, lv: 3 }, { id: "tbro", name: "T-Bro", h: 1.82, k: 1.095, look: 13, m: 1, lv: 3 }];
let AV = AVATARS[0];
function setAvatar(i, keep) {
  AV = AVATARS[i] || AVATARS[0]; const L = LOOKS_S[0], top = HT.on ? [L.top, L.top2, L.vest] : null; for (const k in L) delete L[k]; Object.assign(L, LOOKS_S[AV.look]); TALL.me = AV.k; avLoad(AV.id); if (top) { L.own = [L.top, L.top2]; [L.top, L.top2, L.vest] = top; } else settings();
  if (!keep) { try { localStorage.setItem("surfgame.avatar", AV.id); } catch (e) { } MP.ev({ k: "av", i: AVATARS.indexOf(AV) }); }
}
const avText = t => AV.m && typeof t === "string" ? t.replace(/\bShe\b/g, "He").replace(/\bshe\b/g, "he").replace(/\bher\b/g, "his").replace(/\bHer\b/g, "His") : t; // the hints speak about the one you play
