"use strict";
/* core.js - maths, WebGL2 helpers, generated textures.
   World axes: +x right along the beach, +y up, +z towards the beach (the open sea is -z). Units: metres, seconds. */
const $ = id => document.getElementById(id);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
const wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);

// ---- vectors (plain arrays)
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
};
// ---- column-major 4x4
const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), d = 1 / (n - f); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * d, -1, 0, 0, 2 * f * n * d, 0]); },
  look(e, a, roll = 0) {
    const z = V.norm(V.sub(e, a)); let x = V.norm(V.cross([0, 1, 0], z)), y = V.cross(z, x);
    if (roll) { const c = Math.cos(roll), s = Math.sin(roll), x2 = V.add(V.mul(x, c), V.mul(y, s)); y = V.add(V.mul(y, c), V.mul(x, -s)); x = x2; }
    return { m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]), x, y, z };
  },
  basis: (X, Y, Z, P) => new Float32Array([X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, Z[0], Z[1], Z[2], 0, P[0], P[1], P[2], 1]),
  pt: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
};
/* rotate a vector about a unit axis */
function rotAx(v, k, a) { const c = Math.cos(a), s = Math.sin(a), d = V.dot(k, v) * (1 - c), x = V.cross(k, v); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; }

// ---- WebGL2
const canvas = $("c");
const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
if (!gl) { $("nogl").style.display = "flex"; throw new Error("WebGL2 is not available"); }
function program(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, "#version 300 es\nprecision highp float;precision highp int;\n" + s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const cache = {}; p.u = n => n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n)); return p;
}
/* vertex array from interleaved float data; layout = component count per attribute */
function makeVAO(data, layout, usage) {
  const vao = gl.createVertexArray(), buf = gl.createBuffer(), stride = layout.reduce((a, b) => a + b, 0) * 4;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
  let o = 0; layout.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, o); o += n * 4; });
  gl.bindVertexArray(null); return { vao, buf, stride };
}

// ---- generated, tileable textures
function periodicNoise(N, cells, seed) {
  const g = new Float32Array(cells * cells); let s = seed; for (let i = 0; i < g.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; g[i] = s / 4294967296; }
  const o = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = x / N * cells, fy = y / N * cells, ix = fx | 0, iy = fy | 0, ux = fx - ix, uy = fy - iy, a = ux * ux * (3 - 2 * ux), b = uy * uy * (3 - 2 * uy), jx = (ix + 1) % cells, jy = (iy + 1) % cells;
    o[y * N + x] = lerp(lerp(g[iy * cells + ix], g[iy * cells + jx], a), lerp(g[jy * cells + ix], g[jy * cells + jx], a), b);
  } return o;
}
function worley(N, cells, seed) {
  const px = [], py = []; let s = seed; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < cells * cells; i++) { px.push(r()); py.push(r()); }
  const o = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = x / N * cells, fy = y / N * cells, ix = fx | 0, iy = fy | 0; let d1 = 9, d2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = ((iy + j + cells) % cells) * cells + (ix + i + cells) % cells, dx = ix + i + px[k] - fx, dy = iy + j + py[k] - fy, d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    } o[y * N + x] = d2 - d1;
  } return o;
}
function texture(N, bytes) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t;
}
/* TEX_A: rg = ripple slope, b = soft noise, a = fine noise.  TEX_B: r = foam lace, g = puff noise, b = cloud noise */
const [TEX_A, TEX_B] = (() => {
  const N = 256, n = [4, 9, 19, 41, 83].map((c, i) => periodicNoise(N, c, 77 + i * 31)), h = new Float32Array(N * N), A = new Uint8Array(N * N * 4), B = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, r = a => 1 - Math.abs(2 * a - 1);
    h[i] = 0.9 * r(n[0][i]) + 0.55 * r(n[1][i]) + 0.32 * r(n[2][i]) + 0.13 * n[3][i];
  }
  const w1 = worley(N, 7, 5), w2 = worley(N, 15, 9), w3 = worley(N, 33, 23);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    A[i * 4] = clamp(128 + dx * 520, 0, 255); A[i * 4 + 1] = clamp(128 + dy * 520, 0, 255); A[i * 4 + 2] = 255 * (0.6 * n[0][i] + 0.4 * n[1][i]); A[i * 4 + 3] = 255 * (0.5 * n[2][i] + 0.5 * n[3][i]);
    const warp = 0.12 * (n[2][i] - 0.5), lace = 1 - clamp(1.35 * Math.min(w1[i] * 1.1 + 0.10, w2[i] * 1.5 + 0.16, w3[i] * 2.4 + 0.3) + warp, 0, 1);
    B[i * 4] = 255 * clamp(lace, 0, 1); B[i * 4 + 1] = 255 * clamp(0.42 * n[1][i] + 0.33 * n[2][i] + 0.25 * n[3][i], 0, 1);
    B[i * 4 + 2] = 255 * clamp(0.48 * n[0][i] + 0.27 * n[1][i] + 0.15 * n[2][i] + 0.1 * n[3][i], 0, 1); B[i * 4 + 3] = 255;
  }
  return [texture(N, A), texture(N, B)];
})();
