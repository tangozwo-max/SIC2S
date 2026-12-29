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
function landH(x, z) {
  const ax = Math.abs(x), hl = ss(330, 520, ax + 40 * (vnoise(z * .02, 3) - .5)), front = -210 * hl - 60 * ss(520, 800, ax) + 18 * (vnoise(x * .03, 7) - .5) * hl, d = z - front; // d = metres inland
  let y = d < 0 ? (d > -55 ? d * .032 : Math.max(-5.6, -1.76 + (d + 55) * .052)) : d * .055; // gentle inside, deeper from 55 m out
  if (d > 0) { y += 2.2 * ss(26, 50, d) * (.4 + vnoise(x * .05, z * .06)); y += ss(50, 260, d) * (12 + 46 * fbm2(x * .006 + 3, z * .006)); const cl = hl * ss(0, 14, d) * (16 + 52 * fbm2(x * .013, z * .013 + 4)); y += cl; }
  for (const [sx, sz, r, h] of [[-300, -250, 15, 46], [-335, -300, 11, 27], [318, -290, 17, 38], [352, -235, 10, 20]]) { const q = Math.hypot(x - sx, z - sz) / (r * (.8 + .5 * vnoise(x * .16, z * .16))); if (q < 1.4) y = Math.max(y, h * (1 - ss(.35, 1.25, q)) * (.8 + .4 * vnoise(x * .25, z * .25)) - 3); }
  return y;
}
const terrain = (() => {
  const xs = [], zs = []; for (let x = -900; x < -420; x += 12) xs.push(x); for (let x = -420; x < -250; x += 3.2) xs.push(x); for (let x = -250; x < 250; x += 7) xs.push(x); for (let x = 250; x < 420; x += 3.2) xs.push(x); for (let x = 420; x <= 900; x += 12) xs.push(x);
  for (let z = -330; z < -200; z += 3.4) zs.push(z); for (let z = -200; z < -16; z += 7) zs.push(z); for (let z = -16; z < 60; z += 2.5) zs.push(z); for (let z = 60; z <= 520; z += 13) zs.push(z);
  const nx = xs.length, nz = zs.length, v = new Float32Array(nx * nz * 10), idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = xs[i], z = zs[j], e = 1.5, y = landH(x, z), n = V.norm([landH(x - e, z) - landH(x + e, z), 2 * e, landH(x, z - e) - landH(x, z + e)]); v.set([x, y, z, ...n, 1, 1, 1, 0], (j * nx + i) * 10); }
  let k = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], k); k += 6; }
  const o = makeVAO(v, [3, 3, 4]); gl.bindVertexArray(o.vao); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); o.n = k; return o;
})();
const props = (() => { // palms and a lifeguard hut
  const v = [], tri = (a, b, c, col) => { const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))); for (const p of [a, b, c]) v.push(...p, ...n, ...col, 0); };
  for (let i = 0; i < 74; i++) {
    const x = (hash2(i, 1) - .5) * 620, z = 34 + hash2(i, 2) * 38, y = landH(x, z) - .3, h = 6 + hash2(i, 3) * 5, lx = (hash2(i, 4) - .5) * 3, lz = -1.2 - hash2(i, 5); let p = null;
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
  const back = []; r = -3; st = .24; while (r > -9000) { r -= st; st *= 1.062; back.push(r); } const R = back.reverse().concat(rs), nx = xs.length, nr = R.length, v = new Float32Array(nx * nr * 2), idx = new Uint32Array((nx - 1) * (nr - 1) * 6);
  for (let j = 0; j < nr; j++) for (let i = 0; i < nx; i++) { v[(j * nx + i) * 2] = xs[i]; v[(j * nx + i) * 2 + 1] = R[j]; } let k = 0; for (let j = 0; j < nr - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], k); k += 6; }
  const o = makeVAO(v, [2]); gl.bindVertexArray(o.vao); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); o.n = k; o.verts = nx * nr; return o;
})();
const skyQ = makeVAO(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), [2]);

// ---- particles: kind 0 foam puff, 1 droplet, 2 bubble
const PMAX = 4200, parts = [], pData = new Float32Array(PMAX * 8);
const puffs = (() => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, skyQ.buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, pData, gl.DYNAMIC_DRAW); for (const [i, o] of [[1, 0], [2, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return { vao, buf }; })();
function emit(kind, p, v, size, life, alpha, grow = 0, g = 9.8, drag = .6) { if (parts.length >= PMAX) return; parts.push({ k: kind, p: [p[0], p[1], p[2]], v: [v[0], v[1], v[2]], s: size, l: 0, m: life, a: alpha, gr: grow, g, d: drag, r: Math.random(), w: rnd(-1.5, 1.5) }); }
function updateParts(dt) { let j = 0; for (const q of parts) { q.l += dt; if (q.uw && !cam.under || q.l >= q.m || q.p[1] < -7) continue; const f = Math.exp(-q.d * dt); q.v[0] *= f; q.v[2] *= f; q.v[1] = q.v[1] * f - q.g * dt; for (let i = 0; i < 3; i++) q.p[i] += q.v[i] * dt; q.s += q.gr * dt; parts[j++] = q; } parts.length = j; }

// ---- foam track of the board, stored on the wave face so the wave carries it up and over
let trail = [];
function drawTrail() {
  if (trail.length < 2) return; const v = []; let prev = null;
  for (const q of trail) { const w = q.w; if (!w || !waves.includes(w)) { prev = null; continue; } const c = section(w, q.x); if (q.m > .97) { prev = null; continue; } const F = faceFrame(w, q.x, q.m), wd = q.wd * (1 + q.age * .8), o = V.mad(F.P, F.N, .035), d = V.add(V.mul(F.A, q.sx), V.mul(F.U, q.sy)), al = q.al * Math.pow(1 - q.age / 3.2, 1.2); const cur = [V.mad(o, d, wd), V.mad(o, d, -wd), al, q.k]; if (prev && !q.gap) for (const [a, u] of [[prev, 0], [prev, 1], [cur, 1], [prev, 0], [cur, 1], [cur, 0]]) v.push(...a[u], u ? 1 : -1, a[3], a[2]); prev = cur; }
  if (!v.length) return; gl.useProgram(pTrail); common(pTrail); gl.bindVertexArray(trailVAO.vao); gl.bindBuffer(gl.ARRAY_BUFFER, trailVAO.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, v.length / 6);
}
const trailVAO = makeVAO(new Float32Array(6), [3, 3], gl.DYNAMIC_DRAW);

// ================= render =================
const cam = { eye: [0, 3, -120], at: [0, 1, -140], fov: 1, roll: 0, shake: 0, X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1], under: false, cut: true };
let VP = new Float32Array(16), RW = 1, RH = 1, resScale = 1;
function resize() { const d = Math.min(devicePixelRatio || 1, 2) * resScale; RW = Math.max(2, Math.floor(innerWidth * d)); RH = Math.max(2, Math.floor(innerHeight * d)); canvas.width = RW; canvas.height = RH; } addEventListener("resize", resize); resize();
let SUNV = [0, 1, 0];
function common(p) { gl.uniformMatrix4fv(p.u("uVP"), false, VP); gl.uniform3fv(p.u("uCam"), cam.eye); gl.uniform3fv(p.u("uSun"), SUNV); gl.uniform3fv(p.u("uSunC"), look.sunC); gl.uniform3fv(p.u("uZen"), look.zen); gl.uniform3fv(p.u("uHor"), look.hor); gl.uniform3fv(p.u("uDeep"), look.deep); gl.uniform3fv(p.u("uScat"), look.scat); gl.uniform1f(p.u("uT"), G.t % 3600); gl.uniform1f(p.u("uUnder"), cam.under ? 1 : 0); gl.uniform1f(p.u("uMurk"), cam.under ? cam.mk || 0 : 0); gl.uniform1i(p.u("uA"), 0); gl.uniform1i(p.u("uB"), 1); }
/* for everything drawn next: the water surface around p, and how clearly one can look through it (not through white water, not from far away) */
function seeThrough(p) {
  let k = 0; const e = cam.eye; if (p && !cam.under) { k = (P.wm ? .2 : .62) * ss(4.2, 2, Math.hypot(p[0] - actor.pos[0], p[2] - actor.pos[2])) * ss(16, 9, Math.hypot(p[0] - e[0], p[2] - e[2])); /* only what is within about 2 m of you: your own board and legs, never the others further away */ if (k > 0) { for (const w of waves) { const c = section(w, p[0]); if (c.b < .4 && c.a < .55) continue; const f = p[2] - foamFront(w, p[0]); if (f < 3.8 && f > -14) k *= .10; } const y = seaY(p[0], p[2]), gx = (seaY(p[0] + .5, p[2]) - seaY(p[0] - .5, p[2])), gz = (seaY(p[0], p[2] + .5) - seaY(p[0], p[2] - .5)); gl.uniform3f(pObj.u("uPl"), y - gx * p[0] - gz * p[2], gx, gz); } } gl.uniform1f(pObj.u("uSee"), k);
}
function render() {
  { const d = P.wm ? (P.wm.deep ? 1 : .8) : P.under ? lerp(.95, .60, ss(0, 5, P.under.t)) * ss(.3, 1.6, seaY(P.x, P.z) - P.under.y) : 0; cam.mk = lerp(cam.mk || 0, d, d > (cam.mk || 0) ? .10 : .03); } // held down: hardly any light, everything full of bubbles and sand

  SUNV = V.norm(look.sun); const asp = RW / RH, sh = cam.shake, eye = [cam.eye[0] + (Math.random() - .5) * sh * .12, cam.eye[1] + (Math.random() - .5) * sh * .12, cam.eye[2]], at = cam.at.slice(); if (G.title) { const q = M4.look(eye, at), d = asp > 1 ? V.mul(q.x, -1.5) : V.mul(q.y, -1.7); for (let i = 0; i < 3; i++) { eye[i] += d[i]; at[i] += d[i]; } eye[1] = Math.max(eye[1], seaY(eye[0], eye[2]) + .3); } const L = M4.look(eye, at, cam.roll); cam.X = L.x; cam.Y = L.y; cam.Z = L.z;
  const fov = asp < 1 ? Math.min(1.5, cam.fov * 1.35) : cam.fov; VP = M4.mul(M4.persp(fov, asp, .2, 9500), L.m); cam.under = cam.eye[1] < seaY(cam.eye[0], cam.eye[2]) - .05;
  gl.viewport(0, 0, RW, RH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, TEX_A); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, TEX_B);
  gl.useProgram(pObj); common(pObj); const I = M4.basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]);
  gl.uniformMatrix4fv(pObj.u("uM"), false, I); gl.uniform1f(pObj.u("uTer"), 1); gl.uniform1f(pObj.u("uShade"), 1); gl.bindVertexArray(terrain.vao); gl.drawElements(gl.TRIANGLES, terrain.n, gl.UNSIGNED_INT, 0); drawObj(props, props.n, I, 0);
  drawActors(); drawCrowd(); seeThrough(null); drawBirds();
  // sea
  gl.useProgram(pSea); common(pSea); const A = [], B = [], WC = [], WF = []; let foc = null, fd = 1e9; const px = actor.pos[0], pz = actor.pos[2];
  const near = waves.length > NW ? waves.slice().sort((a, b) => Math.abs(crestZ(a, px) - pz) - Math.abs(crestZ(b, px) - pz)).slice(0, NW) : waves; for (let i = 0; i < NW; i++) { const w = near[i]; if (!w) { A.push(0, 0, 0, -1); B.push(0, 0, 0, 0); WC.push(0, 0, 0, 0); WF.push(0); continue; } const sc = w.sc; if (sc) { WC.push(sc.x, sc.hw, SEC_STEEP(sc.t) * sc.fade, (.13 * SEC_STEEP(sc.t) + .87 * SEC_LIP(sc)) * sc.fade); WF.push(SEC_FOAM(sc) * sc.fade); } else { WC.push(0, 0, 0, 0); WF.push(0); } A.push(w.z, w.H, w.xb, w.bm); B.push(w.grow, w.on, D.lip, w.wd); const d = Math.abs(crestZ(w, px) - pz) - (w.ridden ? 50 : 0) - (w === sea.foc ? 8 : 0); if (d < fd) { fd = d; foc = w; } }
  gl.uniform4fv(pSea.u("uWA"), A); gl.uniform4fv(pSea.u("uWB"), B); gl.uniform4fv(pSea.u("uWC"), WC); gl.uniform1fv(pSea.u("uWF"), WF); sea.foc = foc; gl.uniform1f(pSea.u("uSw"), D.sw); gl.uniform1f(pSea.u("uBp"), D.bump); gl.uniform1f(pSea.u("uFm"), D.fm); gl.uniform1f(pSea.u("uFl"), D.fl); gl.uniform1f(pSea.u("uFb"), D.fb); gl.uniform1f(pSea.u("uFz"), D.fz); gl.uniform1f(pSea.u("uChop"), D.chop); gl.uniform1f(pSea.u("uCalm"), lerp(.72, 1, clamp(D.chop, 0, 1))); gl.uniform1f(pSea.u("uK"), D.K); gl.uniform1i(pSea.u("uFoc"), near.indexOf(foc)); gl.uniform1f(pSea.u("uDir"), D.dir); gl.uniform1f(pSea.u("uLp"), D.Lp); gl.uniform1f(pSea.u("uLt"), D.Lt);
  gl.uniform2f(pSea.u("uG"), Math.round((actor.pos[0] * .7 + cam.eye[0] * .3) / .32) * .32, foc && fd < 60 ? foc.z : cam.eye[2] - 12 - D.K * cam.eye[0]); gl.uniform4f(pSea.u("uSh"), actor.sh[0], actor.sh[1], actor.sh[2], actor.shA);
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
  gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.colorMask(false, false, false, true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.colorMask(true, true, true, true);
}
