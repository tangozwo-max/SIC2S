"use strict";
/* dolphins.js - about every 20 minutes a pod comes by: rolls through the line-up, then jumps out of the face of a set wave just ahead of the curl, and leaves for the open sea.
   ?dolphins in the address brings them after a few seconds. */
const DOLPH = (() => { // one dolphin, 2.4 m, nose to +z, back up, arched as in a jump
  const v = [], N = 26, K = 14, TOP = [.20, .25, .30], SIDE = [.38, .43, .47], BEL = [.80, .82, .82], bend = z => -.17 * z * z;
  const R = t => t < .16 ? lerp(.022, .040, t / .16) : t < .24 ? lerp(.040, .125, ss(0, 1, (t - .16) / .08)) : t < .50 ? lerp(.125, .215, ss(0, 1, (t - .24) / .26)) : lerp(.215, .030, Math.pow((t - .50) / .50, 1.15)); // beak, melon, body, tail stock
  const P = (i, k) => { const t = i / N, z = 1.2 - 2.4 * t, a = k / K * 2 * Math.PI, r = R(t), tail = ss(.70, 1, t); return [r * (1 - .45 * tail) * Math.sin(a), bend(z) + r * (1 + .25 * tail) * Math.cos(a) - (t < .2 ? .03 : 0), z]; };
  const put = (a, b, c, ca, cb, cc) => { const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))); if (!isFinite(n[0])) return; for (const [p, q] of [[a, ca], [b, cb], [c, cc]]) v.push(...p, ...n, ...q, .75); };
  const nrm = (i, k) => { const a = P(i, k), u = V.sub(P(i, k + 1), P(i, k - 1)), w = V.sub(P(Math.min(i + 1, N), k), P(Math.max(i - 1, 0), k)), n = V.norm(V.cross(u, w)), c = [0, bend(a[2]), a[2]]; return V.dot(n, V.sub(a, c)) < 0 ? V.mul(n, -1) : n; };
  const col = k => { const c = Math.cos(k / K * 2 * Math.PI); return c > .25 ? V.lerp(SIDE, TOP, ss(.25, .7, c)) : V.lerp(BEL, SIDE, ss(-.65, .05, c)); };
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) for (const [a, b] of [[i, k], [i + 1, k], [i + 1, k + 1], [i, k], [i + 1, k + 1], [i, k + 1]]) { const n = nrm(a, b); v.push(...P(a, b), ...(isFinite(n[0]) ? n : [0, 1, 0]), ...col(b), .75); }
  const fin = (pts, c) => { for (let i = 1; i < pts.length - 1; i++) put(pts[0], pts[i], pts[i + 1], c, c, c); };
  fin([[0, .19, .12], [0, .33, -.10], [0, .44, -.27], [0, .33, -.24], [0, .17, -.24]], TOP); // dorsal fin
  for (const s of [-1, 1]) { fin([[s * .15, -.10, .52], [s * .33, -.24, .30], [s * .40, -.30, .16], [s * .28, -.22, .22], [s * .16, -.12, .32]], TOP); const y = bend(-1.18); fin([[0, y, -1.08], [s * .17, y - .01, -1.17], [s * .32, y - .04, -1.36], [s * .16, y - .02, -1.30], [0, y - .01, -1.25]], TOP); fin([[s * .062, bend(.86) + .035, .84], [s * .068, bend(.84) + .055, .825], [s * .066, bend(.82) + .035, .80]], [.04, .04, .05]); }
  const o = makeVAO(new Float32Array(v), [3, 3, 4]); o.n = v.length / 10; return o;
})();
let POD = null, podNext = /[?&]dolphins/.test(location.search) ? 5 : rnd(3, 20) * 60; // seconds of play until they come
function podStart() {
  const s = Math.random() < .5 ? 1 : -1, n = 3 + Math.floor(rnd(0, 3)); podNext = rnd(16, 24) * 60;
  POD = { st: "PASS", t: 0, dir: -s, x: clamp(P.x + s * 75, BAY_L + 30, SPOTS[D.si].run ? BAY : BAY - 20), z: LINEUP_Z - 9, vx: -s * 4.6, vz: 0, n: 0, w: null, d: Array.from({ length: n }, (_, i) => ({ ox: s * i * 3.2 + rnd(-.8, .8), oz: (i % 2 ? 3 : -2.5) + rnd(-1.2, 1.2), ph: rnd(0, 1), T: rnd(2.3, 3.0), h: rnd(.8, 1.2), psi: null, y: -2, up: 0 })) };
}
function updateDolphins(dt) {
  if (G.title || G.menu || G.auto) { POD = null; return; } if (!POD) { if ((podNext -= dt) <= 0 && (G.state === "PADDLE" || G.state === "RIDE")) podStart(); return; }
  const o = POD, S = SPOTS[D.si]; o.t += dt; let tx = 0, tz = 0, high = .62;
  if (o.st !== "WAVE") for (const w of waves) { if (o.st === "AWAY" || o.n > 2 || o.t < (o.n ? 2 : 13) || w.m < .8 || w.H < .7 || w.broken && !(w.brT < 3) || o.w === w) continue; const z = crestZ(w, o.x); if (z > w.bz - 24 && z < w.bz + 16) { o.st = "WAVE"; o.w = w; o.n++; o.t = 0; break; } }
  if (o.st === "PASS") { if (o.t > 17 || o.n) { const h = S.x + D.dir * (24 + 12 * Math.sin(o.t * .21)); tx = clamp((h - o.x) * .35, -4.5, 4.5); if (Math.abs(tx) > .5) o.dir = Math.sign(tx); } else tx = o.dir * 4.6; tz = (LINEUP_Z - 9 - o.z) * .4 + .8 * Math.sin(o.t * .5); /* rolls through, then waits near the peak for a set */ if (o.t > (o.n ? 22 : 100)) { o.st = "AWAY"; o.t = 0; } }
  else if (o.st === "WAVE") { // out of the face, a few metres ahead of the curl
    const w = o.w, c = waves.includes(w) ? section(w, o.x) : null, gx = c && w.xb + D.dir * (R && R.w === w ? Math.max(17, R.p + 9) : 17); if (!c || o.t > 15 || crestZ(w, o.x) - coast(o.x) > (S.run ? -20 : .37 * LINEUP_0) || c.e < .5 || w.H < .6) { o.st = o.n < 3 ? "PASS" : "AWAY"; o.t = o.n < 3 ? 1 : 0; } else { tx = clamp((gx - o.x) * 1.4 + D.dir * (w.broken ? D.Vp * .8 : 0), -11, 11); tz = clamp((crestZ(w, o.x) + faceW(c) * .62 - o.z) * 2.2 + D.c, -4, 12); high = 1.15; } }
  else { tx = o.dir * 2.5; tz = -6.5; high = .5; if (o.t > 26) { POD = null; return; } }
  o.vx = damp(o.vx, tx, 2.2, dt); o.vz = damp(o.vz, tz, 2.6, dt); o.x += o.vx * dt; o.z += o.vz * dt;
  if (!isFinite(o.x + o.z)) { POD = null; return; }
  const near = 1 / (1 + Math.pow(Math.hypot(o.x - actor.pos[0], o.z - actor.pos[2]) / 22, 2));
  if (!o.told && Math.hypot(o.x - P.x, o.z - P.z) < 45) { o.told = 1; UI.say("Dolphins!", "", "good"); }
  if (o.t > (o.ch || 1.5)) { o.ch = o.t + rnd(1.5, 4); sfx.dolphin(near * .5); }
  for (const d of o.d) {
    d.ph += dt / d.T; if (d.ph >= 1) { d.ph -= 1; d.T = rnd(2.1, 3.1); d.h = rnd(.75, 1.25); }
    let x = o.x + d.ox * (o.st === "WAVE" ? .9 : 1), z = o.z + d.oz * (o.st === "WAVE" ? .22 : 1); const ex = x - P.x, ez = z - P.z, e = Math.hypot(ex, ez) || 1; if (G.state === "PADDLE" && e < 3.2) { x += ex / e * (3.2 - e); z += ez / e * (3.2 - e); } // never into you
    const A = .40, u = d.ph / A, y0 = seaY(x, z), H = high * d.h * 1.25, sp = Math.max(3, Math.hypot(o.vx, o.vz)), was = d.up; d.up = u < 1; d.x = x; d.z = z;
    const y = d.up ? y0 - .45 + (H + .45) * 4 * u * (1 - u) : y0 - .45 - 1.1 * Math.sin(Math.PI * (d.ph - A) / (1 - A)), vy = d.up ? (H + .45) * 4 * (1 - 2 * u) / (A * d.T) : -1.1 * Math.PI * Math.cos(Math.PI * (d.ph - A) / (1 - A)) / ((1 - A) * d.T);
    d.y = y; d.pt = Math.atan2(vy, sp) * (d.up ? 1 : .8); const g = Math.atan2(o.vx, -o.vz); d.psi = d.psi === null ? g : wrapPi(d.psi + clamp(wrapPi(g - d.psi), -2.6 * dt, 2.6 * dt)); d.rl = .10 * Math.sin(d.ph * 6.28 + d.ox);
    const wet = y < y0 + .05; if (d.wet !== undefined && wet !== d.wet) { const f = high > 1 ? 1 : .55; for (let i = 0; i < 22 * f; i++) emit(i % 3 ? 1 : 0, [x + rnd(-.3, .3), y0 + .05, z + rnd(-.3, .3)], [o.vx * .35 + rnd(-1.2, 1.2), rnd(.8, 3) * f, o.vz * .45 + rnd(-1.2, 1.2)], i % 3 ? rnd(.012, .035) : rnd(.10, .24), rnd(.4, .9), .85, i % 3 ? 0 : .5, i % 3 ? 9.8 : 5); if (wet && near > .15) sfx.splash(.35 * near * f); } d.wet = wet;
  }
}
function drawDolphins() { if (!POD) return; for (const d of POD.d) { if (d.x === undefined || d.y < seaY(d.x, d.z) - .75) continue; const c = Math.cos(d.pt), F = [Math.sin(d.psi) * c, Math.sin(d.pt), -Math.cos(d.psi) * c], X = V.norm(V.cross([0, 1, 0], F)), U = V.cross(F, X), Y = V.norm(V.add(V.mul(U, Math.cos(d.rl)), V.mul(X, Math.sin(d.rl)))); drawObj(DOLPH, DOLPH.n, M4.basis(V.cross(Y, F), Y, F, [d.x, d.y, d.z]), 0, 1); } }
