"use strict";
/* world.js - terrain, palms, particles, board trail, and the render pass. */
const LOOKS = {
  morning: { name: "Morning", sun: [-.50, .36, -.80], sunC: [1.55, 1.32, 1.02], zen: [.07, .27, .64], hor: [.60, .78, .88], deep: [.006, .070, .078], scat: [.045, .42, .33] },
  midday: { name: "Midday", sun: [.42, .80, -.45], sunC: [1.55, 1.46, 1.30], zen: [.06, .25, .62], hor: [.50, .74, .90], deep: [.006, .085, .110], scat: [.040, .46, .44] },
  sunset: { name: "Sunset", sun: [-.30, .125, -.95], sunC: [1.75, .86, .36], zen: [.13, .20, .42], hor: [.92, .54, .32], deep: [.014, .060, .078], scat: [.10, .36, .30] },
};
let look = LOOKS.morning;
const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash2(i, j), hash2(i + 1, j), a), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), a), b); };
const fbm2 = (x, y) => .5 * vnoise(x, y) + .27 * vnoise(x * 2.1 + 5, y * 2.1) + .15 * vnoise(x * 4.3, y * 4.3 + 9) + .08 * vnoise(x * 9, y * 9);
const ROCKS = Array.from({ length: 92 }, (_, i) => { const x = -592 + 158 * hash2(i, 21); return [x, -56 - 16 * ss(-450, -560, x) - 50 * hash2(i, 22) * hash2(i, 25), 3.2 + 3.6 * hash2(i, 23), .35 + 1.5 * hash2(i, 24)]; });
/* how deep you are in the rocks: metres of water over the bottom there, 99 = nowhere near */
const rockDepth = (x, z) => x > 850 ? -Math.max(sharpTop(x, z), pathTop(x, z)) : x < -340 && z < -24 && z > -300 ? Math.min(x < -425 && z > -190 ? -landH(x, z) : 99, -bouldTop(x, z)) : 99;
/* boulders at Rocks, [x, z, radius, height of the top above the calm sea]: a few in the line-up, some just under the surface where the wave runs, many on the way out from the beach */
const BOULD = (() => {
  const o = [[-586, -214, 3.4, .9], [-592, -246, 3.0, .5], [-571, -262, 2.6, -.25], [-528, -258, 2.8, .35], [-541, -207, 2.4, -.30], [-512, -246, 2.2, -.45]], line = x => -236 + (x + 553) * .52;
  for (const [x, dz, r, t] of [[-519, 5, 2.3, -.34], [-493, -4, 2.6, -.28], [-470, 8, 2.1, -.42], [-447, -2, 2.7, -.30], [-421, 6, 2.2, -.38], [-396, -5, 2.4, -.33], [-372, 4, 2.0, -.45]]) o.push([x, line(x) + dz, r, t]);
  for (let i = 0; i < 90 && o.length < 43; i++) { const k = .12 + .80 * hash2(i, 61), x = lerp(-392, -548, k) + 62 * (hash2(i, 62) - .5), z = lerp(5, -232, k) + 44 * (hash2(i, 63) - .5), r = 1.3 + 2.1 * hash2(i, 64); if (z > -34 || z < -205 || o.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + r + 3.5)) continue; o.push([x, z, r, hash2(i, 65) < .55 ? -.12 - .5 * hash2(i, 66) : .25 + .8 * hash2(i, 66)]); }
  for (let i = 0; i < 900 && o.length < 84; i++) { const x = lerp(-600, -372, hash2(i, 101)), z = lerp(-40, -192, hash2(i, 102)), r = .8 + 2.6 * hash2(i, 103) * hash2(i, 104); if (z < line(x) + 34 || Math.abs(z - lerp(-20, -225, (x + 392) / -156)) < 7 + r || o.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + r + 1.2)) continue; o.push([x, z, r, hash2(i, 105) < .3 ? -.1 - .4 * hash2(i, 106) : .2 + r * .4 * hash2(i, 106)]); } // more of them inside, the way out from the beach stays open
  return o;
})();
/* the boulders and the swell: where the curl of this swell runs, the way is free (they lie about a metre under the surface: one rides over them, but whoever falls or dives there gets hurt), except for one that sticks out and has to be avoided. Bigger swell breaks further out, over other stones.
   Under 6 ft it is the other way round: the waves break in the middle of them */
for (const b of BOULD) b[4] = b[3];
function fitRocks() {
  const S = SPOTS[0], key = S.lu.toFixed(1) + S.crash; if (fitRocks.k === key) return; fitRocks.k = key; const path = []; let x = S.x, zw = S.lu + 4 - wrapZ(S.x); for (let i = 0; i < 400 && x < -270; i++) { const z = zw + wrapZ(x); path.push([x, z]); if (z > -30) break; zw += D.c * .25; x += D.c * 1.0 * .25 * (S.crash ? 1.1 : D.V0 * RKS[0][2] * pointV(x - S.x) / D.c); }
  const at = bx => { let p = path[0]; for (const q of path) if (Math.abs(q[0] - bx) < Math.abs(p[0] - bx)) p = q; return p; }; let one = null, best = 1e9; BOULD.forEach((b, i) => {
    if (S.crash) { const q = b[1] - wrapZ(b[0]) + wrapZ(S.x) - S.lu; if (b[0] > -575 && b[0] < -385 && q > 1 && q < 46 && b[2] > .9) b[3] = Math.max(b[4], .35 + .75 * hash2(i, 131)); else b[3] = b[4]; return; }
    const p = at(b[0]), near = b[0] > p[0] - 14 && b[0] < p[0] + 14, d = b[1] - p[1]; b[3] = b[4]; if (!near || d < -26) return; // d = metres on the beach side of the curl
    if (d < 32) { b[3] = clamp(b[4], -.86 - .07 * D.H - .04, -.62 - .07 * D.H - .20 * hash2(i, 132)); /* just under the surface: enough water to ride over it, not enough to dive there */ const q = Math.abs(b[0] + 470) + 6 * Math.abs(d - 5); if (d > 0 && d < 14 && b[2] > 1.4 && q < best) { best = q; one = b; } } else if (d < 62 && hash2(i, 133) < .6) b[3] = Math.min(b[4], -.55);
  }); if (one) one[3] = .55; fitRocks.one = one;
}
function bouldTop(x, z) { let y = -99; if (x > -330 || x < -606 || z > -20 || z < -280) return y; for (const b of BOULD) { const r = Math.hypot(x - b[0], z - b[1]) / b[2]; if (r < 1) y = Math.max(y, b[3] - .75 * b[2] * (1 - Math.sqrt(1 - r * r))); } return y; }
const bottomH = (x, z) => x > 850 ? Math.max(landH(x, z), sharpTop(x, z), pathTop(x, z)) : Math.max(landH(x, z), bouldTop(x, z));
const BMESH = [0, 1, 2].map(s => { const v = [], A = 34, B = 18, P = (i, k) => { k = (k + A) % A; const a = Math.PI * i / B, q = k / A * 6.2832, n = [Math.sin(a) * Math.cos(q), Math.cos(a), Math.sin(a) * Math.sin(q)], e = vnoise(n[0] * 2.3 + s * 9 + n[1], n[2] * 2.3 + 20 - n[1]), r = .80 + .24 * e + .07 * vnoise(n[0] * 7 + n[1] * 5 + s, n[2] * 7 + 40) + .10 * Math.sin(q * 2 + s * 2) * Math.sin(a) * Math.sin(a); const y = n[1] * r, y1 = .80; return [n[0] * r, y > y1 ? y1 + .16 * Math.tanh((y - y1) / .16) : y, n[2] * r]; }, NN = {}, nv = (i, k) => { if (i === 0) k = 0; const key = i + "," + (k + A) % A; if (NN[key]) return NN[key]; const h = i === 0 ? [P(1, 0), P(1, A >> 2), P(1, A >> 1), P(1, 3 * A >> 2)] : [P(Math.max(i - 1, 0), k), P(i, k + 1), P(Math.min(i + 1, B), k), P(i, k - 1)], n = V.norm(V.cross(V.sub(h[2], h[0]), V.sub(h[3], h[1]))), c = P(i, k); return NN[key] = V.dot(n, c) < 0 || i === 0 && n[1] < 0 ? V.mul(n, -1) : n; };
  for (let i = 0; i < B; i++) for (let k = 0; k < A; k++) for (const T of [[[i, k], [i + 1, k + 1], [i + 1, k]], [[i, k], [i, k + 1], [i + 1, k + 1]]]) { const [a, b, c] = T.map(q => P(...q)), n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))); if (!isFinite(n[0])) continue; const m = V.dot(n, a) < 0 ? V.mul(n, -1) : n; for (const [p, sn] of [[a, nv(...T[0])], [b, nv(...T[1])], [c, nv(...T[2])]]) { const g = vnoise(p[0] * 8 + s * 5 + p[1] * 4, p[2] * 8 + 30) * .7 + .3 * hash2(Math.round(p[0] * 40) + s, Math.round(p[2] * 40)), h = ss(.2, .9, p[1]); v.push(...p, ...V.norm(V.add(V.mul(m, .15), sn)), .21 + .10 * g + .06 * h, .20 + .09 * g + .05 * h, .18 + .06 * g + .04 * h, .45); } }
  const o = makeVAO(new Float32Array(v), [3, 3, 4]); o.n = v.length / 10; return o; });
function drawBoulders() { const e = cam.eye; if (e[0] > -230) return; for (let i = 0; i < BOULD.length; i++) { const [x, z, r, t] = BOULD[i], d = Math.hypot(x - e[0], z - e[2]); if (d > (t > 0 ? 420 : 26)) continue; if (d < 20) seeThrough([x, 0, z], 1); else seeThrough(null); const a = i * 2.4, c = Math.cos(a) * r, s = Math.sin(a) * r, h = r * .75; drawObj(BMESH[i % 3], BMESH[i % 3].n, M4.basis([c, 0, s], [0, h, 0], [-s, 0, c], [x, t - h * .95, z]), .25, 1); } seeThrough(null); }
function landH(x, z, bare) { // bare = without the single rocks at Rocks, they are drawn on their own
  x -= clamp(x, -300, 622); /* the bay: the old one, 940 m longer in the middle */ const x1 = arguments[0], p2 = ss(500, 620, x1), pt = ss(-405, -520, x1), ax = Math.abs(x), hl = ss(330, x1 > 0 ? 415 : 520, ax + (x1 > 0 ? 14 : 40) * (vnoise(z * .02, 3) - .5)), front = coast(x1) - 210 * hl - 60 * ss(520, 800, ax) + 18 * (vnoise(x1 * .03, 7) - .5) * hl - pt * (46 + 14 * vnoise(x1 * .07, 5)) * (1 - hl), d = z - front; // d = metres inland
  let y = d < 0 ? -bedAt(-d * bedS(x1)) : d * .055; // BED in wave.js
  if (d > 0) { y += 2.2 * ss(26, 50, d) * (.4 + vnoise(x1 * .05, z * .06)); y += ss(50, 260, d) * (12 + 46 * fbm2(x1 * .006 + 3, z * .006)); const cl = Math.max(hl, .42 * pt) * ss(2, 16, d) * (16 + 52 * fbm2(x1 * .013, z * .013 + 4)); y += cl + p2 * ss(10, 62, d) * (12 + 34 * fbm2(x1 * .011 + 7, z * .011)); } const p4 = ss(912, 955, x1); if (p4 > 0) { if (d > 0) y += p4 * ss(5, 17, d) * (13 + 26 * fbm2(x1 * .03, z * .03 + 2)); } // the end of it is a cliff in deep water
  if (p2 > 0 && d > -9 && d < 16) y += .45 * ss(780, 845, x1) * vnoise(x1 * .42, z * .42) * ss(-9, -2, d) * ss(16, 10, d); // The Point: a strip of cobbles, a hill behind it
  for (const [sx, sz, r, h] of [[-300, -250, 15, 46], [-335, -300, 11, 27], [400, -720, 17, 38], [446, -668, 10, 20]]) { const q = Math.hypot(x - sx, z - sz) / (r * (.8 + .5 * vnoise(x * .16, z * .16))); if (q < 1.4) y = Math.max(y, h * (1 - ss(.35, 1.25, q)) * (.8 + .4 * vnoise(x * .25, z * .25)) - 3); }
  for (const s of SPOTS) { const r = s.reef; if (!r) continue; const q = Math.hypot((x1 - s.x) / r[1], (z - r[0]) / (r[1] * 1.35)); if (q < 1.15) y += 1.9 * ss(1.15, .5, q) * vnoise(x1 * .16, z * .16 + 3) * vnoise(x1 * .05 + 7, z * .07) * .38; } // boulders
  if (pt > 0 && !bare) for (const q of ROCKS) { const r = Math.hypot(x1 - q[0], z - q[1]) / q[2]; if (r < 1.3) y = Math.max(y, q[3] - 2.6 * r * r * (.8 + .5 * vnoise(x1 * .9, z * .9))); } // rocks sticking out of the water inside, next to the cliff
  return y;
}
const terrain = (() => {
  const xs = [], zs = []; for (let x = -1200; x < -730; x += 12) xs.push(x); for (let x = -730; x < -600; x += 3.2) xs.push(x); for (let x = -600; x < -430; x += 1.7) xs.push(x); for (let x = -430; x < 480; x += 7) xs.push(x); for (let x = 480; x < 868; x += 4.8) xs.push(x); for (let x = 868; x < 962; x += 1.9) xs.push(x); for (let x = 962; x < 1060; x += 3.6) xs.push(x); for (let x = 1060; x < 1120; x += 7) xs.push(x); for (let x = 1120; x <= 1600; x += 14) xs.push(x);
  for (let z = -760; z < -600; z += 12) zs.push(z); for (let z = -600; z < -390; z += 5) zs.push(z); for (let z = -390; z < -296; z += 2) zs.push(z); for (let z = -296; z < -200; z += 3.4) zs.push(z); for (let z = -200; z < -118; z += 4.5) zs.push(z); for (let z = -118; z < -50; z += 1.7) zs.push(z); for (let z = -50; z < -16; z += 4) zs.push(z); for (let z = -16; z < 60; z += 2.5) zs.push(z); for (let z = 60; z <= 520; z += 13) zs.push(z);
  const nx = xs.length, nz = zs.length, v = new Float32Array(nx * nz * 10), idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = xs[i], z = zs[j], e = 1.5, y = landH(x, z, 1), n = V.norm([landH(x - e, z, 1) - landH(x + e, z, 1), 2 * e, landH(x, z - e, 1) - landH(x, z + e, 1)]); v.set([x, y, z, ...n, 1, 1, 1, 0], (j * nx + i) * 10); }
  let k = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], k); k += 6; }
  const o = makeVAO(v, [3, 3, 4]); gl.bindVertexArray(o.vao); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); o.n = k; return o;
})();
fitRocks.k = 0; if (D.k) fitRocks();
const props = (() => { // palms and a lifeguard hut
  const v = [], tri = (a, b, c, col) => { const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))); for (const p of [a, b, c]) v.push(...p, ...n, ...col, 0); };
  for (let i = 0; i < 118; i++) {
    const x = (hash2(i, 1) - .5) * 1000, z = 34 + hash2(i, 2) * 38, y = landH(x, z) - .3, h = 6 + hash2(i, 3) * 5, lx = (hash2(i, 4) - .5) * 3, lz = -1.2 - hash2(i, 5); let p = null;
    for (let k = 0; k <= 5; k++) { const t = k / 5, c = [x + lx * t * t, y + h * t, z + lz * t * t], r = .24 - .11 * t, ring = [0, 1, 2, 3, 4].map(q => [c[0] + r * Math.cos(q * 1.2566), c[1], c[2] + r * Math.sin(q * 1.2566)]); if (p) for (let q = 0; q < 5; q++) { const w = (q + 1) % 5; tri(p[q], ring[q], ring[w], [.52, .44, .36]); tri(p[q], ring[w], p[w], [.52, .44, .36]); } p = ring; }
    const T = [x + lx, y + h, z + lz]; for (let k = 0; k < 11; k++) { const a = k * .571 + hash2(i, k), len = 2.6 + hash2(k, i) * 1.1, dx = Math.cos(a), dz = Math.sin(a); let q = null; for (let s = 0; s <= 4; s++) { const t = s / 4, w = .46 * Math.sin(Math.PI * Math.min(1, t * .85 + .15)), c = [T[0] + dx * len * t, T[1] + .75 * t - 2.3 * t * t, T[2] + dz * len * t], l = [c[0] - dz * w, c[1] - .16, c[2] + dx * w], r = [c[0] + dz * w, c[1] - .16, c[2] - dx * w]; if (q) { const g = [.26 + .1 * t, .46, .17]; tri(q[0], c, l, g); tri(q[0], l, q[1], g); tri(q[0], q[2], r, g); tri(q[0], r, c, g); } q = [c, l, r]; } }
  }
  const box = (x0, y0, z0, x1, y1, z1, col) => { const P = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]; for (const [a, b, c, d] of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [3, 7, 6, 2], [0, 1, 5, 4]]) { tri(P[a], P[b], P[c], col); tri(P[a], P[c], P[d], col); } };
  const hy = landH(26, 20); for (const [a, b] of [[24, 18], [28, 18], [24, 22], [28, 22]]) box(a - .1, hy - 1, b - .1, a + .1, hy + 2.4, b + .1, [.85, .82, .75]); box(23.5, hy + 2.4, 17.5, 28.5, hy + 4.6, 22.5, [.90, .38, .24]); box(23.1, hy + 4.6, 17.1, 28.9, hy + 4.85, 22.9, [.95, .92, .85]);
  const o = makeVAO(new Float32Array(v), [3, 3, 4]); o.n = v.length / 10; return o;
})();
// ---- ocean grid: rows are packed around the nearest crest, columns around the camera
const sea = (() => {
  const xs = [0], rs = []; let st = .32; for (let x = 0; x < 6000;) { x += st; if (x > 26) st *= 1.075; xs.push(x); xs.unshift(-x); }
  const push = (a, b, d) => { for (let r = a; r < b - 1e-6; r += d) rs.push(r); }; push(-3, 0, .20); push(0, LS, .085); push(LS, LS + 8, .16); let r = LS + 8; st = .2; while (r < 420) { rs.push(r); r += st; st = Math.min(st * 1.045, 6); }
  const back = []; r = -3; st = .24; while (r > -9000) { r -= st; st *= 1.062; if (r > -620) st = Math.min(st, 6.5); /* fine enough for the lines far out */ back.push(r); } const R = back.reverse().concat(rs), nx = xs.length, nr = R.length, v = new Float32Array(nx * nr * 2), idx = new Uint32Array((nx - 1) * (nr - 1) * 6);
  for (let j = 0; j < nr; j++) for (let i = 0; i < nx; i++) { v[(j * nx + i) * 2] = xs[i]; v[(j * nx + i) * 2 + 1] = R[j]; } let k = 0; for (let j = 0; j < nr - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], k); k += 6; }
  const o = makeVAO(v, [2]); gl.bindVertexArray(o.vao); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); o.n = k; o.verts = nx * nr; return o;
})();
const skyQ = makeVAO(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), [2]);

// ---- particles: kind 0 foam puff, 1 droplet, 2 bubble
const PMAX = 7500, parts = [], pData = new Float32Array(PMAX * 8);
const puffs = (() => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, skyQ.buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, pData, gl.DYNAMIC_DRAW); for (const [i, o] of [[1, 0], [2, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return { vao, buf }; })();
function emit(kind, p, v, size, life, alpha, grow = 0, g = 9.8, drag = .6) { if (parts.length >= (G.gfx > 1 ? PMAX : G.gfx ? 4600 : 1400) || !G.gfx && kind < 2 && Math.random() < .5) return; parts.push({ k: kind, p: [p[0], p[1], p[2]], v: [v[0], v[1], v[2]], s: size, l: 0, m: life, a: alpha, gr: grow, g, d: drag, r: Math.random(), w: rnd(-1.5, 1.5) }); }
function updateParts(dt) { let j = 0; for (const q of parts) { q.l += dt; if (q.uw && !cam.under || q.l >= q.m || q.p[1] < -7) continue; const f = Math.exp(-q.d * dt); q.v[0] *= f; q.v[2] *= f; q.v[1] = q.v[1] * f - q.g * dt; if (q.k < 2 && !q.uw && q.p[1] > .5) { const h = ss(.5, 2.2, q.p[1]) * (q.s < .06 ? 1.1 : 1.7) * dt; q.v[2] += (SW.wind * 8 - q.v[2]) * Math.min(1, h * Math.abs(SW.wind)); } /* the wind takes everything that flies */ for (let i = 0; i < 3; i++) q.p[i] += q.v[i] * dt; q.s += q.gr * dt; parts[j++] = q; } parts.length = j; }

// ---- foam track of the board, stored on the wave face so the wave carries it up and over
let trail = [];
function drawTrail() {
  if (trail.length < 2 && wake.length < 2) return; const v = []; let prev = null;
  if (!G.title) for (const q of wake) { const u = Math.min(1, q.age / .75), w = q.wd * (1 + 1.3 * u) * (1 - .55 * u * u), al = q.al * (1 - .75 * u) * ss(1, .7, u), pt = s => { const x = q.x + q.sx * w * s, z = q.z + q.sz * w * s; return [x, seaY(x, z) + .02, z]; }, cur = [pt(1), pt(-1), al, q.k]; if (prev) for (const [a, u] of [[prev, 0], [prev, 1], [cur, 1], [prev, 0], [cur, 1], [cur, 0]]) v.push(...a[u], u ? 1 : -1, a[3], a[2]); prev = q.end ? null : cur; } prev = null;
  for (const q of trail) { const w = q.w; if (!w || !waves.includes(w)) { prev = null; continue; } const c = section(w, q.x); if (q.m > .97) { prev = null; continue; } const F = faceFrame(w, q.x, q.m), wd = q.wd * (.22 + .78 * ss(0, .40, q.age)) * (1 + q.age * .8), o = V.mad(F.P, F.N, .035), d = V.add(V.mul(F.A, q.sx), V.mul(F.U, q.sy)), al = q.al * Math.pow(1 - q.age / 3.2, 1.2); const cur = [V.mad(o, d, wd), V.mad(o, d, -wd), al, q.k]; if (prev && !q.gap) for (const [a, u] of [[prev, 0], [prev, 1], [cur, 1], [prev, 0], [cur, 1], [cur, 0]]) v.push(...a[u], u ? 1 : -1, a[3], a[2]); prev = cur; }
  if (!v.length) return; gl.useProgram(pTrail); common(pTrail); gl.bindVertexArray(trailVAO.vao); gl.bindBuffer(gl.ARRAY_BUFFER, trailVAO.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, v.length / 6);
}
const trailVAO = makeVAO(new Float32Array(6), [3, 3], gl.DYNAMIC_DRAW);

const REEFS = SPOTS.flatMap(s => s.reef ? [s.x, s.reef[0], s.reef[1], s.reef[3]] : [0, 0, 1, 0]);
let FT = null; /* the foam map as a texture */
function foamTex() {
  gl.activeTexture(gl.TEXTURE2); if (!FT) { FT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, FT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, FM.nx, FM.nz, 0, gl.RED, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); } else gl.bindTexture(gl.TEXTURE_2D, FT);
  if (FM.a && FT.ver !== FM.ver) { FT.ver = FM.ver; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, FM.nx, FM.nz, gl.RED, gl.UNSIGNED_BYTE, FM.a); } gl.uniform1i(pSea.u("uRes"), 2); gl.uniform4f(pSea.u("uRg"), FM.x0, FM.z0, 1 / (FM.nx * FM.c), 1 / (FM.nz * FM.c)); gl.activeTexture(gl.TEXTURE0);
}
// ================= render =================
const cam = { eye: [0, 3, -120], at: [0, 1, -140], fov: 1, roll: 0, shake: 0, X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1], under: false, cut: true };
let VP = new Float32Array(16), RW = 1, RH = 1, resScale = 1;
function resize() { const d = Math.min(devicePixelRatio || 1, [1, 1.5, 2][typeof G === "undefined" || G.gfx === undefined ? 2 : G.gfx]) * resScale * (typeof G !== "undefined" && G.gfx === 0 ? .72 : 1); RW = Math.max(2, Math.floor(innerWidth * d)); RH = Math.max(2, Math.floor(innerHeight * d)); canvas.width = RW; canvas.height = RH; } addEventListener("resize", resize); resize();
let SUNV = [0, 1, 0];
/* onshore wind: hazy sky, less sun, grey-green water full of sand */
const LKM = {}; function weather() { const k = D.on, a = k * .75, m = (c, t, q) => V.lerp(c, t, q), L = look; LKM.sunC = V.mul(L.sunC, 1 - .30 * k); const g = c => { const v = (c[0] + c[1] + c[2]) / 3; return [v, v, v * 1.04]; }; LKM.zen = m(L.zen, V.mul(g(L.hor), .62), a * .8); LKM.hor = m(L.hor, V.mul(g(L.hor), .95), a * .7); LKM.deep = m(L.deep, [.030, .058, .058], a); LKM.scat = m(L.scat, [.155, .245, .185], a); }
function common(p) { gl.uniformMatrix4fv(p.u("uVP"), false, VP); gl.uniform3fv(p.u("uCam"), cam.eye); gl.uniform3fv(p.u("uSun"), SUNV); gl.uniform3fv(p.u("uSunC"), LKM.sunC); gl.uniform3fv(p.u("uZen"), LKM.zen); gl.uniform3fv(p.u("uHor"), LKM.hor); gl.uniform3fv(p.u("uDeep"), LKM.deep); gl.uniform3fv(p.u("uScat"), LKM.scat); gl.uniform1f(p.u("uT"), G.t % 3600); gl.uniform1f(p.u("uUnder"), cam.under ? 1 : 0); gl.uniform1f(p.u("uMurk"), cam.under ? cam.mk || 0 : 0); gl.uniform1i(p.u("uA"), 0); gl.uniform1i(p.u("uB"), 1); }
/* for everything drawn next: the water surface around p, and how clearly one can look through it (not through white water, not from far away) */
function seeThrough(p, far) {
  let k = 0; const e = cam.eye; if (p && !cam.under) { k = far ? .90 * ss(15, 7, Math.hypot(p[0] - e[0], p[2] - e[2])) : (P.wm ? .2 : .62) * ss(4.2, 2, Math.hypot(p[0] - actor.pos[0], p[2] - actor.pos[2])) * ss(16, 9, Math.hypot(p[0] - e[0], p[2] - e[2])); /* only what is within about 2 m of you: your own board and legs, never the others further away */ if (k > 0) { for (const w of waves) { const c = section(w, p[0]); if (c.b < .4 && c.a < .55) continue; const f = p[2] - foamFront(w, p[0]); if (f < 3.8 && f > -14) k *= .10; } const y = seaY(p[0], p[2]), gx = (seaY(p[0] + .5, p[2]) - seaY(p[0] - .5, p[2])), gz = (seaY(p[0], p[2] + .5) - seaY(p[0], p[2] - .5)); gl.uniform3f(pObj.u("uPl"), y - gx * p[0] - gz * p[2], gx, gz); } } gl.uniform1f(pObj.u("uSee"), k);
}
function render() {
  { const d = P.wm ? (P.wm.deep ? 1 : .8) : P.under ? lerp(.95, .60, ss(0, 5, P.under.t)) * ss(.3, 1.6, seaY(P.x, P.z) - P.under.y) : cam.under ? .72 + .25 * clamp(P.turb || 0, 0, 1) : 0; /* a normal duck dive: you see yourself, the rest is haze */ if (cam.under && !cam.wasU) cam.mk = Math.max(cam.mk || 0, d * .85); cam.wasU = cam.under; cam.mk = lerp(cam.mk || 0, d, d > (cam.mk || 0) ? .10 : .03); } // held down: hardly any light, everything full of bubbles and sand

  weather(); SUNV = V.norm(look.sun); const asp = RW / RH, sh = cam.shake, eye = [cam.eye[0] + (Math.random() - .5) * sh * .12, cam.eye[1] + (Math.random() - .5) * sh * .12, cam.eye[2]], at = cam.at.slice(); const L = M4.look(eye, at, cam.roll); cam.X = L.x; cam.Y = L.y; cam.Z = L.z;
  const fov = asp < 1 ? Math.min(1.5, cam.fov * 1.35) : cam.fov; VP = M4.mul(M4.persp(fov, asp, .2, 9500), L.m); cam.under = cam.eye[1] < seaY(cam.eye[0], cam.eye[2]) - .05;
  gl.viewport(0, 0, RW, RH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, TEX_A); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, TEX_B);
  gl.useProgram(pObj); common(pObj); gl.uniform4fv(pObj.u("uRf"), REEFS); const I = M4.basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]);
  gl.uniformMatrix4fv(pObj.u("uM"), false, I); gl.uniform1f(pObj.u("uTer"), 1); gl.uniform1f(pObj.u("uShade"), 1); gl.bindVertexArray(terrain.vao); gl.drawElements(gl.TRIANGLES, terrain.n, gl.UNSIGNED_INT, 0); drawObj(props, props.n, I, 0); ARENA.draw();
  drawActors(); drawCrowd(); seeThrough(null); drawBirds(); drawDolphins(); drawBoulders(); drawRocks(); drawSeabed();
  // sea
  gl.useProgram(pSea); common(pSea); const A = [], B = [], WC = [], WF = []; let foc = null, fd = 1e9; const px = actor.pos[0], pz = G.menu ? LINEUP_Z + 12 : actor.pos[2];
  const near = waves.length > NW ? waves.slice().sort((a, b) => Math.abs(crestZ(a, px) - pz) - Math.abs(crestZ(b, px) - pz)).slice(0, NW) : waves; for (let i = 0; i < NW; i++) { const w = near[i]; if (!w) { A.push(0, 0, 0, -1); WC.push(0, 0, 0, 0); WF.push(0, 0); continue; } const sc = w.sc_L || w.sc_R; if (sc) { WC.push(sc.x, sc.hw, SEC_STEEP(sc.t) * sc.fade, (.13 * SEC_STEEP(sc.t) + .87 * SEC_LIP(sc)) * sc.fade); WF.push(SEC_FOAM(sc) * sc.fade, D.si); } else { WC.push(0, 0, 0, 0); WF.push(0, -1); } A.push(w.z, w.H, w.bm, 1 + w.ph); const d = Math.abs(crestZ(w, px) - pz) - (w.ridden_L || w.ridden_R ? 50 : 0) - (w === sea.foc ? 8 : 0); if (d < fd) { fd = d; foc = w; } }
  for (const S of SPOTS) { const L = S.i === D.si ? waves : S.waves; for (let i = 0; i < NW; i++) { const n = near[i], w = n && (S.i === D.si ? n : L.find(q => q.id === n.id)); if (w) B.push(clamp(w.xb_L, -9e3, 9e3), clamp(w.xb_R, -9e3, 9e3), w.on, w.grow); else B.push(S.x, S.x, 0, 0); } }
  { const q = SPOTS[2], L = D.si === 2 ? waves : q.waves, E = []; for (let i = 0; i < NW; i++) { const n = near[i], w = n && (D.si === 2 ? n : L.find(o => o.id === n.id)); if (w && w.F) E.push(w.F[0], w.F[1], w.cx, w.kd); else E.push(9, 9, 0, 9); } gl.uniform4fv(pSea.u("uWE"), E); gl.uniform1f(pSea.u("uSbp"), q.bp); }
  gl.uniform4fv(pSea.u("uS1"), SPOTS.flatMap(s => [s.wl, s.wr, s.Lp, s.Lt])); gl.uniform4fv(pSea.u("uS2"), SPOTS.flatMap(s => [s.a, s.b, D.bump * s.bp, s.lipV])); gl.uniform4fv(pSea.u("uS3"), SPOTS.flatMap(s => [s.x, s.hg, s.sg, s.point || 0])); gl.uniform4fv(pSea.u("uRf"), REEFS); foamTex();
  gl.uniform4fv(pSea.u("uWA"), A); gl.uniform4fv(pSea.u("uWB"), B); gl.uniform4fv(pSea.u("uWC"), WC); gl.uniform2fv(pSea.u("uWF"), WF); sea.foc = foc; gl.uniform1f(pSea.u("uSw"), D.sw); gl.uniform1f(pSea.u("uFw"), D.fwk); gl.uniform1f(pSea.u("uFx"), D.fx); gl.uniform1f(pSea.u("uMs"), D.mush); gl.uniform1fv(pSea.u("uTb"), SPOTS.map(s => s.tb)); gl.uniform2fv(pSea.u("uSB"), D.sb); gl.uniform1f(pSea.u("uFm"), D.fm); gl.uniform1f(pSea.u("uFl"), D.fl); gl.uniform1f(pSea.u("uFb"), D.fb); gl.uniform1f(pSea.u("uFz"), D.fz); gl.uniform1f(pSea.u("uChop"), D.chop); gl.uniform1f(pSea.u("uCalm"), lerp(.72, 1, clamp(D.chop, 0, 1)) + .55 * D.on - .10 * D.off); gl.uniform1f(pSea.u("uOn"), D.on); gl.uniform1f(pSea.u("uShr"), D.shr); gl.uniform1f(pSea.u("uBs"), D.bs); gl.uniform1i(pSea.u("uFoc"), near.indexOf(foc));
  gl.uniform2f(pSea.u("uG"), Math.round((actor.pos[0] * .7 + cam.eye[0] * .3) / .32) * .32, foc && fd < 60 ? foc.z : cam.eye[2] - 12 - wrapZ(cam.eye[0])); gl.uniform4f(pSea.u("uSh"), actor.sh[0], actor.sh[1], actor.sh[2], actor.shA);
  /* things under the surface have written into the alpha channel how well they can be seen from above: the water is laid over them that much thinner. After the first layer of water it is opaque again */
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE_MINUS_DST_ALPHA, gl.DST_ALPHA, gl.ZERO, gl.ZERO); gl.bindVertexArray(sea.vao); gl.drawElements(gl.TRIANGLES, sea.n, gl.UNSIGNED_INT, 0); gl.disable(gl.BLEND);
  // sky last (only where nothing was drawn)
  gl.useProgram(pSky); common(pSky); gl.uniform3fv(pSky.u("uX"), cam.X); gl.uniform3fv(pSky.u("uY"), cam.Y); gl.uniform3fv(pSky.u("uZ"), cam.Z); gl.uniform2f(pSky.u("uTan"), Math.tan(fov / 2) * asp, Math.tan(fov / 2)); gl.bindVertexArray(skyQ.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); drawTrail();
  if (parts.length) {
    const e = cam.eye, z = cam.Z; for (const q of parts) q.o = (q.p[0] - e[0]) * z[0] + (q.p[1] - e[1]) * z[1] + (q.p[2] - e[2]) * z[2]; parts.sort((a, b) => a.o - b.o); let n = 0;
    for (const q of parts) { const f = q.l / q.m, a = q.a * Math.min(1, q.l * 14) * (1 - f * f); pData.set([q.p[0], q.p[1], q.p[2], q.s, a, q.k, q.r, q.w * q.l], n * 8); n++; }
    gl.useProgram(pPuff); common(pPuff); gl.uniform3fv(pPuff.u("uX"), cam.X); gl.uniform3fv(pPuff.u("uY"), cam.Y); gl.bindVertexArray(puffs.vao); gl.bindBuffer(gl.ARRAY_BUFFER, puffs.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pData.subarray(0, n * 8)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  gl.depthMask(true); gl.disable(gl.BLEND); if (DN.on) DN.draw(); else if (G.menu || MENU.optOn) MENU.draw(); gl.bindVertexArray(null); gl.colorMask(false, false, false, true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.colorMask(true, true, true, true);
}
