"use strict";
/* seabed.js - what lies on the bottom and what lives there, and how much of it is drawn.
   Graphics quality G.gfx: 0 Low (fewer pixels and drops), 1 Medium, 2 High (rocks, sea grass and fish under water). Chosen in the menu, stored in the browser, ?gfx=0..2 */
const GFX = ["Low", "Medium", "High"];
G.gfx = matchMedia("(pointer:coarse)").matches ? 1 : 2; try { const s = localStorage.getItem("surfgame.gfx"); if (s !== null && isFinite(s)) G.gfx = clamp(Math.round(+s), 0, 2); } catch (e) { } { const v = parseFloat(new URLSearchParams(location.search).get("gfx")); if (isFinite(v)) G.gfx = clamp(Math.round(v), 0, 2); }
function setGfx(i) { G.gfx = i; try { localStorage.setItem("surfgame.gfx", i); } catch (e) { } resScale = 1; resize(); }
resize();

/* ---- sharp rocks: a disc pulled up into a few jagged peaks. Unit size: radius 1, from 0 (foot) to 1 (highest tip) */
const SMESH = [0, 1, 2, 3, 4].map(s => {
  const v = [], A = 18, B = 8, pk = [0, 1, 2, 3, 4].map(i => { const a = i * 1.9 + s * 1.3 + hash2(i, s) * 2, d = i ? .22 + .34 * hash2(i, s + 9) : .08; return [d * Math.cos(a), d * Math.sin(a), i ? .42 + .45 * hash2(i, s + 4) : 1, 1.25 + 1.5 * hash2(i, s + 7)]; });
  const P = (i, k) => { k = (k + A) % A; const j = hash2(i * 5 + s * 17, k), a = (k + .7 * (j - .5)) / A * 6.2832, r = i / B * (i === B ? .90 + .2 * j : 1), x = r * Math.cos(a), z = r * Math.sin(a); let y = 0; for (const [px, pz, h, sl] of pk) y = Math.max(y, h - sl * Math.pow(Math.hypot(x - px, z - pz), .82)); return [x, i === B ? 0 : Math.max(.02, y - .10 * (i ? hash2(k + s, i * 3) : 0)), z]; };
  for (let i = 0; i < B; i++) for (let k = 0; k < A; k++) for (const T of [[[i, k], [i + 1, k + 1], [i + 1, k]], [[i, k], [i, k + 1], [i + 1, k + 1]]]) { const [a, b, c] = T.map(q => P(...q)); let n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))); if (!isFinite(n[0])) continue; if (n[1] < 0) n = V.mul(n, -1); const g = .75 + .5 * hash2(i * 13 + s, k * 3 + (T[1][0] === i ? 1 : 0)); for (const p of [a, b, c]) v.push(...p, ...n, .33 * g, .305 * g, .275 * g, .30); } // every facet has its own shade
  const o = makeVAO(new Float32Array(v), [3, 3, 4]); o.n = v.length / 10; return o;
});
/* ---- The Point: boulders in front of the cliff, flat enough to walk over, from the last one you jump in. [x, z, radius, top] */
const PATHB = Array.from({ length: 10 }, (_, i) => { const t = i / 9, x = 904 + 26 * t ; return [x, coast(x) + 1.5 - 13.5 * t , i === 9 ? 4.4 : 3.9 + .4 * hash2(i, 71), i === 0 ? .75 : i === 9 ? 1.2 : 1.0 + .25 * hash2(i, 72)]; });
/* what has to stay free: the way along the beach to the first boulder, the water in front of the start and in front of the last boulder */
const laneP = (x, z, r) => { const a = [866, coast(866) + 4], b = PATHB[0], u = clamp(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)), 0, 1), J = PATHB[9]; return Math.hypot(x - lerp(a[0], b[0], u), z - lerp(a[1], b[1], u)) < r + 1.8 || Math.abs(x - 865) < 6 + r && z < coast(865) + 2 || z < J[1] + 2 && Math.abs(x - J[0]) < 5.5 + r || PATHB.some(b => Math.hypot(b[0] - x, b[1] - z) < b[2] * .9 + r * .8); };
/* how far out the rocks reach, metres from the shore. The waves and the riders pass further out */
const rockOut = x => x < 900 ? lerp(16, 24, ss(700, 870, x)) : lerp(18, 33, ss(936, 952, x));
/* sharp rocks around them, partly out of the water: many small ones, some big stacks. [x, z, radius, top, how deep the foot goes] */
const SHARPS = (() => { const o = []; for (let i = 0; i < 4000 && o.length < 215; i++) { const big = o.length < 16, k = hash2(i, 81), x = lerp(big ? 878 : 800, 968, Math.sqrt(k)), z = coast(Math.min(x, 940)) + 1 - rockOut(x) * (big ? .25 + .75 * hash2(i, 82) : hash2(i, 82)), l = landH(x, z), h = hash2(i, 84), r0 = big ? 2.8 + 2.4 * hash2(i, 83) : 1.05 + 2.3 * hash2(i, 83) * hash2(i, 86), t = big ? 1.6 + 2.6 * h : .15 + 2.3 * h * (.3 + .7 * hash2(i, 85)) * (.3 + .28 * r0), f = Math.max(1.2, -l + .3), r = r0 * (1 + .16 * (f - 1.2)); if (l > -.12 || laneP(x, z, r) || o.some(q => Math.hypot(q[0] - x, q[1] - z) < (q[2] + r) * .62)) continue; o.push([x, z, r, t, f]); } return o; })();
/* and round boulders thrown about: in the shallows, on the cobbles, a few further down the bay. [x, z, radius, top, height of the stone] */
const BLOBS = (() => { const o = []; for (let i = 0; i < 4000 && o.length < 120; i++) { const x = lerp(560, 962, Math.pow(hash2(i, 91), .55)), d = lerp(9, -rockOut(x) * .85, hash2(i, 92)), z = coast(Math.min(x, 940)) + d, l = landH(x, z), r = .45 + 2.7 * hash2(i, 93) * hash2(i, 94), t = l > -.1 ? l + r * (.25 + .4 * hash2(i, 95)) : hash2(i, 96) < .25 ? -.1 - .3 * hash2(i, 95) : .15 + r * .45 * hash2(i, 95); if (l > 3 || laneP(x, z, r) || SHARPS.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] * .6 + r * .8) || o.some(q => Math.hypot(q[0] - x, q[1] - z) < (q[2] + r) * .85)) continue; o.push([x, z, r, t, Math.max(r * .72, (t - l) * .62)]); } return o.filter(q => q[0] - q[2] > 795 && !(ledgeK(q[0], q[1]) > 0)); })(); // further down the bay there is only sand
function pathTop(x, z) { let y = -99; if (x < 550 || z > -20) return y; if (x > 898 && x < 936 && z < -315 && z > -385) for (const b of PATHB) { const q = Math.hypot(x - b[0], z - b[1]) / b[2]; if (q < 1) y = Math.max(y, b[3] - .36 * b[2] * (1 - Math.sqrt(1 - q * q))); } for (const b of BLOBS) { const dx = x - b[0], dz = z - b[1], q = (dx * dx + dz * dz) / (b[2] * b[2]); if (q < 1) y = Math.max(y, b[3] - b[4] * (1 - Math.sqrt(1 - q))); } return y; }
function sharpTop(x, z) { let y = -99; if (x < 795) return y; for (const b of SHARPS) { const q = Math.hypot(x - b[0], z - b[1]) / b[2]; if (q < 1) y = Math.max(y, b[3] - (b[3] + b[4]) * Math.pow(q, .82)); } return y; }
const groundH = (x, z) => Math.max(landH(x, z), pathTop(x, z)); // what she can stand on

const rockAt = (m, x, z, r, t, h, a) => { const c = Math.cos(a) * r, s = Math.sin(a) * r; drawObj(m, m.n, M4.basis([c, 0, s], [0, h, 0], [-s, 0, c], [x, t - h, z]), .25, 1); };
function drawRocks() {
  const e = cam.eye, far = (x, z, t) => { const d = Math.hypot(x - e[0], z - e[2]); if (d > (t > 0 ? 460 : 26)) return true; if (d < 20) seeThrough([x, 0, z], 1); else seeThrough(null); return false; };
  if (e[0] < -180) ROCKS.forEach(([x, z, r, t], i) => { if (!far(x, z, t)) rockAt(SMESH[i % 5], x, z, r * 1.05, t + .15, t + 2.7, i * 2.1); });
  if (e[0] > 480) { SHARPS.forEach(([x, z, r, t, f], i) => { if (!far(x, z, t)) rockAt(SMESH[i % 5], x, z, r, t, t + f, i * 1.7); }); BLOBS.forEach(([x, z, r, t, h], i) => { if (far(x, z, t)) return; const a = i * 1.9, k = .82 + .36 * hash2(i, 97), c = Math.cos(a) * r, s = Math.sin(a) * r; drawObj(BMESH[i % 3], BMESH[i % 3].n, M4.basis([c * 1.04, 0, s * 1.04], [0, h, 0], [-s * k, 0, c * k], [x, t - h * .95, z]), .25, 1); }); PATHB.forEach(([x, z, r, t], i) => { if (far(x, z, t)) return; const a = i * 2.4, c = Math.cos(a) * r * 1.06, s = Math.sin(a) * r * 1.06, h = r * .46; drawObj(BMESH[i % 3], BMESH[i % 3].n, M4.basis([c, 0, s], [0, h, 0], [-s, 0, c], [x, t - h * .95, z]), .25, 1); }); }
  seeThrough(null);
}

/* ---- under water: stones, sea grass, fish. Only drawn when the camera is down there */
const WEED = [[.20, .44, .12], [.38, .44, .12], [.48, .20, .14]].map((c, s) => {
  const v = [], n = s === 2 ? 16 : 9; for (let b = 0; b < n; b++) { const a = b * 2.4 + s, r = .10 * Math.sqrt(b), lean = .10 + .30 * hash2(b, s), h = .55 + .45 * hash2(b, s + 5), w = (s === 2 ? .035 : .055) * (.7 + .6 * hash2(b, s + 3)), dx = Math.cos(a), dz = Math.sin(a), tw = hash2(b, s + 8) * 3; let q = null;
    for (let i = 0; i <= 6; i++) { const t = i / 6, p = [dx * (r + lean * t * t) + .03 * Math.sin(t * 9 + b), h * t, dz * (r + lean * t * t) + .03 * Math.cos(t * 8 + b)], k = w * Math.sin(Math.PI * Math.min(1, .18 + t * .82)) * (1 + .25 * Math.sin(t * 20 + b)), l = [p[0] - Math.cos(tw) * k, p[1], p[2] - Math.sin(tw) * k], m = [p[0] + Math.cos(tw) * k, p[1], p[2] + Math.sin(tw) * k], nn = V.norm([-.4 * Math.sin(tw), 1, .4 * Math.cos(tw)]), g = .7 + .7 * t; if (q) for (const z of [q[0], q[1], m, q[0], m, l]) v.push(...z, ...nn, c[0] * g + .1, c[1] * g + .1, c[2] * g + .05, .2); q = [l, m]; } }
  const o = makeVAO(new Float32Array(v), [3, 3, 4]); o.n = v.length / 10; return o;
});
/* a fish, 1 long, nose to +z */
const FISH = [[[.35, .50, .62], [.86, .90, .92], [.55, .62, .66], 0], [[.92, .74, .16], [.96, .88, .45], [.30, .32, .40], 1], [[.88, .42, .14], [.96, .74, .50], [.95, .95, .92], 2]].map(([bk, be, fin, kind]) => {
  const v = [], N = 12, S = 10, H = kind ? .23 : .13, W = kind ? .075 : .065, ring = (i, k) => { const t = i / N, z = .5 - t * .80, a = k / S * 6.2832, p = Math.pow(Math.sin(Math.PI * Math.min(1, .03 + t * .93)), .62) * (1 - .38 * t); return [W * p * Math.cos(a), H * p * Math.sin(a), z]; };
  const col = p => { let c = V.lerp(be, bk, ss(-.05, .06, p[1])); if (kind === 1 && Math.abs(p[2] - .16) < .035 || kind === 2 && (Math.abs(p[2] - .22) < .04 || Math.abs(p[2] + .04) < .04)) c = kind === 1 ? [.08, .09, .12] : [.97, .97, .95]; return c; }, tri = (a, b, c, k) => { const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))); if (isFinite(n[0])) for (const p of [a, b, c]) v.push(...p, ...(k ? n : V.norm([p[0] / W / W, p[1] / H / H, .01])), ...(k || col(p)), .8); };
  for (let i = 0; i < N; i++) for (let k = 0; k < S; k++) { tri(ring(i, k), ring(i + 1, k), ring(i + 1, k + 1)); tri(ring(i, k), ring(i + 1, k + 1), ring(i, k + 1)); }
  tri([0, 0, -.27], [0, .15, -.50], [0, .02, -.40], fin); tri([0, 0, -.27], [0, -.15, -.50], [0, -.02, -.40], fin); tri([0, H * .85, .16], [0, H * 1.45, -.06], [0, H * .55, -.16], fin); tri([0, -H * .8, .02], [0, -H * 1.35, -.12], [0, -H * .5, -.16], fin);
  for (const s of [1, -1]) { tri([s * W * .8, -.02, .18], [s * (W + .07), -.07, .06], [s * W * .8, -.06, .10], fin); for (const k of [0, 1, 2, 3]) { const a = k * 1.571, b = a + 1.571, o = [s * W * .62, .018, .375], r = .019; tri(V.add(o, [s * .012, 0, 0]), V.add(o, [0, r * Math.cos(a), r * Math.sin(a)]), V.add(o, [0, r * Math.cos(b), r * Math.sin(b)]), [.03, .03, .04]); } }
  const o = makeVAO(new Float32Array(v), [3, 3, 4]); o.n = v.length / 10; return o;
});
/* bare rock or sand? 0..1 */
const rocky = (x, z) => { const d = z - coast(x); return Math.max(ss(-345, -375, x) * ss(-14, -24, z), ss(845, 880, x) * ss(4, -4, d), ...SPOTS.map(s => s.reef ? ss(1.25, .8, Math.hypot((x - s.x) / s.reef[1], (z - s.reef[0]) / (s.reef[1] * 1.35))) : 0)); };
const CELL = 2.3, cells = new Map();
function cell(i, j) { // [0 rock or 1 plant, x, z, floor, width, height, angle, kind]
  const key = i * 4096 + j; let c = cells.get(key); if (c) return c; if (cells.size > 6000) cells.clear(); c = []; const X = i * CELL, Z = j * CELL, k = rocky(X, Z);
  const put = (n, q) => { const x = X + CELL * hash2(i + n * 31, j), z = Z + CELL * hash2(i, j + n * 17), y = landH(x, z); if (y < -.9) q(x, z, y, hash2(i * 3 + n, j * 5)); };
  if (hash2(i, j + 91) < lerp(.16, .97, k)) put(1, (x, z, y, h) => { const r = lerp(.14, .55, h * h) + k * (.45 + 1.25 * h), t = Math.min(k > .4 ? .5 + 2.6 * h * hash2(j, i) : r * .5, -y - 1.15); if (t > .05) c.push([0, x, z, y, r, t, h * 9, k > .4 ? 0 : 1]); });
  if (k > .4) put(2, (x, z, y, h) => { const t = Math.min(.35 + .9 * h, -y - 1.05); if (t > .05) c.push([0, x, z, y, .45 + .7 * h, t, h * 7, 0]); });
  if (vnoise(X * .11, Z * .11 + 40) > (k > .4 ? .42 : .60)) for (let n = 3; n < 5; n++) if (hash2(i + n, j - n) < .62) put(n, (x, z, y, h) => { const t = Math.min((k > .4 ? .5 : .35) + 1.1 * h, -y - .5); if (t > .2) c.push([1, x, z, y, .7 + .5 * h, t, h * 20, Math.floor(hash2(j, i + n) * 2.99)]); });
  cells.set(key, c); return c;
}
const schools = [];
function drawFish(e) {
  const t = G.t; while (schools.length < 4) schools.push({ i: schools.length, x: 1e9, z: 0, a: 0, t: 0 });
  for (const s of schools) {
    if (Math.hypot(s.x - e[0], s.z - e[2]) > 21) { s.ok = 0; for (let q = 0; q < 6 && !s.ok; q++) { const a = Math.atan2(-cam.Z[0], -cam.Z[2]) + rnd(-1.3, 1.3), d = rnd(5, 14); s.x = e[0] + Math.sin(a) * d; s.z = e[2] + Math.cos(a) * d; s.ok = landH(s.x, s.z) < -1.5 ? 1 : 0; } s.a = rnd(6.28); s.n = Math.floor(rnd(7, 16)); s.k = Math.floor(rnd(0, 3)); s.L = [.16, .24, .20][s.k] * rnd(.8, 1.4); s.h = rnd(.25, .75); s.t = t; }
    const dt = clamp(t - s.t, 0, .1); s.t = t; if (!s.ok) { s.x = 1e9; continue; } const ax = s.x - actor.pos[0], az = s.z - actor.pos[2], near = ss(3.2, 1.2, Math.hypot(ax, az)); s.a += (.35 * Math.sin(t * .31 + s.i * 2) + (landH(s.x + Math.sin(s.a) * 3, s.z + Math.cos(s.a) * 3) > -1.4 ? 1.8 : 0)) * dt; if (near > 0) s.a += clamp(wrapPi(Math.atan2(ax, az) - s.a) * 5, -5, 5) * near * dt; const v = .55 + 2.4 * near; s.x += Math.sin(s.a) * v * dt; s.z += Math.cos(s.a) * v * dt; // they get out of her way
    for (let i = 0; i < s.n; i++) { const p = hash2(i, s.i), q = hash2(s.i, i + 5), w = t * (.5 + .4 * p) + i * 1.7, x = s.x + (p - .5) * 2.4 + .25 * Math.sin(w), z = s.z + (q - .5) * 2.4 + .25 * Math.cos(w * .9), gy = landH(x, z), top = seaY(x, z) - .45, y = lerp(gy + .35, top, clamp(s.h + .35 * (hash2(i + 3, s.i) - .5) + .06 * Math.sin(w * 1.3), 0, 1)); if (top < gy + .5) continue; const a = s.a + .25 * Math.sin(w * .8) + .16 * Math.sin(t * (9 + 8 * near) + i * 2), L = s.L * (.8 + .4 * q), c = Math.cos(a) * L, d = Math.sin(a) * L; drawObj(FISH[s.k], FISH[s.k].n, M4.basis([c, 0, -d], [0, L, 0], [d, .06 * L * Math.sin(w), c], [x, y, z]), 0, 1); }
  }
}
function drawSeabed() {
  if (!cam.under) return; if (cam.eye[0] < -300) BOULD.forEach(([x, z, r, t], i) => { const d = Math.hypot(x - cam.eye[0], z - cam.eye[2]), y = landH(x, z), h = t - .12 * r - y; if (d < 24 && h > .4) rockAt(SMESH[i % 5], x, z, r * 2.1, y + h, h + .3, i * 1.1); }); /* the foot of the boulders, down to the floor */ if (G.gfx < 1) return; const e = cam.eye, hi = G.gfx > 1, D0 = hi ? 17 : 10, r = Math.ceil(D0 / CELL), ci = Math.floor(e[0] / CELL), cj = Math.floor(e[2] / CELL), f = V.mul(cam.Z, -1), t = G.t; seeThrough(null);
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const [k, x, z, y, w, h, a, m] of cell(ci + i, cj + j)) { const dx = x - e[0], dz = z - e[2], d = Math.hypot(dx, dz); if (d > D0 || d > 2.5 && dx * f[0] + (y - e[1]) * f[1] + dz * f[2] < 0 || d < (k ? 2.4 : w + .5) || k && !hi) continue;
    if (!k) rockAt(m ? BMESH[Math.floor(a) % 3] : SMESH[Math.floor(a * 3) % 5], x, z, w, y + h, m ? h * 1.2 : h + .25, a); else { const s = .20 * Math.sin(t * .9 + x * .5) + .06 * Math.sin(t * 2.1 + a), c = .16 * Math.cos(t * .7 + z * .4); drawObj(WEED[m], WEED[m].n, M4.basis([w * Math.cos(a), 0, w * Math.sin(a)], [h * s, h, h * c], [-w * Math.sin(a), 0, w * Math.cos(a)], [x, y - .03, z]), 0, 1); } } // sea grass sways with the swell
  if (hi) drawFish(e);
}
