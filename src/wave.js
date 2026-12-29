"use strict";
/* wave.js - swell settings, the list of live waves, and the JS copy of the wave shape used for physics. */
const SW = { ft: 6, per: 11, ang: 30 };  // same three settings as before: height, period, direction (sign = peel side)
const D = {};                             // derived values
const LINEUP_Z = -168, INSIDE_Z = -126, LS = 3.0;
function derive() {
  D.H = SW.ft <= 6 ? 0.55 * (SW.ft - 1) + 0.25 : 3 + (SW.ft - 6) * 0.26;                         // face height in metres (6 ft setting = 3 m face)
  D.dir = SW.ang < 0 ? -1 : 1;
  const a = clamp(Math.abs(SW.ang), 10, 45);
  D.c = 3.2 + SW.per * 0.16;                                                                         // speed towards the beach
  D.Vp = lerp(10.6, 6.6, (a - 10) / 35) * (0.80 + 0.035 * SW.ft);                                    // speed of the curl along the wave: small angle = fast wave
  D.K = -D.dir * lerp(0.05, 0.16, (a - 10) / 35);                                                    // crest line angle
  D.lip = clamp(ss(2.5, 6, SW.ft) * 0.62 + ss(7, 13, SW.per) * 0.38, 0.28, 1);                       // 1 = thrown lip and open tube, small = crumbling
  const per = clamp((SW.per - 6) / 12, 0, 1);
  D.pow = lerp(0.5, 1.6, per);                    // push of the foam: long period = much more water behind it
  D.fm = lerp(0.44, 0.95, per);                    // height of the white water relative to the wave
  D.fl = lerp(60, 150, per);                       // how far it stays strong
  D.fb = lerp(0.7, 5.0, per);                      // how far the raised foam reaches back
  D.fz = lerp(5, 30, per);                         // length of the turbulent white water behind the front, metres
  D.lull = (12 + (SW.per - 6) * 3.8) * (G.real ? 1 : DIFF.easy.lull);                // calm between two sets, seconds
  D.sw = Math.max(4, D.c * SW.per * 0.17);         // width of the unbroken swell
  D.chop = lerp(1.5, 0.45, per);                   // short period = wind chop, long period = glassy
  D.bump = 1 - .75 * ss(3.6, 6, D.H);              // how much the peak stands out: a huge wave is big everywhere
  D.Lp = D.Vp * Math.sqrt(2 * D.H / 9.8) * 1.05; D.Lt = 1.2 + D.H * 1.7 * ss(0.55, 1, D.lip);
}
let waves = [];
/* A wave breaks where the water gets too shallow for its height: set waves far out, small ones close to the beach. */
const breakZ = m => m > .8 ? LINEUP_Z - (m - 1) * 60 : lerp(-80, -138, clamp((m - .32) / .34, 0, 1));
/* H = current height. base = full height, amp = fade-in far out at sea, dec = loss of height on the inside */
function addWave(z, m = 1, x = 0) { const w = { z, z0: z, m, base: D.H * m, H: D.H * m, xb: x, grow: 0, on: 0, age: 0, sd: rnd(6.28), dec: 1, amp: 0, wd: 7, bm: 0, v1: rnd(.94, 1.07), a1: rnd(.10, .24), f1: rnd(.45, .85), broken: false, bz: breakZ(m) }; waves.push(w); return w; }
const crestZ = (w, x) => w.z + D.K * x;
function section(w, x) {
  /* the peak: full height from p = -wd to 2, falling off to both sides. Before it breaks wd is small, then it breaks away from the peak in both directions */
  const p = D.dir * (x - w.xb), k = Math.exp(-Math.pow(Math.max(p - 2, 0) / 17, 1.6)) * Math.exp(-Math.pow(Math.max(-p - w.wd, 0) / 20, 1.6)) * w.grow, in1 = ss(-3, 4, p + w.wd), bump = .34 * w.bm * D.bump * Math.exp(-(p + 1) * (p + 1) / 130) * (1 - k) + .10 * D.bump * w.grow * Math.exp(-(p - 3.5) * (p - 3.5) / 22);
  let kk = k, a = Math.min(1, w.on * 1.7) * D.lip * clamp(1 - p / D.Lp, 0, 1) * in1, b = ss(.45, 1, w.on) * ss(0, 1, (-p - D.Lt) / (w.H * 1.3 + 2)) * in1; const s = w.sc;
  if (s) { const g = (1 - ss(s.hw * .55, s.hw, Math.abs(x - s.x))) * s.fade, g2 = (1 - ss(s.hw * .8, s.hw * 1.7, Math.abs(x - s.x))) * s.fade; kk = Math.max(k, g2 * SEC_STEEP(s.t)); a = Math.max(a, g * (.13 * SEC_STEEP(s.t) + .87 * SEC_LIP(s)) * D.lip); b = Math.max(b, g * SEC_FOAM(s)); } // a section ahead closes out
  return { H: w.H * (0.38 + 0.62 * kk + bump) * (1 - ss(285, 365, Math.abs(x))), st: 0.06 + 0.94 * kk, a: Math.max(a, 0.02 * kk), b, p };
}
/* how hard white water hits: height, weaker near the beach and with a short period */
const foamKick = (h, z) => h * lerp(.35, 1, ss(-35, -120, z)) * lerp(.55, 1.05, ss(8.5, 15, SW.per));
/* turbulence behind the foam front drags everything towards the beach, metres per second. k = 1 at the surface, less when deep */
function foamPull(x, z, k) { let v = 0; for (const w of waves) { if (!w.broken) continue; const s = crestZ(w, x) - z; if (s < -1 || s > D.fz) continue; const c = section(w, x); if (c.b < .5) continue; v = Math.max(v, D.c * .42 * (1 - Math.max(s, 0) / D.fz) * clamp(foamKick(boreH(c.H, c.p), z) / .95, .06, 1.25)); } return v * k * DF().drag; }
const boreH = (H, p) => H * D.fm * (p < 0 ? Math.exp(p / D.fl) : 1); // height of the white water, p = distance ahead of the curl
const faceW = c => lerp(D.sw, c.H * 1.55, c.st);
/* height of the open face at distance q in front of the crest (ignores the thrown lip above it) */
function faceY(c, q) {
  let y; const th0 = 0.12 * c.H * ss(0, 0.15, c.a);
  if (q < 0) { const bw = lerp(D.sw * 1.1, c.H * 2 + 1.5, c.st); y = c.H * Math.exp(-q * q / (bw * bw)); }
  else { const fw = faceW(c), t = q / fw, dip = -0.07 * c.H * c.st * Math.sin(Math.PI * clamp((t - 0.45) / 0.8, 0, 1)); y = (t < 1 ? lerp(0.5 + 0.5 * Math.cos(Math.PI * t), Math.pow(1 - t, 2.35 + 0.5 * c.a), c.st) * (c.H - th0) : 0) + dip; }
  if (c.b > 0) { const hb = boreH(c.H, c.p), wb = hb * 1.05 + 0.4, g = q < 0 ? hb * Math.exp(-q * q / ((14 + hb * 6) * D.fb)) : hb * Math.sqrt(Math.max(1 - (q / wb) ** 2, 0)); y = lerp(y, g, c.b); }
  return y;
}
function chopY(x, z) { return D.chop * (0.045 * Math.sin(x * .8 + G.t * 1.6 + z * .3) + 0.04 * Math.sin(z * .55 - G.t * 1.2 + x * .21) + 0.10 * Math.sin(z * .13 + G.t * .55 + x * .05)); }
/* sea height at a world position */
function seaY(x, z) {
  let y = chopY(x, z);
  for (const w of waves) { const q = z - crestZ(w, x); if (q > -45 && q < 45) y += faceY(section(w, x), q); }
  return y * ss(4, -14, z);
}
function seaN(x, z) { const e = 0.35, hx = seaY(x + e, z) - seaY(x - e, z), hz = seaY(x, z + e) - seaY(x, z - e); return V.norm([-hx / (2 * e), 1, -hz / (2 * e)]); }
/* point on the wave face for the rider: m = 0 at the bottom, 1 at the crest, negative = on the flat in front */
function facePoint(w, x, m) { const c = section(w, x), q = (1 - m) * faceW(c); return [x, faceY(c, q) + chopY(x, crestZ(w, x) + q), crestZ(w, x) + q]; }
/* local frame of the face: along the wave, up the face, outward normal */
function faceFrame(w, x, m) {
  const P0 = facePoint(w, x, m), m1 = Math.min(m + 0.06, 1), U = V.norm(V.sub(facePoint(w, x, m1), facePoint(w, x, m1 - 0.12))), A0 = V.norm(V.sub(facePoint(w, x + 0.5, m), facePoint(w, x - 0.5, m)));
  let N = V.norm(V.cross(A0, U)); if (N[1] < 0 || (Math.abs(N[1]) < 0.05 && N[2] < 0)) N = V.mul(N, -1);
  const A = V.norm(V.sub(A0, V.mul(N, V.dot(A0, N))));
  return { P: P0, A, U: V.norm(V.sub(U, V.add(V.mul(N, V.dot(U, N)), V.mul(A, V.dot(U, A))))), N };
}
/* Sets: four waves, one swell period apart, then a lull that is longer the longer the period. In the lull the smaller in-between waves keep coming at the same period and break on the inside. */
const SET = { q: [] }, SPAWN_D = 225, SET_SIZE = 4, CLIFF_X = 205;
const setSize = i => [1.06, 1.0, 1.05, .95][i % 4] * rnd(.93, 1.07);
const tween = () => G.real ? rnd(.42, .66) : rnd(.30, .42); // height of the in-between waves
function queueSet(first) { let t = first; for (let i = 0; i < SET_SIZE; i++) { SET.q.push({ t, m: setSize(i) }); t += SW.per * rnd(.90, 1.10); } const end = t + D.lull; for (let u = t; u < end - SW.per * .6; u += SW.per * rnd(.93, 1.08)) SET.q.push({ t: u, m: tween() }); SET.end = end; }
/* fill the ocean as if the swell had been running for a while; the next set wave reaches the line-up after eta seconds */
function seedSea(eta) {
  waves = []; SET.q = []; SET.end = 0; const x = actor.pos[0]; queueSet(eta - SPAWN_D / D.c); const past = SET.q.filter(q => q.t < 0); SET.q = SET.q.filter(q => q.t >= 0);
  for (const q of past) put(q.m, -q.t); for (let u = eta - SPAWN_D / D.c - SW.per; u > -SPAWN_D / D.c - 30; u -= SW.per * rnd(.93, 1.08)) if (u < 0) put(tween(), -u);
  function put(m, age) { const w = addWave(LINEUP_Z - SPAWN_D + age * D.c - D.K * x, m); w.z0 = LINEUP_Z - SPAWN_D - D.K * x; w.amp = ss(0, 105, w.z - w.z0); const zc = crestZ(w, x); if (zc > w.bz + 4) { w.grow = w.on = 1; w.broken = true; w.brT = 9; w.wd = 999; w.xb = x + D.dir * (14 + (zc - w.bz) / D.c * D.Vp); } w.H = w.base * w.amp; }
  waves.sort((a, b) => b.z - a.z);
}
function updateSets(dt) { for (const q of SET.q) q.t -= dt; SET.end -= dt; while (SET.q.length && SET.q[0].t <= 0) addWave(LINEUP_Z - SPAWN_D - D.K * actor.pos[0], SET.q.shift().m); if (SET.end <= 0) queueSet(0); }
/* seconds until the next unbroken set wave reaches position z */
function nextWaveIn(x, z) { let t = 1e9; for (const w of waves) if (!w.broken && w.m > .8) { const s = z - crestZ(w, x); if (s > 0) t = Math.min(t, s / D.c); } const q = SET.q.find(q => q.m > .8); return Math.min(t, (q ? q.t : Math.max(0, SET.end)) + (z - LINEUP_Z + SPAWN_D) / D.c); }
function updateWaves(dt) {
  if (!G.title || G.menu) updateSets(dt); const x = actor.pos[0], sea = G.state === "PADDLE" || G.state === "RIDE" || G.state === "CARD" || G.state === "KICK" || G.state === "BAIL";
  for (const w of waves) {
    w.age += dt; w.z += D.c * dt; updateSection(w, dt); w.amp = Math.max(w.amp, ss(0, 105, w.z - w.z0)); const zc = crestZ(w, x);
    if (w.ridden) w.grow = Math.min(1, w.grow + dt * .8); else w.grow = Math.max(w.grow, ss(w.bz - 35 - SW.per * 3, w.bz - 5, zc));
    w.bm = Math.max(w.bm, ss(w.bz - 115, w.bz - 62, zc)); // the bump shows long before the wave gets steep
    const nr = sea && Math.abs(actor.pos[2] - w.bz) < 28; if (!w.broken && w.px === undefined && nr && zc > w.bz - 60) w.px = x + D.dir * (-7.5 + (G.real ? rnd(-10, 10) : rnd(-4, 4))); // same spot, but never exactly the same: paddle to the bump
    if (!w.broken && (w.tk || w.px !== undefined)) w.xb = damp(w.xb, w.px, 1.5, dt); else if (!w.broken) w.xb = x + D.dir * (sea && Math.abs(actor.pos[2] - w.bz) < 28 ? -7.5 : 14); // the peak forms next to a waiting surfer; seen from inside or from the beach it is already a white wall
    if (zc > w.bz + 1.5 || w.ridden) { w.on = Math.min(1, w.on + dt / 1.4); w.broken = true; w.brT = (w.brT || 0) + dt; w.wd = Math.min(999, w.wd + D.Vp * 2.2 * w.on * dt); if (w.sh) { const d = clamp(w.sh, -14 * dt, 14 * dt); w.sh -= d; w.xb += d; } }
    if (w.broken) { const cl = ss(CLIFF_X - 25, CLIFF_X + 5, D.dir * w.xb); w.xb += D.dir * D.Vp * dt * (R && R.w === w ? 1 - .5 * ss(.8, 1.35, Math.abs(R.th)) * ss(9, 3, R.p) - .45 * ss(6, 2, R.p) * (R.t - (R.snT || -9) < 1.6 ? 1 : 0) * (Math.abs(R.th) > 1.35 ? 0 : 1) : 1) * (0.4 + 0.6 * w.on) * w.v1 * (1 + w.a1 * Math.sin(w.age * w.f1 + w.sd) + 0.10 * Math.sin(w.age * 1.7 + w.sd * 2)) * (1 + 2.6 * cl); } // sections race and back off; in front of the cliff the wave closes out
    if (zc > -60) w.dec *= Math.exp(-dt / Math.sqrt(D.pow) * lerp(.05, .28, ss(-60, -25, zc))); w.H = w.base * w.amp * w.dec;
  }
  waves = waves.filter(w => crestZ(w, x) < 4 && (w.H > 0.14 || w.amp < 1)); while (waves.length > 26) waves.splice(waves[0].ridden ? 1 : 0, 1);
}
