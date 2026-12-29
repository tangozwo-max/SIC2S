"use strict";
/* birds.js - brown pelicans. Now and then a line of 2 to 5 comes in from the sea, glides down in front of a wave that has not broken yet and rides the air it pushes up, wing tips just over the water.
   When the wave starts to break they pull up one after the other, turn away and fly to the next one.
   The leader flies FLY (to the wave w) -> GLIDE (along it) -> UP; the others keep their place in the line. x = right wing, y = up, z = bill */
const BIRD = (() => { // meshes, wing span 2.1 m
  const take = f => { bodyN = 0; f(); const o = makeVAO(bodyBuf.slice(0, bodyN * 10), [3, 3, 4]); o.n = bodyN; return o; }, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const back = [.50, .47, .45, .05], belly = [.30, .27, .26, .05], neck = [.42, .27, .20, .05], head = [.99, .90, .82, .05], cap = [.99, .82, .56, .05], bill = [.52, .36, .27, .2], dark = [.17, .15, .16, .05], pale = [.62, .59, .57, .05];
  const bodyV = take(() => {
    const T = [[-.52, 0, .060, .008], [-.44, .004, .075, .016], [-.34, .004, .070, .045], [-.20, 0, .098, .085], [0, -.004, .122, .108], [.18, .004, .110, .100], [.29, .026, .075, .078]]; // tail, belly, chest
    loft(T.map(([z, y, rx, ry]) => ({ p: [0, y, z], x: X, y: Y, rx, ry, c: a => Math.sin(a) > -.1 ? back : belly })), 12);
    loft([[.24, .03, .062, .062, neck], [.33, .075, .050, .056, neck], [.375, .125, .044, .048, head], [.41, .150, .046, .047, cap], [.46, .150, .040, .040, head], [.495, .140, .026, .028, bill]].map(([z, y, rx, ry, c]) => ({ p: [0, y, z], x: X, y: Y, rx, ry, c })), 10); // neck folded back, head on the shoulders
    loft([[.48, .140, .024, .026], [.58, .118, .021, .024], [.70, .090, .017, .017], [.81, .064, .011, .008], [.83, .056, .004, .004]].map(([z, y, rx, ry]) => ({ p: [0, y, z], x: X, y: Y, rx, ry, c: bill })), 8);
    for (const s of [-1, 1]) ellipsoid([s * .037, .162, .445], X, Y, Z, .008, .008, .009, [.05, .05, .05, .8], 6, 4);
  });
  /* one wing part as a thin loft along x: [x, z middle, half depth, thickness] */
  const wing = (T, sd, tip) => take(() => loft(T.map(([x, z, d, h]) => ({ p: [x * sd, 0, z], x: Z, y: Y, rx: d, ry: h, rb: h * .5, c: a => { const c = Math.cos(a); return Math.sin(a) < -.2 ? mixc(dark, pale, c > -.1 ? .75 : .15) : c < -.45 ? dark : tip && x > .42 ? dark : c < .15 ? shd(back, .78) : back; } })), 14));
  const inn = [[.02, .06, .190, .030], [.14, .075, .185, .028], [.30, .095, .165, .022], [.46, .115, .150, .017], [.50, .118, .147, .015]], out = [[-.02, 0, .147, .015], [.12, -.012, .140, .012], [.26, -.050, .118, .009], [.40, -.100, .085, .007], [.50, -.140, .050, .005], [.555, -.165, .016, .003]];
  return { body: bodyV, inn: [wing(inn, -1), wing(inn, 1)], out: [wing(out, -1, 1), wing(out, 1, 1)] };
})();
let flock = null; const BIRDS = { next: 25 };
const birdSp = 12; // metres per second
function newFlock() {
  const n = 2 + Math.floor(Math.random() * 4), g = Math.random() < .5 ? 1 : -1, x = actor.pos[0] - g * rnd(120, 170), z = Math.min(actor.pos[2], -100) - rnd(95, 130);
  flock = { st: "FLY", g, w: null, t: 0, e: 0, n: 0, max: 2 + Math.floor(Math.random() * 3), h: [], b: [] };
  for (let i = 0; i < n; i++) flock.b.push({ i, p: [x - g * i * 2.6, 15 + i * .3, z - i * .5], v: [g * birdSp, 0, 2], k: 0, roll: 0, ph: rnd(6), fl: 1, sd: rnd(6), gap: rnd(2.1, 2.9), a: [0, 0] });
  let s = 0; for (const b of flock.b) { b.s = s; s += b.gap; }
}
/* the smooth part of the wave a bird can glide in front of: null if it is breaking here or just ahead */
const birdLift = (w, x) => { const c = section(w, x); return c.a > .30 || c.b > .05 ? null : c; };
/* place of a bird in front of the wave: halfway down the face, a wing's length off the water */
function glidePos(w, x, b) { const c = section(w, x), z = crestZ(w, x) + faceW(c) * lerp(.62, .50, c.st) + .25 * Math.sin(G.t * .7 + b.sd), y = seaY(x, z) + .42 + .10 * Math.sin(G.t * 1.1 + b.sd); return [x, y, z]; }
function pickWave(F) { // unbroken, big enough and with enough time left for a long glide
  let best = null, bs = 0; const L = F.b[0].p; for (const w of waves) { if (w.broken || w === F.last || w.m < .5) continue; const x = L[0] + F.g * 45, T = (w.bz - crestZ(w, x)) / D.c, dz = Math.abs(crestZ(w, x) - L[2]); if (T < 7 || crestZ(w, x) < w.bz - 170 || section(w, x).H < .35) continue; const s = w.m * ss(6, 13, T) / (1 + dz / 90); if (s > bs) { bs = s; best = w; } } return best;
}
function updateBirds(dt) {
  if (G.state === "TITLE" && !G.title) return; if (!flock) { BIRDS.next -= dt; if (BIRDS.next <= 0) { BIRDS.next = 5; if (waves.some(w => !w.broken)) { newFlock(); BIRDS.next = rnd(35, 90); } } return; }
  const F = flock, L = F.b[0], N = F.b.length, last = F.b[N - 1]; F.t += dt; let tv; // tv = wanted velocity of the leader
  const flat = (dx, dz, y, sp) => { const l = Math.hypot(dx, dz) || 1; return [dx / l * sp, clamp((y - L.p[1]) * .8, -4.2, 2.6), dz / l * sp]; };
  if (F.st === "FLY") {
    if (!F.w || F.w.broken || !waves.includes(F.w)) F.w = F.n < F.max ? pickWave(F) : null;
    if (F.w) { const w = F.w, T = 2.2, tx = L.p[0] + F.g * birdSp * T, q = glidePos(w, tx, L), dz = q[2] + D.c * T - L.p[2], off = Math.abs(dz - D.c * T); // aims at the place in front of the wave where they will meet
      tv = [F.g * birdSp * .8, 0, dz / T]; const sp = Math.hypot(tv[0], tv[2]), m = Math.min(1, birdSp * 1.15 / sp); tv[0] *= m; tv[2] *= m; const far = ss(3, 45, off), over = 1.4 + seaY(L.p[0], L.p[2]); tv[1] = clamp((Math.max(over, lerp(q[1], 13, far)) - L.p[1]) * .7, -4.4, 2.5);
      const here = glidePos(w, L.p[0], L); if (Math.abs(here[2] - L.p[2]) < 1.6 && L.p[1] < here[1] + 2.4) { F.st = "GLIDE"; F.t = 0; F.n++; }
      if (F.t > 30) { F.w = null; F.n = F.max; } }
    else { const home = F.n >= F.max; tv = flat(F.g, home ? -.55 : -.35 * Math.sin(F.t * .35 + 1) - ss(-150, -90, L.p[2]), home ? 24 : 12, birdSp); if (!home && F.t > 14) F.n = F.max; }
  } else if (F.st === "GLIDE") {
    const w = F.w, ok = waves.includes(w) && birdLift(w, L.p[0]) && birdLift(w, L.p[0] + F.g * 11) && birdLift(w, last.p[0]) && (!w.broken || section(w, last.p[0]).p > 5 && section(w, L.p[0] + F.g * 11).p > 5) && L.p[0] < 440 && L.p[0] > BAY_L + 20 && F.t < 26;
    if (!ok) { F.st = "UP"; F.t = 0; F.last = w; F.w = null; for (const b of F.b) b.up = b.i * .28; F.sd = Math.random() < .5 || Math.abs(L.p[0]) > 380 ? -1 : 1; F.h = []; tv = L.v.slice(); }
    else { const q = glidePos(w, L.p[0], L), sp = birdSp * (1 + .06 * Math.sin(F.t * .5)); tv = [F.g * sp, clamp((q[1] - L.p[1]) * 3, -3, 3), D.c + clamp((q[2] - L.p[2]) * 1.6, -4, 4)]; for (const o of [actor.pos, ...crowd.map(n => n.pos)]) if (o && Math.abs(o[0] - L.p[0] - F.g * 5) < 9 && Math.abs(o[2] - L.p[2]) < 3.5) tv[1] = Math.max(tv[1], (o[1] + 2.3 - L.p[1]) * 1.6); }
  } else { // UP: the speed carries them up, then a wide turn out to sea, back along the line of the waves
    const u = ss(0, 4.5, F.t), a = Math.PI * .5 * Math.min(1, F.t / 3.2) + (F.sd < 0 ? Math.PI * .5 * ss(3.2, 6.5, F.t) : -Math.PI * .4 * ss(3.2, 6, F.t)); tv = [F.g * Math.cos(a) * birdSp, lerp(4.6, 1.2, u), -Math.sin(a) * birdSp + D.c * .4 * (1 - u)];
    if (F.t > 6.5) { if (F.sd < 0) F.g = -F.g; F.st = "FLY"; F.t = 0; }
  }
  { const s = seaY(L.p[0], L.p[2]); if (L.p[1] < s + .4) tv[1] = Math.max(tv[1], 1.2); }
  const flown = F.st === "GLIDE"; const kv = flown ? 3.2 : 1.5; for (let j = 0; j < 3; j++) L.v[j] = damp(L.v[j], tv[j], kv, dt); L.p = V.mad(L.p, L.v, dt); F.e += birdSp * dt; F.h.unshift([L.p.slice(), F.e]); while (F.h.length > 2 && F.e - F.h[F.h.length - 1][1] > 16) F.h.pop();
  for (const b of F.b) { // the others: one behind the other, in the glide each in its own place in front of the wave
    if (b.i) { let j = 0; while (j < F.h.length - 1 && F.e - F.h[j][1] < b.s) j++; const hq = F.h[j], short = b.s - (F.e - hq[1]); let q = hq[0]; if (short > .2) q = V.mad(q, V.norm(L.v), -short); q = V.add(q, [0, .25 * b.i * (1 - b.k) * .5, .5 * Math.sin(b.sd) * (1 - b.k)]); if (b.up > 0) b.up -= dt; const on = F.w || F.last; const wantK = flown || F.st === "UP" && b.up > 0 && on && birdLift(on, b.p[0]) ? 1 : 0; b.k = damp(b.k, wantK, wantK ? 1.6 : 2.4, dt);
      let vq = L.v; if (b.k > .01 && on && waves.includes(on)) { const gx = L.p[0] - F.g * b.s, g = glidePos(on, F.st === "GLIDE" ? gx : b.p[0], b); q = V.lerp(q, g, b.k); }
      const e = V.sub(q, b.p), l = V.len(e), m = Math.min(1, 7 / (l * 2.2 + .01)); const wv = V.mad(vq, e, 2.2 * m); for (let i = 0; i < 3; i++) b.v[i] = damp(b.v[i], wv[i], 4, dt); b.p = V.mad(b.p, b.v, dt); } else b.k = damp(b.k, flown ? 1 : 0, 2, dt);
    const s = seaY(b.p[0], b.p[2]); b.h = b.p[1] - s; if (b.h < .28) { b.p[1] = s + .28; b.v[1] = Math.max(b.v[1], 0); }
    // flapping: when climbing and in level flight a few beats, then a glide; the beat runs down the line. Never while it rides the wave
    const cyc = (G.t - b.i * .35) % 5.2 < 2.3 ? 1 : 0, want = b.k > .5 || b.v[1] < -1 ? 0 : F.st === "UP" && F.t < .7 + b.i * .28 ? 0 : b.v[1] > .8 ? 1 : cyc; b.fl = damp(b.fl, want, 3, dt); b.ph += dt * (b.fl > .05 ? 13 : 3);
    const ac = b.a, ax = (b.v[0] - (b.vo ? b.vo[0] : b.v[0])) / dt, az = (b.v[2] - (b.vo ? b.vo[2] : b.v[2])) / dt; b.vo = b.v.slice(); ac[0] = damp(ac[0], ax, 3, dt); ac[1] = damp(ac[1], az, 3, dt); // banks into the turn like an aeroplane
    const hd = V.norm([b.v[0], 0, b.v[2] * (1 - .55 * b.k)]), rt = [-hd[2], 0, hd[0]], lat = ac[0] * rt[0] + ac[1] * rt[2]; let r = Math.atan2(lat, 9.8) * 1.25; if (b.k > .05 && F.st !== "FLY") { const e = .7, sl = (seaY(b.p[0] + rt[0] * e, b.p[2] + rt[2] * e) - seaY(b.p[0] - rt[0] * e, b.p[2] - rt[2] * e)) / (2 * e); r = lerp(r, -Math.atan(sl) * .75, b.k * ss(2.5, .8, b.h)); } b.roll = damp(b.roll, clamp(r, -1.1, 1.1), 4, dt); b.hd = hd; b.rt = rt;
  }
  const d = Math.hypot(L.p[0] - actor.pos[0], L.p[2] - actor.pos[2]); if (F.n >= F.max && F.st === "FLY" && (d > 260 || F.t > 40) || d > 420) flock = null;
}
const mulB = (A, x, y, z, p) => { const t = (v, w) => [0, 1, 2].map(j => A.X[j] * v[0] + A.Y[j] * v[1] + A.Z[j] * v[2] + w * A.p[j]); return { X: t(x, 0), Y: t(y, 0), Z: t(z, 0), p: t(p, 1) }; };
function drawBirds() {
  if (!flock) return; for (const b of flock.b) {
    if (!b.hd) continue; const d = V.sub(b.p, cam.eye), Ld = V.len(d); if (Ld > 420 || -V.dot(d, cam.Z) < -3) continue; const pit = clamp(b.v[1] / birdSp, -.5, .5) * .8, Zb = V.norm([b.hd[0], pit, b.hd[2]]), cr = Math.cos(b.roll), sr = Math.sin(b.roll), up = V.norm(V.cross(Zb, b.rt)), U0 = up[1] < 0 ? V.mul(up, -1) : up, Y = V.norm(V.add(V.mul(U0, cr), V.mul(b.rt, sr))), X = V.cross(Y, Zb);
    const s = Math.sin(b.ph), s2 = Math.sin(b.ph - .9), a1 = lerp(.10 + .02 * Math.sin(G.t * 1.7 + b.sd), .08 + .62 * s, b.fl), a2 = lerp(-.24 + .03 * Math.sin(G.t * 2.1 + b.sd), -.18 + .50 * s2, b.fl), A = { X, Y, Z: Zb, p: V.mad(b.p, Y, lerp(0, -.05 * s, b.fl)) }, parts = [[BIRD.body, A]];
    for (const q of [0, 1]) { const sd = q ? 1 : -1, W = mulB(A, [Math.cos(a1), sd * Math.sin(a1), 0], [-sd * Math.sin(a1), Math.cos(a1), 0], [0, 0, 1], [sd * .03, .055, 0]), O = mulB(W, [Math.cos(a2), sd * Math.sin(a2), 0], [-sd * Math.sin(a2), Math.cos(a2), 0], [0, 0, 1], [sd * .49, 0, .118]); parts.push([BIRD.inn[q], W], [BIRD.out[q], O]); }
    for (const [m, M] of parts) drawObj(m, m.n, M4.basis(M.X, M.Y, M.Z, M.p), 0, 1);
    if (!cam.under && b.h < 2.2 && Ld < 90) { // its dark mirror image on the smooth face
      const e = .6, y0 = seaY(b.p[0], b.p[2]), gx = (seaY(b.p[0] + e, b.p[2]) - seaY(b.p[0] - e, b.p[2])) / (2 * e), gz = (seaY(b.p[0], b.p[2] + e) - seaY(b.p[0], b.p[2] - e)) / (2 * e), n = V.norm([-gx, 1, -gz]), q0 = [b.p[0], y0, b.p[2]]; gl.uniform3f(pObj.u("uPl"), y0 - gx * b.p[0] - gz * b.p[2], gx, gz); gl.uniform1f(pObj.u("uSee"), .62 * ss(2.2, .5, b.h) * ss(90, 50, Ld));
      const mv = v => V.mad(v, n, -2 * V.dot(v, n)); for (const [m, M] of parts) drawObj(m, m.n, M4.basis(mv(M.X), mv(M.Y), mv(M.Z), V.add(q0, mv(V.sub(M.p, q0)))), 0, .06); gl.uniform1f(pObj.u("uSee"), 0); }
  }
}
