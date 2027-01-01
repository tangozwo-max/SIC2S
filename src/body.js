"use strict";
/* body.js - the bodies of the avatars: one skin over the joints that surfer.js works out from the pose.
   Every point hangs on one to three guides: the spine, an arm, a leg (all three are curves, a point sits at t along the curve and x, y beside it) or on head, hand, foot.
   Data: av_<id>.js, loaded after the start; until then, and for everybody else on the beach, buildBody of surfer.js draws. */
const AVD = {}, AVB = {};
function avLoad(id) {
  if (AVB[id] !== undefined) return AVB[id] || null; AVB[id] = 0;
  const s = document.createElement("script"); s.src = ((document.querySelector('script[src*="body.js"]') || {}).src || "src/body.js").replace(/body\.js.*/, "av_" + id + ".js"); s.onload = () => { const D = AVD[id], im = new Image(); im.onload = () => { try { AVB[id] = avMake(D, im); D.tex = 0; } catch (e) { console.error(e); } }; im.src = D.tex; }; document.head.appendChild(s); return null;
}
function avMake(D, im) {
  const raw = s => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < o.length; i++) o[i] = b.charCodeAt(i); return o.buffer; }, i16 = s => new Int16Array(raw(s)), u16 = s => new Uint16Array(raw(s)), fl = (a, k) => Float32Array.from(a, v => v * k);
  const o = { D, n: D.n, nr: D.nr, vi: u16(D.vi), w: fl(u16(D.w), 1 / 65535), c: fl(i16(D.c), 1 / 40000), s: fl(i16(D.s), 1 / 40000), rv: u16(D.rv), t: u16(D.t), p: new Float32Array(D.n * 3), q: new Float32Array(D.n * 3), out: new Float32Array(D.nr * 10), mo: {} };
  for (const k in D.mo) o.mo[k] = { i: u16(D.mo[k].i), d: fl(i16(D.mo[k].d), 1 / 2e5) }; const col = u16(D.col), ty = new Uint8Array(raw(D.ty));
  for (let i = 0; i < o.nr; i++) { const a = i * 10, b = i * 4, x = ty[i]; for (let j = 0; j < 4; j++) o.out[a + 6 + j] = x ? (j ? j > 2 ? 10 : col[b + j] / 65535 : col[b] / 100) : col[b + j] / 65535; }
  o.hd = new Map(); { let a = 0; for (let g = 0; g < 5; g++) a += D.g[g]; o.h0 = a; for (let i = 0; i < D.g[5]; i++) o.hd.set(o.vi[a + i], a + i); }
  o.vao = gl.createVertexArray(); gl.bindVertexArray(o.vao); o.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); gl.bufferData(gl.ARRAY_BUFFER, o.out, gl.DYNAMIC_DRAW); [[3, 0], [3, 12], [4, 24]].forEach(([n, f], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, f); });
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, u16(D.ri), gl.STATIC_DRAW); gl.bindVertexArray(null); o.ni = D.nt * 3;
  o.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); { const x = gl.getExtension("EXT_texture_filter_anisotropic"); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); } gl.activeTexture(gl.TEXTURE0); return o;
}
/* frames along the guides: AVS samples, each with point, x, y */
const AVS = 72, AV0 = -.9, AV1 = 2.5, avF = new Float32Array((AVS + 1) * 9);
const avPut = (i, p, x, y) => { const o = i * 9; avF[o] = p[0]; avF[o + 1] = p[1]; avF[o + 2] = p[2]; avF[o + 3] = x[0]; avF[o + 4] = x[1]; avF[o + 5] = x[2]; avF[o + 6] = y[0]; avF[o + 7] = y[1]; avF[o + 8] = y[2]; };
const turnV = (v, a, b) => { const c = clamp(V.dot(a, b), -1, 1), k = V.cross(a, b), s = V.len(k); if (s < 1e-5) return v; const u = V.mul(k, 1 / s); return V.add(V.add(V.mul(v, c), V.mul(V.cross(u, v), s)), V.mul(u, V.dot(u, v) * (1 - c))); }; // the shortest turn from a to b
const angTo = (X, Y, w) => Math.atan2(V.dot(w, Y), V.dot(w, X));
/* where all the joints are. P.fx = extra turns of single joints, only the movement editor sets it (see FX): hands, feet, shoulders, tilt of the head */
const FX = ["hLt", "hLu", "hLs", "hLf", "hRt", "hRu", "hRs", "hRf", "fLu", "fLr", "fRu", "fRr", "sLu", "sLf", "sRu", "sRf", "hdr"], FXI = Object.fromEntries(FX.map((k, i) => [k, i])), AVRIG = { sho: [.91359, .16318, .00032], hip: [0, .10024, 0] };
function avRig(D, P) {
  const fx = k => P.fx ? P.fx[FXI[k]] || 0 : 0, hx = V.norm(P.hipAx), sx = V.norm(P.shAx), SP = P.sp || O3, d0 = V.sub(P.che, P.pel), len = V.len(d0), sp = V.norm(V.mad(d0, SP, -4)), fsx = V.norm(V.cross(sx, sp));
  const spine = t => { const tc = clamp(t, 0, 1), tg = V.norm(V.mad(d0, SP, 4 * (1 - 2 * tc))), x = V.norm(V.lerp(hx, sx, ss(.1, .85, t))), X = V.norm(V.sub(x, V.mul(tg, V.dot(x, tg)))); return [V.mad(V.add(V.mad(P.pel, d0, tc), V.mul(SP, 4 * tc * (1 - tc))), tg, (t - tc) * len), X, V.cross(X, tg), tg]; };
  const at0 = spine(0), atS = spine(D.sho[0]), tl = (H, L) => L.reduce((A, [i, a]) => { const ax = A[i]; return a ? A.map(v => rotAx(v, ax, a)) : A; }, H), arms = [], legs = [];
  for (const [s, ha, ep, c] of [[1, P.haL, P.elL, "L"], [-1, P.haR, P.elR, "R"]]) {
    const A = V.add(V.add(V.add(atS[0], V.mul(atS[1], D.sho[1] * s)), V.mul(atS[2], D.sho[2] + fx("s" + c + "f"))), V.mul(atS[3], fx("s" + c + "u"))), [E, B, h] = ik(A, ha, .283, .280, ep), H0 = handAxes(P, s, ha, A, E, B, fsx); arms.push({ s, A, J: E, B, h, H0, H: tl(H0, [[2, s * fx("h" + c + "t")], [1, s * fx("h" + c + "s")], [0, -fx("h" + c + "u")]]), curl: fx("h" + c + "f") });
  }
  for (const [s, ft, kp, to, c] of [[1, P.ftL, P.knL, P.toL, "L"], [-1, P.ftR, P.knR, P.toR, "R"]]) {
    const A = V.mad(P.pel, hx, D.hip[1] * s), T = V.norm(to), [K, B, h] = ik(A, V.add(ft, [0, .055, 0]), THIGH, SHIN, kp), n0 = V.add(V.norm(V.sub(K, B)), V.norm(kp)), n = V.norm(V.sub(n0, V.mul(T, V.dot(n0, T)))), H0 = [V.cross(n, T), n, T]; legs.push({ s, A, J: K, B, h, H0, H: tl(H0, [[0, -fx("f" + c + "u")], [2, s * fx("f" + c + "r")]]) });
  }
  const hv = V.sub(P.head, P.che), hl = V.len(hv), HL = .158, hd = hl > HL ? V.mad(P.che, hv, HL / hl) : P.head, L = V.norm(P.look), sd0 = V.norm(V.cross(P.hup || V.lerp(sp, [0, 1, 0], .5), L)), sd = fx("hdr") ? rotAx(sd0, L, fx("hdr")) : sd0, hu = V.cross(L, sd);
  return { spine, at0, atS, arms, legs, head: [hd, sd, hu, L, sp, sx, fsx] };
}
/* P = pose, returns the frames of the ends. lk = the look (own colours of a heat vest) */
function avBody(o, P, face) {
  const D = o.D, rig = avRig(D, P), { spine, at0, atS } = rig;
  const p = o.p, vi = o.vi, W = o.w, C = o.c, A3 = [0, 0, 0]; p.fill(0); let k = 0;
  const run = g => { const e = k + D.g[g], K = AVS / (AV1 - AV0); for (; k < e; k++) { let f = (C[k * 3] * 3 - AV0) * K; f = f < 0 ? 0 : f > AVS - .001 ? AVS - .001 : f; const i = f | 0, u = f - i, a = i * 9, b = a + 9, x = C[k * 3 + 1], y = C[k * 3 + 2], w = W[k], q = vi[k] * 3, m = 1 - u; for (let j = 0; j < 3; j++) p[q + j] += w * ((avF[a + j] + avF[a + 3 + j] * x + avF[a + 6 + j] * y) * m + (avF[b + j] + avF[b + 3 + j] * x + avF[b + 6 + j] * y) * u); } };
  const rigid = (g, O, X, Y, Z, S, s0, curl) => { const e = k + D.g[g]; for (; k < e; k++) { const w = W[k], q = vi[k] * 3, c = S ? S : C, i = (S ? k - s0 : k) * 3, x = c[i]; let y = c[i + 1], z = c[i + 2]; if (curl && z > .062) { const K = curl / .085, a = Math.min(1, (z - .062) / .085) * curl, r = Math.max(0, z - .147), S1 = Math.sin(a), C1 = Math.cos(a), y0 = y; z = .062 + S1 / K + y0 * S1 + r * C1; y = -(1 - C1) / K + y0 * C1 - r * S1; } /* fingers bend */ for (let j = 0; j < 3; j++) p[q + j] += w * (O[j] + X[j] * x + Y[j] * y + Z[j] * z); } };
  for (let i = 0; i <= AVS; i++) { const s = spine(lerp(AV0, AV1, i / AVS)); avPut(i, s[0], s[1], s[2]); } run(0);
  const basis = (F, v) => V.add(V.add(V.mul(F[1], v[0]), V.mul(F[2], v[1])), V.mul(F[3], v[2])), out = {};
  const guide = (id, { A, J, B, h, H0, H }, F) => { // H = axes of the hand or foot at the end, H0 = before its own turn
    const r = D.rel[id], a = limbAt(A, J, B, h, 0), Z0 = V.cross(a.x, a.y), f0 = angTo(a.x, a.y, turnV(basis(F, r.x0), V.norm(basis(F, r.z0)), Z0)), b = limbAt(A, J, B, h, 2), ax = E => angTo(b.x, b.y, V.add(V.add(V.mul(E[0], r.x1[0]), V.mul(E[1], r.x1[1])), V.mul(E[2], r.x1[2]))), f2 = ax(H0), f1 = H === H0 ? f2 : f2 + wrapPi(ax(H) - f2);
    for (let i = 0; i <= AVS; i++) { const t = lerp(AV0, AV1, i / AVS), l = limbAt(A, J, B, h, t), z = V.cross(l.x, l.y), f = f0 * (1 - ss(-.05, .88, t)) + f1 * ss(1.12, 1.98, t), c = Math.cos(f), s = Math.sin(f), y = V.norm(V.cross(z, l.x)), x = V.cross(y, z); avPut(i, l.p, V.add(V.mul(x, c), V.mul(y, s)), V.sub(V.mul(y, c), V.mul(x, s))); }
    run(id);
  };
  rig.arms.forEach((a, i) => guide(1 + i, a, atS)); rig.legs.forEach((a, i) => guide(3 + i, a, at0)); const q4 = a => [a.A, a.J, a.B, a.h], [hd, sd, hu, L] = rig.head, O = V.mad(hd, hu, .008);
  out.armL = q4(rig.arms[0]); out.arm = q4(rig.arms[1]); out.legL = q4(rig.legs[0]); out.leg = q4(rig.legs[1]); out.head = rig.head;
  const hs = o.D.fem ? .95 : 1; rigid(5, O, V.mul(sd, hs), V.mul(hu, hs), V.mul(L, hs)); for (const f in face) { const m = o.mo[f], v = face[f]; if (!m || v < .01) continue; for (let i = 0; i < m.i.length; i++) { const q = m.i[i], w = v * (o.hd.has(q) ? W[o.hd.get(q)] : 0), x = m.d[i * 3] * w, y = m.d[i * 3 + 1] * w, z = m.d[i * 3 + 2] * w; for (let j = 0; j < 3; j++) p[q * 3 + j] += sd[j] * x + hu[j] * y + L[j] * z; } }
  const s0 = k; rig.arms.forEach(({ B, H, curl }, n) => rigid(6 + n, B, H[0], H[1], H[2], P.back && P.back[n] ? o.s : null, s0, curl)); rig.legs.forEach(({ B, H }, n) => rigid(8 + n, B, H[0], H[1], H[2]));
  // normals
  const q = o.q, t = o.t; q.fill(0); for (let i = 0; i < t.length; i += 3) { const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; q[a] += x; q[a + 1] += y; q[a + 2] += z; q[b] += x; q[b + 1] += y; q[b + 2] += z; q[c] += x; q[c + 1] += y; q[c + 2] += z; }
  for (let i = 0; i < q.length; i += 3) { const l = 1 / (Math.hypot(q[i], q[i + 1], q[i + 2]) || 1); q[i] *= l; q[i + 1] *= l; q[i + 2] *= l; }
  const R = o.rv, u = o.out; for (let i = 0, a = 0; i < o.nr; i++, a += 10) { const b = R[i] * 3; u[a] = p[b]; u[a + 1] = p[b + 1]; u[a + 2] = p[b + 2]; u[a + 3] = q[b]; u[a + 4] = q[b + 1]; u[a + 5] = q[b + 2]; }
  gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, u); return out;
}
function avDraw(o, lk, M, shade) {
  const base = LOOKS_S.find(l => l.av === lk.av && LOOKS_S.indexOf(l) >= 10) || lk, own = lk.top === base.top ? null : lk.top; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(pObj.u("uAv"), 7); gl.uniform4f(pObj.u("uLy"), own ? own[0] : 0, own ? own[1] : 0, own ? own[2] : 0, own ? 1 : 0);
  gl.uniformMatrix4fv(pObj.u("uM"), false, M); gl.uniform1f(pObj.u("uTer"), 0); gl.uniform1f(pObj.u("uShade"), shade); gl.bindVertexArray(o.vao); gl.drawElements(gl.TRIANGLES, o.ni, gl.UNSIGNED_SHORT, 0);
}
/* what the face does: blink now and then, eyes and mouth wide open in panic, a big smile after a good ride */
const avFace = me => { const t = G.t + (me ? 0 : 1.7), c = t % 4.1, b = c < .16 ? Math.sin(c / .16 * Math.PI) : 0, j = me && (CLAIM || G.t - (P.yT || -9) < 1.1); return { panic: PANIC ? 1 : 0, grin: PANIC ? 0 : j ? 1 : 0, blink: PANIC ? 0 : b }; };
