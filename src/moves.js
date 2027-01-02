"use strict";
/* moves.js - leaving a wave without a cut: over the shoulder (KICK), feet-first off the board or head-first through the face (BAIL), and sections that close out ahead of you. */

/* ---------------- a section ahead closes out ----------------
   w.sc = {x, hw, t}: centre, half width, age. Small ones (s.small) close only a few metres: go round them low in front of the foam or over them with a floater, behind them the wave is green again. First the wall stands up and feathers, then the lip throws over the whole width, then it is white and the curl jumps to its far end. */
const SEC_STEEP = t => ss(0, 1.3, t), SEC_LIP = s => s.small ? .72 * ss(1.7, 2.5, s.t) : ss(2.0, 3.0, s.t), SEC_FOAM = s => s.small ? ss(2.2, 2.9, s.t) : ss(3.0, 3.9, s.t);
function updateSection(w, dt) {
  const s = w.sc; if (!s) return; s.t += dt; s.fade = 1 - ss(4.7, 5.7, s.t); if (s.t > 2.8 && !s.small) { const to = s.x + D.dir * (s.hw * .8 + D.Lt + .5 * (w.H * 1.3 + 2)); if (D.dir * (to - w.xb) > 0) w.xb += D.dir * Math.min(Math.abs(to - w.xb), 30 * dt); } if (s.t > 5.7) w.sc = null;
}
const TOLD = (() => { try { return JSON.parse(localStorage.getItem("surfgame.told")) || {}; } catch (e) { return {}; } })(), told = k => { TOLD[k] = 1; try { localStorage.setItem("surfgame.told", JSON.stringify(TOLD)); } catch (e) { } };
function planSection(dt) {
  const w = R.w; R.nx = R.nx === undefined ? (G.real ? rnd(4, 10) : rnd(9, 18)) / Math.sqrt(Math.max(.2, SPOTS[D.si].sec)) : R.nx; if (R.t < 3 || G.auto) return; const sec = SPOTS[D.si].sec, room = sec && D.dir * R.x < D.end - 62;
  if (!w.sc && MP.mine(w) && R.t > R.nx && R.p > 1.5 && R.p < 18 && room) { const big = !w.scd && R.t > 7 && Math.random() < (G.real ? .28 : .10) * sec; if (big) w.scd = 1; w.sc = big ? { x: R.x + D.dir * (rnd(30, 35) + D.H * 1.6), hw: rnd(8, 12), t: 0, fade: 1 } : { x: R.x + D.dir * (R.v * 2.9 + rnd(2, 6)), hw: rnd(2.8, 4.6), t: 0, fade: 1, small: 1 }; R.nx = R.t + (G.real ? rnd(6, 13) : rnd(12, 22)) / Math.sqrt(sec); }
  const s = w.sc, gap = s ? D.dir * (s.x - R.x) - s.hw : 99; R.dang = !!s && !s.small && s.t > .35 && s.t < 4.7 && gap < 27 && gap > -2 * s.hw; const k = s && s.small ? "small" : "big";
  if (s && s.t > .8 && gap < 27 && gap > 0 && !TOLD[k] && !R.tell) { R.tell = k; UI.say(s.small ? "A section closes" : "Closing out ahead", s.small ? "Go round it low, or over it with a floater" : "", "bad"); } if (R.tell && !s) { told(R.tell); R.tell = null; } // only explained the first time, after that you have to read the wave
  if (s && s.small && !R.prone && !R.air && R.m > .60 && R.v > 4 && Math.sin(R.th) > -.5 && s.t > 1.7 && gap < .6 && gap > -1.4 * s.hw && !R.flo && !s.done) { s.done = 1; R.flo = { t: 0, x0: R.x, s, m: R.m }; if (Math.abs(R.rot) > .75) endTurn(); R.rot = 0; sfx.splash(.5); }
}
/* ---------------- late take-off ----------------
   The lip is already falling when she jumps up. For a moment she drops through the air with the board under her feet, then tail and rail catch the face at the bottom and she turns in. Needs a good push; too late and she goes over the falls */
function lateDrop(c, load) {
  const fw = faceW(c), y0 = actor.pos[1], m1 = clamp(.30 - .02 * c.H, .16, .28), h = Math.max(.35, y0 - faceY(c, (1 - m1) * fw)); R.prone = false; R.dr = 1; R.pop = 0; R.tPop = R.t; R.held = 0; R.early = 0; R.sn = R.post = 0;
  R.drop = { t: 0, T: Math.max(.36, Math.sqrt(2 * h / 9.8) * 1.05), q0: (1 - R.m) * fw, q1: (1 - m1) * faceW(c), y0, h, m1, load, F: actor.Z.slice(), N: actor.Y.slice(), pose: actor.pose, bad: Math.random() < (G.real ? .75 : .25) * ss(.55, .90, c.a) * (1.15 - .55 * load) }; sfx.splash(.4); cam.shake = Math.max(cam.shake, .25);
}
const posePike = a => { const L = blendPose(a, poseStand([0, 1, 0], .8, 0, .2, 0, 0), 1); return Object.assign({}, L, { pel: [.02, .74, -.40], hipAx: V.norm([1, 0, .35]), sp: [0, .05, -.03], che: [0, .60, .06], shAx: [1, 0, .05], head: [0, .52, .27], look: [0, -.35, 1], haL: [.24, .07, .22], haR: [-.24, .07, .22], elL: [.7, .1, -.5], elR: [-.7, .1, -.5] }); };
function updateDrop(dt) {
  const d = R.drop, w = R.w, dir = D.dir; d.t += dt; { /* she lands the way the player points: along the wave as before, or further down to the beach */ const s = dir * (inp.l - inp.r), t = G.auto || TUT.on ? -.70 : DIAL() && dial.on && dial.m > .22 && dial.tg !== undefined ? clamp(dial.tg, -1.5, -.70) : s < -.3 || DIAL() ? -1.4 : -.70; d.th = damp(d.th === undefined ? -.70 : d.th, t, 8, dt); } const u = Math.min(1, d.t / d.T); R.v = Math.max(R.v, 4); R.x += dir * R.v * .45 * dt; const c = section(w, R.x), q = lerp(d.q0, d.q1, u), yf = faceY(c, q) + chopY(R.x, crestZ(w, R.x) + q) + .03; R.p = c.p; R.m = 1 - q / faceW(c); R.pop = u * .6; R.th = lerp(-1.45, d.th, ss(.3, 1, u)); R.tube = 0; R.lc = R.hi = R.lipT = 0;
  const y = Math.max(yf, d.y0 - d.h * u * u), Fr = faceFrame(w, R.x, clamp(R.m, 0, .97)), Zl = V.norm(V.add(V.add(V.mul(Fr.A, dir * Math.cos(R.th)), V.mul(Fr.U, Math.sin(R.th))), V.mul(Fr.N, .16))), I = V.add(V.mul(Fr.A, -dir * Math.sin(R.th)), V.mul(Fr.U, Math.cos(R.th))), Nl = V.norm(V.add(V.mul(Fr.N, .88), V.mul(I, .47))); // lands tail first, the inside rail towards the face
  const Za = V.norm([dir * .25, -.62, .78]), Z = V.norm(u < .4 ? V.lerp(d.F, Za, ss(0, .4, u)) : V.lerp(Za, Zl, ss(.4, 1, u))), N0 = V.lerp(d.N, Nl, ss(.15, 1, u)); setBoard([R.x, y, crestZ(w, R.x) + q], Z, V.norm(V.sub(N0, V.mul(Z, V.dot(N0, Z)))));
  const up = V.norm(toBoard(V.norm(V.add(V.mul(actor.Y, .5), [0, .6, 0])))), st = poseStand(up, 1.02, 0, .95, 0, G.t), pk = posePike(d.pose || poseCobra(1, G.t)), air = Math.sin(Math.PI * u), po = u < .26 ? blendPose(d.pose || poseCobra(1, G.t), pk, ss(0, .20, u)) : blendPose(pk, st, ss(.26, .52, u)); /* over the lip: feet under her, hips high, both hands still on the rails, then she lets go */ const bk = ss(.42, .72, u), jo = .03 * Math.sin(G.t * 23) * bk; actor.pose = Object.assign({}, po, { pel: V.add(po.pel, [-.02 * bk, -.10 * bk, -.11 * bk]), che: V.add(po.che, [-.03 * bk, -.17 * bk, -.05 * bk]), head: V.add(po.head, [-.02 * bk, -.17 * bk, -.01 * bk]), haL: V.lerp(V.add(po.haL, [0, .14 * air, 0]), V.add(po.ftL, [.10, .20 + jo, .20]), bk), elL: V.lerp(po.elL, [1, .2, -.3], bk), haR: V.lerp(V.add(po.haR, [0, .18 * air, 0]), V.add(po.che, [-.40, .16 - jo, -.34]), bk), elR: V.lerp(po.elR, [-.6, .5, -.8], bk) }); /* as low as she can get: weight on the back foot, tail and toes so that the fins dig in, front hand down at the board, back arm out high */ actor.shade = 1; actor.shA = .5;
  for (let i = 0, N = Math.floor(dt * 150 + Math.random()); i < N; i++) { const pf = Math.random() < .55; emit(pf ? 0 : 1, V.add(V.mad(actor.pos, actor.Z, rnd(-1, -.5)), [rnd(-.3, .3), rnd(0, .4), rnd(-.5, 0)]), [rnd(-1.2, 1.2), rnd(.8, 3), D.c * rnd(.45, .9)], pf ? rnd(.14, .40) : rnd(.012, .035), rnd(.5, 1), pf ? .6 : .9, pf ? .8 : 0, pf ? 4 : 9.8); } // the water that comes down with her
  if (u > .3 && lipContact(w)) { R.lc = (R.lc || 0) + dt; if (R.lc > (G.real ? .02 : .08)) { R.drop = null; lipHit("body"); return; } } else R.lc = 0;
  if (u < 1) return;
  if (d.bad) { R.drop = null; wipe("Over the falls", "A moment too late. Push earlier or with more power", true); return; }
  R.drop = null; R.O0 = null; R.nose = 0; R.pop = .62; R.m = 1 - q / faceW(c); { const k = ss(-1.15, -.70, d.th); R.th = d.th + .08 * k; R.om = 1.9 * k; R.omT = undefined; R.bank = .55 * k; } R.crouch = 1.06; R.fgr = 1.0; R.v = clamp(4.2 + Math.sqrt(19.6 * d.h) * .72, 6, 17); R.vz = D.c; cam.shake = Math.max(cam.shake, .5 + .05 * d.h); sfx.splash(.9); sfx.carve(1);
  for (let i = 0; i < 46; i++) emit(i % 3 ? 1 : 0, V.mad(actor.pos, actor.Z, rnd(-.9, .1)), [rnd(-2.4, 2.4) - dir, rnd(1, 4), D.c * .6 + rnd(-1, 2.5)], i % 3 ? rnd(.015, .045) : rnd(.14, .36), rnd(.6, 1), .9, i % 3 ? 0 : .6, i % 3 ? 9.8 : 5); award("late", "Late take-off", 70 + 8 * Math.min(d.h, 6));
}
/* floater: over the breaking lip, light on the board, and down with it behind the section */
function updateFloat(dt) {
  const f = R.flo, w = R.w, s = f.s, dir = D.dir; f.t += dt; R.v = Math.max(3.6, R.v - 1.1 * dt); R.x += dir * R.v * .94 * dt; const c = section(w, R.x); R.p = c.p; R.th = damp(R.th, .10, 7, dt); R.om = 0; R.sn = 0; R.m = damp(R.m, .97, 7, dt); R.tube = 0; R.lipT = R.hi = R.lc = 0;
  const past = dir * (R.x - s.x) > s.hw * .95 || w.sc !== s, down = dir * (inp.l - inp.r) < -.05 && f.t > .35; const e = ss(0, .3, f.t), q = lerp((1 - f.m) * faceW(c), .25 + .5 * c.a, e), P0 = [R.x, faceY(c, q) + .12 * c.a * c.H * e + .06 * Math.sin(f.t * 17) * e + chopY(R.x, crestZ(w, R.x) + q), crestZ(w, R.x) + q], F = V.norm([dir * Math.cos(R.th), Math.sin(R.th) * .5, .10]), N0 = V.norm([0, 1, .30]), N = V.norm(V.sub(N0, V.mul(F, V.dot(N0, F))));
  f.y = f.y === undefined ? P0[1] : damp(f.y, P0[1], 12, dt); P0[1] = f.y; setBoard(P0, F, N); R.crouch = damp(R.crouch, .72, 7, dt); R.bank = damp(R.bank, 0, 7, dt); R.lead = damp(R.lead || 0, .35, 6, dt); R.tw = damp(R.tw, .25, 6, dt); R.hip = damp(R.hip || 0, .15, 5, dt); const u = V.norm(toBoard(V.norm(V.add(V.mul(actor.Y, .6), [0, .5, 0])))); actor.pose = poseStand(u, R.crouch, R.tw, .75, 0, G.t, { lead: R.lead, hip: R.hip }); actor.shade = 1; actor.shA = .6;
  if (Math.random() < dt * 70) emit(Math.random() < .6 ? 0 : 1, V.add(P0, [rnd(-.8, .8), .05, rnd(0, .8)]), [rnd(-1, 1), rnd(.6, 2.2), D.c + rnd(0, 1.5)], Math.random() < .5 ? rnd(.12, .32) : .03, rnd(.4, .8), .6, .6, 6);
  if (past || down || f.t > 3) { const L = Math.abs(R.x - f.x0); R.flo = null; R.gap = true; R.fgr = down && !past ? .8 : 1.0; R.m = .84; R.th = -.85; R.redir = 0; R.v = Math.max(R.v, 5.5); cam.shake = Math.max(cam.shake, .4); sfx.splash(.6); if (L > 2.5) award("flo", "Floater", 48 + L * 6); }
}

/* ---------------- score at the end of a ride, shown while the game goes on ---------------- */
function closeRide(title, clean) { if (R.tubeT > .4) bankTube(clean); if (Math.abs(R.rot) > .75) endTurn(); const sc = Math.round(judge(R.pts * (clean ? 1 : .82)) * 100) / 100, c = (clean && sc >= 4 && setTimeout(() => happy(), 700), { t: 0, title, clean, score: sc, time: R.t, tube: R.bestTube, lines: R.lines.slice(-9), n: R.n }); if (!G.auto) { G.scores.push(sc); MP.ev({ k: "score", s: sc }); if (bestWave(sc)) c.pb = true; UI.card(c); G.cardT = 4.2; } return sc; }
function cardTimer(dt) { if (G.mode === "heat" && G.clock <= 0 && !G.auto && !card && (G.state === "PADDLE" || G.state === "WALK")) { G.overT = (G.overT || 0) + dt; if (G.overT > 2.5) { UI.card(null); UI.end(); } } else G.overT = 0; if (G.cardT > 0) { G.cardT -= dt; if (G.cardT <= 0 && !card) { UI.card(null); if (G.mode === "heat" && G.clock <= 0 && G.state !== "RIDE") UI.end(); } } }

/* ---------------- over the shoulder, standing, then down on the belly ---------------- */
let K = null, B = null;
function kick(title) {
  if (R.prone) { finishProne(title); return; } if (G.auto) { finish(title, true); return; } const w = R.w, c = section(w, R.x), s = Math.sin(R.th), hop = ss(.55, 1, c.st) * clamp(R.v * Math.max(s, 0) / 8, 0, 1), vx = D.dir * R.v * Math.cos(R.th) * .62, vz = Math.min(-1.6, D.c * .55 - R.v * Math.max(s, .15) * .8); w.ridden = true; closeRide(title, true); sfx.splash(.4);
  const lose = !FREE() && c.st > .93 && R.v * s > 7 && (c.p < 6 || R.dang); if (lose) sfx.splash(.5);
  K = { lose, t: 0, tl: -1, p: actor.pos.slice(), v: [vx, lose ? 4.6 + 1.5 * hop : 1.2 + 3.2 * hop, vz], F: actor.Z.slice(), N: actor.Y.slice(), cr: R.crouch, hop }; R = null; trail = []; G.state = "KICK"; if (hop > .35) for (let i = 0; i < 30; i++) emit(i % 3 ? 1 : 0, V.add(K.p, [rnd(-.6, .6), 0, rnd(-.4, .4)]), [rnd(-1.5, 1.5) + vx * .3, rnd(1, 4), rnd(-2, 1)], i % 3 ? rnd(.015, .04) : rnd(.15, .35), .8, .8, .5, i % 3 ? 9.8 : 5);
}
/* advanced and expert: straight down and out in front of the wave onto the flat water. She glides on until the speed is gone and lies down. The wave is still behind her */
function driveOut() {
  const w = R.w, vx = D.dir * R.v * Math.cos(R.th) * .85, vz = D.c * .85 + R.v * Math.max(0, -Math.sin(R.th)) * .45; closeRide("Rode out in front", true); w.ridden = false; w.on = Math.max(w.on, .8);
  K = { lose: false, t: 0, tl: 0, vy: 0, p: actor.pos.slice(), v: [vx, 0, vz], F: actor.Z.slice(), N: actor.Y.slice(), cr: R.crouch, hop: 0 }; R = null; trail = []; G.state = "KICK";
}
/* small white water, up to the knee (after Alessandro): it shakes her but it does not throw her off. She gets down on her belly and goes on with the foam. Riding towards the beach she takes a little more */
const smallFoam = c => { const h = boreH(c.H, c.q); return !G.auto && !R.prone && h < (Math.sin(R.th) < -.25 ? .70 : .50); };
function toBelly() {
  const w = R.w, x = R.x, z = actor.pos[2], F = actor.Z.slice(), N = actor.Y.slice(), y = actor.pos[1], o = actor.pose, v = Math.min(R.v, 7); closeRide("Into the white water", true); w.ridden = false; w.on = Math.max(w.on, .8); resetP({ x, z, psi: Math.atan2(F[0], -F[2]), v });
  P.foamW = w; P.hit = w; P.ld = { t: 0, F, N, y, o, vx: v * F[0] }; cam.shake = .35; sfx.splash(.6); UI.say("Back on the belly", TOUCH ? "Small white water. Hold PUSH UP, let go to stand" : "Small white water. Hold Space, let go to stand up");
}
/* the change from standing to lying, 1.2 s: feet wide and low over the bump, hands to the rails, legs back */
function layPose(dt, pos, F, N) {
  const L = P.ld; L.t += dt; P.cob = 0; P.x += L.vx * dt; L.vx *= Math.exp(-dt * 2.2); const k = ss(0, .45, L.t), e = Math.exp(-L.t * 2.4); if (L.dy === undefined) L.dy = L.y - pos[1];
  const Z = V.norm(V.add(V.lerp(L.F, F, k), [0, .10 * e * Math.sin(L.t * 15), 0])); let Y = V.lerp(L.N, N, k); Y = V.norm(V.sub(Y, V.mul(Z, V.dot(Y, Z)))); Y = rotAx(Y, Z, .14 * e * Math.sin(L.t * 12 + .6)); setBoard([pos[0], pos[1] + L.dy * (1 - k) + .035 * e * Math.sin(L.t * 19), pos[2]], Z, Y);
  const u = V.norm(toBoard(V.norm(V.add(V.mul(actor.Y, .4), [0, .6, 0])))), st = poseStand(u, .95, 0, .8, 0, G.t); actor.pose = L.t < .38 ? blendPose(L.o, st, ss(0, .34, L.t)) : blendPose(st, posePopup(1 - clamp((L.t - .38) / .82, 0, 1), u), ss(.38, .55, L.t)); if (L.t > 1.2) P.ld = null;
}
/* too slow, the wave is lost: she glides on a little and lies down on the board to paddle */
function layDown(title) {
  const w = R.w, vx = D.dir * R.v * Math.cos(R.th) * .8, vz = Math.max(0, -Math.sin(R.th)) * R.v * .6 + .5; closeRide(title, true); w.ridden = false;
  K = { lose: false, t: 0, tl: 0, vy: 0, dn: R.v > 4 ? 1.1 : .12, p: actor.pos.slice(), v: [vx, 0, vz], F: actor.Z.slice(), N: actor.Y.slice(), cr: R.crouch, hop: 0 }; R = null; trail = []; G.state = "KICK";
}
function updateKick(dt) {
  const k = K, DOWN = K.cl ? 2.9 : K.dn || 1.5, LIE = .75; k.t += dt; if (k.lose) { updateLost(k, dt); return; } for (const i of [0, 2]) k.p[i] += k.v[i] * dt; const y = seaY(k.p[0], k.p[2]);
  if (k.tl < 0) { k.v[1] -= 9.8 * dt; k.p[1] += k.v[1] * dt; if (k.p[1] <= y && k.t > .12) { k.tl = 0; k.vy = k.v[1]; if (k.vy < -2) { cam.shake = .4; sfx.splash(.5); for (let i = 0; i < 16; i++) emit(1, [k.p[0] + rnd(-.5, .5), y + .05, k.p[2] + rnd(-.5, .5)], [rnd(-1.6, 1.6), rnd(.8, 2.6), rnd(-1.6, 1.6)], rnd(.015, .035), .6, .8); } } } else { k.tl += dt; k.p[1] = damp(k.p[1], y, 14, dt); k.v[0] *= Math.exp(-dt * .75); k.v[2] *= Math.exp(-dt * .75); }
  const lie = k.tl < 0 ? 0 : clamp((k.tl - DOWN) / LIE, 0, 1), sp = Math.hypot(k.v[0], k.v[2]) || 1, slope = k.tl < 0 ? clamp(k.v[1] * .10, -.35, .5) : .06 * Math.exp(-k.tl * 3) + .035, n = k.tl < 0 ? [0, 1, 0] : seaN(k.p[0], k.p[2]), F1 = V.norm([k.v[0] / sp, slope, k.v[2] / sp]), q = 1 - Math.exp(-dt * 9), S0 = k.late ? ss(0, .62, k.t) : 0;
  if (k.late) { const a = lerp(k.a0, 2.45, S0), y = lerp(.10, k.tl < 0 ? -.10 : .03, S0); k.F = V.norm(V.lerp(k.F, V.norm([D.dir * Math.cos(a), y, Math.sin(a)]), 1 - Math.exp(-dt * 30))); if (k.t < .5 && Math.random() < dt * 90) emit(1, V.mad(k.p, k.F, -.85), [-k.F[2] * D.dir * 3 + rnd(-.6, .6), rnd(.6, 2.6), rnd(-1, 1)], rnd(.014, .04), .8, .9); } /* a snap that came too late: she kicks the tail round all the same, in the air. The nose goes on turning, past the beach, the tail swings round to the front. She lands like that and slides out backwards */
  else k.F = V.norm(V.lerp(k.F, F1, q)); k.N = V.norm(V.lerp(k.N, n, q)); const N = V.norm(V.sub(k.N, V.mul(k.F, V.dot(k.N, k.F)))); setBoard([k.p[0], k.p[1] + lerp(.02, -trimY(), ss(.2, 1, lie)), k.p[2]], k.F, N); const u = V.norm(toBoard([0, 1, 0]));
  k.cr = damp(k.cr, K.cl ? .06 : k.tl < 0 ? .7 : k.tl < .3 ? .95 : .45, 7, dt); actor.pose = lie <= 0 ? poseStand(u, k.cr, .1, .7 - .3 * ss(0, .8, k.tl), 0, G.t) : posePopup(1 - lie, u); if (k.late) { const w = ss(0, .08, k.t) * (k.tl < 0 ? 1 : ss(.45, .05, k.tl)); if (w > 0) actor.pose = blendPose(actor.pose, D.dir < 0 ? poseFrontSnap(u, actor.pose, 0) : poseBackSit(u, actor.pose), w); } actor.shade = 1; actor.shA = k.tl < 0 ? .5 : 1; P.x = k.p[0]; P.z = k.p[2];
  if (k.tl >= 0 && Math.random() < sp * dt * 5) emit(1, V.mad(k.p, k.F, -.8), [rnd(-.5, .5), rnd(.3, 1), rnd(-.5, .5)], .02, .4, .6);
  if (lie >= 1) { const psi = Math.atan2(k.F[0], -k.F[2]), v = Math.max(1.4, sp); K = null; resetP({ x: k.p[0], z: clamp(k.p[2], SEA_Z, coast(k.p[0]) - 14), psi, v, grace: .5 }); if (G.mode === "heat" && G.clock <= 0) setTimeout(() => UI.end(), 900); }
}

/* thrown high off a steep lip: the board flies away on its own, you drop into the water behind the wave */
function updateLost(k, dt) {
  const y = seaY(k.p[0], k.p[2]), off = ss(.28, .6, k.t); for (let i = 0; i < 3; i++) k.p[i] += k.v[i] * dt; k.v[1] -= 9.8 * dt;
  if (!k.b) { k.b = k.p.slice(); k.bv = [k.v[0] * 1.25, k.v[1] * .92, k.v[2] * .55]; k.sp = Math.random() < .5 ? -1 : 1; k.F0 = k.F.slice(); k.N0 = k.N.slice(); } for (let i = 0; i < 3; i++) k.b[i] += k.bv[i] * dt; k.bv[1] -= 9.8 * dt; const yb = seaY(k.b[0], k.b[2]); if (k.t < .35) k.b[1] = Math.max(k.b[1], yb); else if (k.b[1] < yb) { k.b[1] = yb; k.bv = [k.bv[0] * .9, 0, k.bv[2] * .9]; if (!k.bs) { k.bs = 1; sfx.splash(.4); } }
  const spin = k.bs ? k.ba0 || 0 : (k.ba0 = k.sp * Math.max(0, k.t - .25) * 3.4), side = V.norm(V.cross(k.N0, k.F0)); let F = rotAx(k.F0, side, -.5 * off - .2), N = rotAx(k.N0, side, -.5 * off - .2); F = rotAx(F, [0, 1, 0], spin * .5); N = rotAx(rotAx(N, [0, 1, 0], spin * .5), F, k.bs ? 0 : spin * .7); if (k.bs) N = [0, 1, 0]; F = V.norm(V.sub(F, V.mul(N, V.dot(F, N))));
  const hv = [k.v[0], 0, k.v[2]], bf = V.norm(V.len(hv) > .1 ? hv : [0, 0, -1]); setBoard(k.p.slice(), k.F0, k.N0); const M0 = actor.bodyM, up = M4.basis(V.norm(V.cross([0, 1, 0], bf)), [0, 1, 0], bf, [k.p[0], k.p[1] + .95, k.p[2]]); actor.bodyM = off < 1 ? mixM(M0, up, off) : up; actor.board = bodyFrame(k.b.slice(), F, N); actor.X = [up[0], up[1], up[2]]; actor.Y = [0, 1, 0]; actor.Z = bf;
  const w = Math.sin(k.t * 7), fall = Object.assign(posePencil(), { haL: [.52, .18 + .16 * w, .12], haR: [-.52, .18 - .16 * w, .12], ftL: [.16, -1.30, .16 + .14 * w], ftR: [-.16, -1.24, -.02 - .14 * w], elL: [1, -.4, -.3], elR: [-1, -.4, -.3], toL: [.1, -.7, .7], toR: [-.1, -.7, .7] }), st = poseStand([0, 1, 0], .5, 0, .8, 0, G.t); actor.pose = blendPose(st, blendPose(fall, posePencil(), ss(1.0, -1.5, k.p[1] - y)), off); actor.shA = 0; actor.shade = 1; P.x = k.p[0]; P.z = k.p[2]; P.bx = k.b[0]; P.bz = k.b[2]; P.ba = Math.atan2(F[0], -F[2]); if (!P.noLeash) leashLine();
  if (k.v[1] < 0 && k.p[1] < y - .55) { sfx.splash(1); sfx.dive(); cam.shake = .5; for (let i = 0; i < 40; i++) emit(i % 4 ? 1 : 0, [k.p[0] + rnd(-.4, .4), y + .05, k.p[2] + rnd(-.4, .4)], [rnd(-1.8, 1.8), rnd(1.5, 5), rnd(-1.8, 1.8)], i % 4 ? rnd(.015, .045) : rnd(.15, .35), .9, .9, .4, i % 4 ? 9.8 : 5); const p = k.p; K = null; resetP({ x: p[0], z: clamp(p[2], -290, -14) }); P.fateT = G.t + 9; startSwim("", ""); P.swim.dep = 1.0; P.swim.hold = .35; P.swim.pen = 1; P.swim.t = 1; if (G.mode === "heat" && G.clock <= 0) setTimeout(() => UI.end(), 900); }
}

/* ---------------- bail out ----------------
   Space: jump off, feet first, straight down. W + Space on the face: head first through the wave and out of the back. */
function bail(thr) {
  const c = section(R.w, R.x), w = R.w; w.ridden = true; closeRide(thr ? "Dived through the wave" : "Jumped off", true); spend(.03); P.bx = R.x + D.dir * .8; P.bz = actor.pos[2] + 1.2; P.ba = Math.atan2(actor.Z[0], -actor.Z[2]); if (P.noLeash) P.loose = 1;
  B = { t: 0, thr, w, foam: c.b, p: V.add(V.mad(actor.pos, actor.Y, thr ? 0 : .45), [0, .75, 0]), v: thr ? [D.dir * R.v * .22, 2.4, -.8] : [D.dir * R.v * .25, 3.1, D.c + 1.6 + Math.max(0, -Math.sin(R.th)) * R.v * .35], M: actor.bodyM, pose: actor.pose, u: V.norm(toBoard([0, 1, 0])) }; R = null; trail = []; G.state = "BAIL"; sfx.splash(.3);
}
function updateBail(dt) {
  const b = B, w = b.w; b.t += dt; const y = seaY(b.p[0], b.p[2]); let F, N, pose;
  if (b.thr) { // stretch out, into the face, pushed up inside the wave, out behind the crest
    const s = b.p[2] - crestZ(w, b.p[0]), H = Math.max(w.H, .6); if (!b.s0) { b.s0 = s; b.y0 = b.p[1]; } const T = 1.15, u = b.t / T, s1 = lerp(b.s0, -3.4 - H * .5, ss(.05, 1, u)), up = H * .72; b.p[0] += b.v[0] * dt * (1 - u * .7); b.p[2] = crestZ(w, b.p[0]) + s1; b.p[1] = u < .45 ? lerp(b.y0, Math.max(b.y0 * .8, H * .42), ss(0, .45, u)) + .28 * Math.sin(Math.PI * u / .45) : lerp(Math.max(b.y0 * .8, H * .42), up, ss(.45, .72, u)) * (1 - .25 * ss(.8, 1, u));
    const pt = lerp(.45, -.05, ss(0, .4, u)) + .75 * ss(.45, .7, u) - 1.0 * ss(.8, 1, u); F = [0, Math.sin(pt), -Math.cos(pt)]; N = [0, Math.cos(pt), Math.sin(pt)]; pose = Object.assign(poseSwimUp(0, .1), { haL: [.07, .04, .86], haR: [-.07, .04, .86] });
    if (!b.in && s1 < faceW(section(w, b.p[0])) * .55) { b.in = 1; sfx.dive(); cam.shake = .6; for (let i = 0; i < 26; i++) emit(i % 4 ? 1 : 0, V.add(b.p, [rnd(-.4, .4), rnd(-.2, .3), .4]), [rnd(-1.6, 1.6), rnd(.5, 3), D.c + rnd(-1, 2)], i % 4 ? rnd(.015, .04) : rnd(.15, .35), .7, .85, .4, i % 4 ? 9.8 : 5); }
    if (!b.out && s1 < -1) { b.out = 1; sfx.surface(); for (let i = 0; i < 30; i++) emit(i % 4 ? 1 : 0, V.add(b.p, [rnd(-.4, .4), .1, -.3]), [rnd(-1.5, 1.5), rnd(1, 3.6), rnd(-2, 0)], i % 4 ? rnd(.015, .04) : rnd(.12, .3), .8, .85, .5, i % 4 ? 9.8 : 5); }
    if (u >= 1) { const p = b.p, foam = b.foam; B = null; resetP({ x: p[0], z: p[2] }); P.hit = w; actor.pos = p; P.fateT = G.t + 9; if (foam > .3) { washed("Too late", "It was already white water", w, .8, { lost: true, deep: false }); return; } P.bx = p[0] + rnd(-.8, .8); P.bz = p[2] + 2.3; startSwim("Out the back", P.noLeash ? "No leash – the wave has taken your board" : "Your board is behind the wave – swim to it"); P.swim.drag = DF().drag * (1.2 + 1.3 * D.pow); sfx.gasp(); return; }
  } else { // pencil jump
    b.v[1] -= 9.8 * dt; for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * dt; const top = b.p[1] - .9; if (!b.in && top < y && (b.t > .3 || top < y - 1)) { b.in = 1; b.v = [b.v[0] * .3, -3.6, b.v[2] * .25]; sfx.dive(); for (let i = 0; i < 26; i++) emit(i % 4 ? 1 : 0, [b.p[0] + rnd(-.3, .3), y + .05, b.p[2] + rnd(-.3, .3)], [rnd(-1.2, 1.2), rnd(1.5, 4.5), rnd(-1.2, 1.2)], i % 4 ? rnd(.015, .04) : rnd(.12, .3), .8, .9, .4, i % 4 ? 9.8 : 5); } if (b.in) b.v[1] += 12.4 * dt; const gr = landH(b.p[0], b.p[2]) + 1.3; b.p[1] = Math.max(b.p[1], gr);
    F = [D.dir * .6, 0, .8]; N = [0, 1, 0]; const k = ss(.10, .42, b.t), hopP = Object.assign(posePencil(), { haL: [.40, -.02, .22], haR: [-.40, -.02, .22], ftL: [.12, -1.18, .16], ftR: [-.12, -1.22, .02] }); pose = blendPose(hopP, posePencil(), k); // a small hop, then straight like a pencil
    if (b.in && (b.p[1] < y - .85 || b.in && b.v[1] > -.4 || b.t > 1.9)) { const p = b.p, d = Math.max(.6, y - p[1]); B = null; resetP({ x: p[0], z: p[2] }); P.fateT = G.t + 9; startSwim("", ""); P.swim.dep = Math.min(d, 1.1); P.swim.pen = 1; P.swim.hold = 2.4; P.swim.t = 1; P.grace = 0; return; }
  }
  P.x = b.p[0]; P.z = b.p[2]; if (!P.loose) { P.bx += D.dir * .8 * dt * (1 - b.t * .5); P.bz += D.c * .55 * dt; } setBoard(b.p.slice(), F, N); const M = actor.bodyM, q = ss(0, .28, b.t); actor.bodyM = q < 1 ? mixM(b.M, M, q) : M; actor.pose = blendPose(b.pose, pose, q); actor.shA = 0; actor.shade = 1; looseBoard(b.t + 3, .35); leashLine(); if (V.len(V.sub([P.bx, 0, P.bz], [b.p[0], 0, b.p[2]])) > LEASH) dragBoard(0, 0);
}
/* Shift while riding: off the board. On the green wall she dives through the wave, down in front of it, in the white water or on the way out to the flat she jumps straight, feet first */
function bailKey() { if (!R || R.prone || R.air || R.flo || R.pop < .7) return; const c = section(R.w, R.x); bail(intoWave(c)); }
const intoWave = c => c.b < .3 && c.st > .5 && !R.run && R.m > .12 && !(R.m < .4 && Math.sin(R.th) < -.3);
/* Space while riding: soon at the lip = air, otherwise get off the board */
function rideSpace(dt) { if (true || /* getting off is R / BAIL now, on every device */ R.prone || R.air || R.pop < .7) { R.bh = 0; return; } const c = section(R.w, R.x), rate = R.v * Math.sin(R.th) * .92 / (Math.hypot(c.H, faceW(c)) * 1.04), soon = rate > .25 && (.92 - R.m) / rate < .5; if (soon) { R.bh = 0; return; } if (inp.act) { R.bh = (R.bh || 0) + dt; const thr = !!inp.u && R.m > .12, away = Math.sin(R.th) < -.3 || R.m < .12; if (R.bh > (R.dang || R.run || thr || away ? .03 : .38) && inp.actT < 1.5) bail(thr); } /* on a phone there is a button for getting off. At the lip = air, W + Space = through the face, going away from the wave = jump off at once, otherwise hold it a moment */ else R.bh = 0; }

/* ---------------- the lip is heavy ----------------
   Head (or board) against the thrown lip: knocked off to the inside. Returns what was hit, or "" */
function lipContact(w, n) { // n = somebody else on the wave
  const q = n ? n.pose : actor.pose, M = n ? n.M : actor.bodyM, at = n ? n.pos : actor.pos, Z = n ? n.Z : actor.Z, tk = !n ? TALL.me : (LOOKS_S[n.look] || LOOKS_S[0]).fem ? TALL.f : TALL.m, pt = (v, y = 0) => M4.pt(M, [v[0] * tk, v[1] * tk + y, v[2] * tk]); if (!q || !M) return ""; const c0 = section(w, n ? n.x : R.x); if (c0.b > .4 || !n && (R.sn > 0 || R.post > 0) && c0.a < .62) return ""; // a snap against a lip that is only just feathering is a manoeuvre
  /* the lip as it is drawn: a sheet from the crest over to its edge. How far is a point from it? */
  const hit = (p, r) => { const c = section(w, p[0]), a = c.a; if (a < .30) return false; const T = throwW(c), t = (p[2] - crestZ(w, p[0])) / T; if (t < .25 || t > a) return false; const s = 2 * c.H * t / T, y = c.H * (1 - t * t) + .05 * c.H * a * Math.sin(Math.PI * Math.min(t / a * a * 1.6, 1)), d = (y - p[1]) / Math.sqrt(1 + s * s); return d > -r && d < .12 * c.H * (1 - .8 * t / a) + r; };
  if (hit(pt(q.head, .03), .07)) return "head"; if (hit(pt(q.che), .06) || hit(pt(q.pel), .06)) return "body";
  for (const k of [-.45, 0, .45]) if (hit(V.mad(at, Z, k), .03)) return "board"; if (!n && !(R.sn > 0) && !(R.post > 0) && (hit(pt(q.haL), .01) || hit(pt(q.haR), .01))) return "arm"; return "";
}
function lipHit(kind) { if (smallFoam(section(R.w, R.x))) { toBelly(); return; } const w = R.w, v = R.v, tb = R.tube > .25; wipe(kind === "head" ? "Hit by the lip" : kind === "arm" ? "The lip caught your arm" : kind === "board" || kind === "body" ? "The lip landed on you" : "Pushed back by the lip", kind === "head" || kind === "arm" ? TOUCH ? "Stay lower: hold ▲ to tuck" : "Stay lower: hold ↑ to tuck" : kind === "board" || kind === "body" ? "" : "Too late to get out here"); W.lip = w; W.v = [D.dir * v * .35, kind === "head" || kind === "arm" ? 2.5 : 1.6, D.c + 2.2]; W.brk = kind === "board" || kind === "body" || kind === "lip"; P.bru = Math.min(3, (P.bru || 0) + 1); W.tb = tb; sfx.thud(); cam.shake = 1.8; G.slow = .35; lipSpin(); }
/* Hit by the lip, after Alessandro: one single movement. The lip hits the head, the head is pushed away first, the body flips after it in the same direction, and when she hits the water she goes on turning that way, only much slower. Never a change of direction: the wash (updateWash) takes over axis and speed (M.spin).
   Everything is written in the axes of the trunk: z = to the head, x = to her left, y = her back (as poseTumble), so the limbs can go loose while the trunk turns on */
function lipSpin() {
  const p = actor.pose, M = v => V.add(V.add(V.mul(actor.X, v[0]), V.mul(actor.Y, v[1])), V.mul(actor.Z, v[2])); if (!p || !actor.X) return; const Z = V.norm(M(V.sub(p.che, p.pel))), l = M(p.shAx), X = V.norm(V.sub(l, V.mul(Z, V.dot(l, Z)))), Y = V.cross(Z, X), pel = V.add(actor.pos, M(p.pel)), C = V.mad(pel, Z, .2);
  const In = v => [V.dot(v, X), V.dot(v, Y), V.dot(v, Z)], q = {}; for (const k of P_KEYS) { const v = p[k] || O3; q[k] = ["pel", "che", "head", "haL", "haR", "ftL", "ftR"].includes(k) ? In(V.sub(V.add(actor.pos, M(v)), C)) : In(M(v)); }
  const push = V.norm([D.dir * .22, -.25, 1]), A = V.norm(V.cross(Z, V.sub(push, V.mul(Z, V.dot(push, Z))))); W.lq = { X, Y, Z, C0: C, d: V.sub(C, W.p), A, Al: In(A), q, a: 0, w: 0, B: actor.board };
}
function poseLipSpin(dt) {
  const o = W.lq, t = W.t; if (W.spl && o.ts === undefined) { o.ts = t; o.ws = o.w; } o.w = o.ts === undefined ? 8.2 * ss(.03, .26, t) : 1.5 + (o.ws - 1.5) * Math.exp(-(t - o.ts) * 4.2); o.a += o.w * dt;
  const F = rotAx(o.Z, o.A, o.a), N = rotAx(o.Y, o.A, o.a), C = V.add(W.p, V.mul(o.d, 1 - .8 * ss(.05, .55, t))), loose = poseTumble(1 + t * .8), k = ss(.10, .60, t), r = blendPose(o.q, loose, k);
  // the head goes first, the chest follows it, arms and legs hang behind
  const h = 1.05 * ss(0, .07, t) * ss(.60, .16, t), c = .50 * ss(.03, .14, t) * ss(.70, .25, t), g = .55 * ss(.05, .20, t) * ss(1.1, .4, t), ab = (n, p0, a) => { r[n] = V.add(p0, rotAx(V.sub(r[n], p0), o.Al, a)); }, pel = r.pel; for (const n of ["che", "head", "haL", "haR"]) ab(n, pel, c); for (const n of ["shAx", "look", "elL", "elR"]) r[n] = rotAx(r[n], o.Al, c); ab("head", r.che, h); r.look = rotAx(r.look, o.Al, h); for (const n of ["haL", "haR"]) ab(n, r.che, -g); for (const n of ["ftL", "ftR"]) ab(n, pel, -g * .9);
  setBoard(C, V.norm(F), V.norm(N)); actor.pose = r; actor.bodyM = M4.basis(actor.X, actor.Y, actor.Z, C); actor.shA = 0; actor.shade = 1;
}
/* The board under the lip, after Alessandro: the falling lip is a wall that weighs tons. It catches the board and drives it down to the waterline in front of itself, the board never flies up. From 3 m on it mostly snaps there (Simulation, as all damage to boards) */
function lipBoard(dt) {
  const o = W.lq, t = W.t; if (!o.b) { const B = o.B; o.b = { p: [B[12], B[13], B[14]], Y: [B[4], B[5], B[6]], Z: [B[8], B[9], B[10]], vy: 0, hit: 0, r: 0, sg: D.dir }; }
  const b = o.b, y = seaY(b.p[0], b.p[2]);
  if (!b.hit) { b.vy -= (6 + 34 * ss(.02, .15, t)) * dt; b.p[1] += b.vy * dt; const on = b.p[1] <= y + .05; if (on) { b.p[1] = y + .05; b.vy = Math.max(b.vy, -3); } b.p[2] += (D.c + 2.4 * ss(0, .2, t) + (on ? 3.6 : 0)) * dt; /* pressed onto the face it is driven down to the trough */ b.p[0] += D.dir * .9 * dt; b.r = 4.5 * ss(0, .2, t); if (on && (y < .35 || t > .6)) { b.hit = t || .01; b.y0 = -.02; const H = Math.max(W.lip.H || 0, D.H); sfx.splash(1); sfx.thud(); cam.shake = Math.max(cam.shake, 1.2); for (let i = 0; i < 46; i++) emit(i % 3 ? 1 : 0, [b.p[0] + rnd(-.8, .8), y, b.p[2] + rnd(-.7, .7)], [rnd(-3, 3), rnd(1.5, 6), rnd(-1, 4)], i % 3 ? rnd(.02, .05) : rnd(.3, .7), rnd(.6, 1.1), .9, .6, i % 3 ? 9.8 : 4);
      if (G.xp && !P.brk && !P.loose && !G.auto) { P.fateT = G.t + 12; if (Math.random() < lerp(lerp(.04, .72, ss(2.2, 3.1, H)), .92, ss(3.1, 4.5, H))) { P.brk = 1; P.nose = { x: b.p[0] + b.Z[0] * .7, z: b.p[2] + b.Z[2] * .7 + .6, a: Math.atan2(b.Z[0], -b.Z[2]) + .6 }; sfx.crack(); setTimeout(() => UI.say("Board snapped", "The lip broke it. Swim or paddle the half to the beach for a new one", "bad must"), 700); } else P.ding = Math.min(9, (P.ding || 0) + 1); } } }
  else { const u = t - b.hit; b.y0 = -.30 * ss(.05, .2, u) * ss(.7, .3, u) + .03; b.p[1] = y + b.y0 + .05 * Math.sin(t * 7); b.p[2] += D.c * lerp(.9, .5, ss(0, .5, u)) * dt; b.r *= Math.exp(-3.2 * dt); }
  b.Y = rotAx(b.Y, V.norm(b.Z), b.sg * b.r * dt); b.Z = rotAx(b.Z, [0, 1, 0], b.sg * .30 * b.r * dt); if (b.hit) { const n = seaN(b.p[0], b.p[2]), sd = V.dot(b.Y, n) < 0 ? -1 : 1, k = 1 - Math.exp(-5 * dt); b.Y = V.norm(V.lerp(b.Y, V.mul(n, sd), k)); }
  { const dx = b.p[0] - W.p[0], dz = b.p[2] - W.p[2], d = Math.hypot(dx, dz), m = P.noLeash ? 99 : 2.5; if (d > m) { const k = 1 - Math.exp(-8 * dt); b.p[0] -= dx / d * (d - m) * k; b.p[2] -= dz / d * (d - m) * k; } }
  b.Z = V.norm(V.sub(b.Z, V.mul(b.Y, V.dot(b.Z, b.Y)))); actor.board = M4.basis(V.cross(b.Y, b.Z), b.Y, b.Z, b.p);
}

/* ---------------- what happens to the board in heavy water ---------------- */
const mkPart = lo => BT[lo ? "mT" : "mN"] || (BT[lo ? "mT" : "mN"] = mkBoard(Object.assign({}, BT, { cut: lo ? -1 : 1 })));
function newBoard() { pickBoard(myBoard()); P.fateT = 0; P.brk = P.loose = P.noB = P.ding = P.bru = 0; P.noLeash = BT.nol ? 1 : 0; P.nose = P.sd = null; }
/* damage from a hit: n dings, p = chance that it snaps at once (Simulation). From 4 dings on it takes water: slower, and only a new one from the beach helps. In Arcade dings are only scars */
const hurt = () => G.xp && !P.brk && P.ding >= 4 ? lerp(.88, .70, clamp((P.ding - 4) / 5, 0, 1)) : 1;
function damage(n, p) {
  const was = P.ding || 0; P.ding = Math.min(9, was + n); if (!G.xp || P.brk || P.loose || G.auto) return ""; if (Math.random() < p * (1 + .10 * was)) { P.brk = 1; P.nose = { x: actor.pos[0] + rnd(-1, 1), z: actor.pos[2] + 1.5, a: rnd(6) }; sfx.crack(); setTimeout(() => UI.say("Board snapped", "Swim or paddle the half to the beach for a new one", "bad must"), 700); return "brk"; }
  if (was < 4 && P.ding >= 4) setTimeout(() => UI.say("Board damaged", "It takes water and gets slow. Get out and fetch a new one on the beach", "bad must"), 700); return "ding";
}
/* The Wedge and The Reef are shallow over the rocks: a wipeout there can end on them */
function reefHit(w) { const r = SPOTS[D.si].reef; if (!r || !G.xp || !w || G.auto || Math.abs(P.x - SPOTS[D.si].x) > r[1] * 1.3 || Math.abs(P.z - r[0]) > r[2] || Math.random() > (D.si === 1 ? .34 : .20)) return; P.bru = Math.min(3, (P.bru || 0) + 1); sfx.thud(); cam.shake = 1.4; if (damage(3, .12) === "ding") UI.say("You hit the reef", "", "bad must"); }
/* k = how directly the wave hit it */
function boardFate(w, k) {
  if (!G.xp || P.brk || P.loose || !w || G.t < (P.fateT || 0)) return ""; P.fateT = G.t + 12; // one hard hit counts once
  const H = Math.max(w.H, .1), brk = clamp((H - 2.1) * .10 * D.pow * k * (1 + .12 * (P.ding || 0)), 0, .34), snap = P.noLeash ? 0 : clamp((H - 2.3) * .055 * D.pow * k, 0, .13), r = Math.random(); /* only in Simulation. A board that already has dings goes sooner */
  if (r < brk) { P.brk = 1; P.nose = { x: P.bx + rnd(-1, 1), z: P.bz + 1.5, a: rnd(6) }; P.fate = "brk"; sfx.crack(); } else if (r < brk + snap) { P.loose = P.noLeash = 1; P.fate = "snap"; sfx.crack(); } return P.fate || "";
}
const FATE = { brk: ["Board broken in two", "You only have the tail half – get to the beach for a new one"], snap: ["Leash snapped", "The waves take the board – follow the arrow"] };
/* pieces and lost boards drift in with every wave */
function driftBoards(dt) {
  const push = (o, x, z) => { let v = foamPull(o[x], o[z], .8) / Math.max(DF().drag, .3); // a board weighs nothing: white water keeps it in front of itself for a very long way, a steep blue wave slides it along for a while
    for (const w of waves) { const c = section(w, o[x]), s = o[z] - crestZ(w, o[x]); if (c.b > .4 && c.H > .3 && s > -1.5 && s < boreH(c.H, c.q) * 1.2 + 2) v = Math.max(v, D.c * lerp(.93, .995, ss(.3, 1.1, boreH(c.H, c.q)))); else if (c.b < .4 && c.H > .6 && c.st > .4 && s > 0 && s < faceW(c) * .8) v = Math.max(v, D.c * lerp(.55, .93, ss(.4, .95, c.st))); } o[z] = Math.min(o[z] + v * dt, 3.5); return v; };
  if (P.nose) { const v = push(P.nose, "x", "z"); P.nose.a += v * dt * .5; } if (P.loose) { const v = push(P, "bx", "bz"); if (BT.nol && depthAt(P.bx, P.bz) > .5) P.bz += 1.15 * dt; /* the big gun does not wait for you: it goes all the way to the shore */ P.ba += v * dt * .4; }
}
function drawBoardBits() { if (!P.nose || G.title) return; const o = P.nose, g = landH(o.x, o.z), y = Math.max(seaY(o.x, o.z), g + .02), n = g > -.05 ? [0, 1, 0] : seaN(o.x, o.z), F = [Math.sin(o.a), 0, -Math.cos(o.a)]; drawObj(mkPart(false), mkPart(false).n, bodyFrame([o.x, y - .02, o.z], V.norm(V.sub(F, V.mul(n, V.dot(F, n)))), n), 0, 1); }

/* ---------------- the rocks inside the point ----------------
   Nobody surfs there. But after a wipeout, or when you do not get under the white water, the current carries you along the cliff onto them: bruises, dings in the board, sometimes it breaks */
function rocks(dt) {
  if (G.menu || G.auto || G.state !== "PADDLE" || D.si !== 0 && D.si !== 5) return; const f = foamPull(P.x, P.z, 1) + (P.foamW || P.push > 0 || P.wm ? 3 : 0), near = D.si ? 0 : ss(-395, -450, P.x) * ss(-185, -120, P.z);
  if (near > 0) { const c = near * (.55 + .75 * Math.min(f, 3)) * dt; if (P.x > -545) { P.x -= c; P.bx -= c; } if (!busy() && P.z < -58) { P.z += c * .9; P.bz += c * .9; } if (f > .5 && !G.rkS) { G.rkS = 1; UI.say("The current pulls you to the rocks", "Paddle out or away from the cliff", "bad"); } } else if (P.x > -380) G.rkS = 0;
  P.rkT = Math.max(0, (P.rkT || 0) - dt); const d = rockDepth(P.x, P.z), dv = P.dive >= 0 || P.chg >= 0 || P.tr ? Math.max(0, seaY(P.x, P.z) - actor.pos[1]) : 0, own = P.wm || P.swim || P.under ? 1.05 + (P.swim ? Math.min(.6, P.swim.dep * .6) : 0) : dv > .25 ? dv + .32 : .55, /* a duck dive pushes the board down onto the stones */ b = P.swim || P.wm || P.under ? rockDepth(P.bx, P.bz) : 99; if (d > own && b > .30) return;
  let gx = bottomH(P.x + 1, P.z) - bottomH(P.x - 1, P.z), gz = bottomH(P.x, P.z + 1) - bottomH(P.x, P.z - 1); const l = Math.hypot(gx, gz) || 1; if (d <= own) { P.x -= gx / l * 2.4 * dt; P.z -= gz / l * 2.4 * dt + dt * .6; P.v *= Math.exp(-dt * 4); } if (P.rkT > 0) return;
  const hard = clamp(.35 + .22 * f, .3, 1.1); P.rkT = 2.6; cam.shake = .5 + .5 * hard; sfx.thud(); if (d <= own + .9) { P.bru = Math.min(3, (P.bru || 0) + 1); spend(.10 + .14 * hard); if (P.foamW) { P.foamW = null; P.fst = -1; } } const dm = P.loose ? "" : damage(2 + Math.round(2 * hard), .10 + .28 * hard); if (dm === "brk") return;
  for (let i = 0; i < 26; i++) emit(i % 3 ? 1 : 0, [P.x + rnd(-.6, .6), seaY(P.x, P.z) + .1, P.z + rnd(-.6, .6)], [rnd(-1.8, 1.8), rnd(1, 3.4), rnd(-1.8, 1.8)], i % 3 ? rnd(.015, .04) : rnd(.15, .35), .8, .8, .4, i % 3 ? 9.8 : 4);
  UI.say(dv > .25 ? "You dived onto a rock" : "On the rocks", d <= own + .9 ? "Bruises for you, dings in the board" : "Dings in the board", "bad");
}
/* dings: small dark spots pressed into the deck, exactly on the surface of the board. On a broken board only those on the half that is left */
const DINGS = [[.70, .20], [-.74, -.22], [.36, .08], [-.66, .30], [.72, -.30], [-.30, -.06], [.12, .34], [-.76, .06], [.28, -.20]]; const dingV = new Map();
function drawDings(M, sh) {
  const n = P.ding || 0; if (!n || G.title || !board.v) return; const key = n + BT.name + (P.brk ? "b" : ""); let o = dingV.get(key);
  if (!o) { const v = board.v, D0 = []; for (let i = 0; i < n; i++) { const [u, z] = DINGS[i], zz = BT.oz + z * BT.len; if (P.brk && zz > BT.oz - .10) continue; const x = u * BT.w * Math.sqrt(Math.max(.1, 1 - Math.pow(Math.abs(z) * 1.75, 2.6))); let b = 9, q = -1; for (let k = 0; k < v.length; k += 10) if (v[k + 4] > .5) { const d = Math.hypot(v[k] - x, v[k + 2] - zz); if (d < b) { b = d; q = k; } } if (q >= 0) D0.push([[v[q], v[q + 1], v[q + 2]], V.norm([v[q + 3], v[q + 4], v[q + 5]]), i]); }
    bodyN = 0; for (const [p, nn, i] of D0) { const X = V.norm(V.cross(nn, [0, 0, 1])), Y = V.cross(X, nn), r = .008 + .005 * ((i * 7) % 3), a = i * 1.3, x = V.add(V.mul(X, Math.cos(a)), V.mul(Y, Math.sin(a))), y = V.cross(nn, x); for (let k = 0; k < 4; k++) { const h = hash2(i, k), g = hash2(k, i + 4), q = k ? r * (.5 + .8 * h) : 0, w = k * 2.1 + g * 2, c = .05 + .07 * g; ellipsoid(V.add(p, V.add(V.mul(x, q * Math.cos(w)), V.mul(y, q * Math.sin(w)))), x, y, nn, r * (k ? .30 + .35 * g : .85), r * (k ? .22 + .30 * h : .6), .0016 + .0008 * (3 - k), [c + .03, c + .01, c, .1], 9, 4); } }
    o = makeVAO(bodyBuf.slice(0, bodyN * 10), [3, 3, 4]); o.n = bodyN; dingV.set(key, o); }
  if (o.n) drawObj(o, o.n, M, 0, sh);
}

/* ---------------- turtle roll ----------------
   The funboard is too big to push under. Just before the wave: grip the rails, roll over to the left with the board, hang below it until the wave has passed, then roll on and up again.
   Costs a little ground, much less than doing nothing. r = 0 on top .. 1 hanging underneath, up = seconds since the way up began */
function turtleRoll() {
  if (P.tr || P.sit > .6 || P.stam < .02) { if (P.sit > .6) P.sit = 0; if (P.tr || P.stam < .02) return; } if (depthAt(P.x, P.z) < 1.1) { UI.say("Too shallow to roll", "Hold on and let the foam push you", "bad"); return; }
  P.tr = { t: 0, r: 0, a: 0, up: -1, k: 0, sd: 1 }; P.sit = P.lean = 0; P.leap = -1; P.idle = 0; spend(.015); sfx.splash(.3);
}
function updateTurtle(dt) {
  const T = P.tr; if (!T) return; T.t += dt; T.k = Math.max(0, T.k - dt * .9); const f = P.foam, near = f && f.d > -3 && f.T < 1.5 && f.T > -.6 || P.thr && P.thr.T < 1.2 || foamPull(P.x, P.z, 1) > D.c * .24 * DF().drag;
  if (T.up < 0) { T.a = Math.PI * ss(0, .60, T.t); T.r = ss(.10, .55, T.t); if (T.t > 1.15 && !inp.act && (!near || T.t > 3.6) || P.stam <= 0 && T.t > .8) { T.up = 0; sfx.splash(.3); } } else { T.up += dt; T.a = Math.PI * (1 + ss(0, .85, T.up)); T.r = 1 - ss(.35, .75, T.up); if (T.up > .60 && !T.br) { T.br = 1; sfx.surface(); P.brT = .5; } if (T.up > .95) { P.tr = null; P.v = Math.max(P.v, .8); P.grace = Math.max(P.grace, .2); return; } }
  if (T.r > .6) breath(BREATH.calm, dt); if (Math.random() < dt * (12 + 50 * (T.r > .1 && T.r < .9 ? 1 : 0))) emit(1, [P.x + rnd(-.5, .5), seaY(P.x, P.z) + .04, P.z + rnd(-1, 1)], [rnd(-1, 1), rnd(.6, 1.8), rnd(-1, 1)], rnd(.012, .035), .5, .85); if (cam.under && T.r > .5) foamCloud(dt * (8 + 60 * T.k), .5);
}
/* the foam goes over the bottom of the board. true = it was too much, the board is torn away */
function turtleHit(w, fh, kick, impact) {
  const T = P.tr; T.k = 1; cam.shake = .35 + .35 * kick; sfx.rumble(); spend(.012 * fh); if (Math.random() < ss(1.0, 1.9, kick) * (impact ? 1 : .8)) { washed("Torn out of your hands", "Too big for a turtle roll", w, .8, { lost: true, deep: false, k: .5 }); return true; }
  P.drag = (.7 + 1.9 * kick) * Math.max(.6, DF().drag) * lerp(1, sail(), .6); UI.say("Turtle roll", "Under the wave, board in your hands", "good"); return false;
}
function turtlePose() {
  const T = P.tr, s = Math.sin(P.psi), c = Math.cos(P.psi), y = seaY(P.x, P.z), pt = -.07 * T.r + .10 * T.k * Math.sin(T.t * 11), F = [s * Math.cos(pt), Math.sin(pt), -c * Math.cos(pt)], N0 = V.norm([-s * Math.sin(pt), Math.cos(pt), c * Math.sin(pt)]), wob = T.r * (.05 * Math.sin(T.t * 2.1) + .16 * T.k * Math.sin(T.t * 13)), side = Math.sin(T.a);
  setBoard([P.x, y + lerp(-trimY(), .015, T.r) - .10 * side * side, P.z], F, rotAx(N0, F, T.a + wob)); actor.pose = blendPose(poseProne(0, P.ph), poseTurtle(T.t, T.k), ss(.02, .9, T.r)); actor.shA = 0; actor.shade = 1;
}

/* ---------------- jump off (chicken dive) ----------------
   up on straight arms, shove the board away to one side with both hands, head first into the water on the other side, the legs last. Deeper is safer, the board takes the hit.
   To the left with the left key held, otherwise to the right */
function chickenDive() {
  if (busy() || P.foamW || P.popT >= 0 || P.push > 0 || P.stam < .02 || depthAt(P.x, P.z) < 1.5) return; const M = actor.bodyM, bd = actor.board, pose = actor.pose, s = Math.sin(P.psi), c = Math.cos(P.psi), psi = P.psi, sd = inp.l > inp.r ? -1 : 1; P.sit = 0; P.leap = -1; spend(.02); startSwim("", ""); P.psi = P.ba = psi; P.bx = P.x; P.bz = P.z; Object.assign(P.swim, { t: 1, chick: 1, hold: .7, M0: M, B0: bd, pose0: pose, c: 0, sd, q: [P.x, P.z], s, k0: c }); P.grace = 0; sfx.splash(.15);
}
const CHICK_K = 1.36, CHICK_T = 1.02 / CHICK_K; // quick, or the lip gets her
/* the key poses, m = side of the board seen from her (body space: +x = her left) */
function chickPose(t, m) {
  const b = poseProne(0, 0), K = (o, x) => Object.assign({}, b, { sp: [0, 0, 0] }, o);
  const up = K({ pel: [.05 * m, .24, -.42], che: [.04 * m, .50, .02], head: [.03 * m, .73, .13], look: V.norm([-.35 * m, -.25, 1]), haL: [.21, .08, .20], haR: [-.21, .08, .20], elL: [1, .1, -.6], elR: [-1, .1, -.6], ftL: [.16, .06, -1.24], ftR: [-.16, .06, -1.24], knL: [.1, -1, .2], knR: [-.1, -1, .2] }),
    shove = K({ pel: [.50 * m, .12, -.40], che: [.42 * m, .30, .06], head: [.36 * m, .47, .24], shAx: V.norm([1, .30 * m, .10 * m]), look: V.norm([-.8 * m, -.25, .6]), haL: [(m > 0 ? -.14 : .10 - .24) * m, .17, m > 0 ? .30 : .10], haR: [-.14 * m, .15, m > 0 ? .06 : .32], elL: [.3, .8, -.4], elR: [-.3, .8, -.4], ftL: [.50 * m + .13, -.06, -1.22], ftR: [.50 * m - .13, -.10, -1.18], knL: [.2, -1, .2], knR: [-.2, -1, .2] }),
    pike = K({ pel: [.56 * m, .34, -.10], che: [.55 * m, .06, .26], head: [.55 * m, -.17, .37], shAx: [1, 0, 0], look: [0, -.9, .35], haL: [.55 * m + .10, -.44, .50], haR: [.55 * m - .10, -.44, .50], elL: [.8, .2, .4], elR: [-.8, .2, .4], ftL: [.56 * m + .10, .30, -.98], ftR: [.56 * m - .10, .20, -.94], knL: [.1, -.6, .9], knR: [-.1, -.6, .9], toL: [0, .1, -1], toR: [0, .1, -1] });
  return t < .24 ? [up, 0, t / .24] : t < .50 ? [blendPose(up, shove, ss(.24, .50, t))] : [blendPose(shove, pike, ss(.50, .74, t))];
}
/* runs over the normal swimming picture (F1, pose1) for the first second */
function chickStep(S, y, F1, pose1) {
  const t = S.c * CHICK_K, m = S.sd, s = S.s, c = S.k0, rt = [c * m, s * m], flat = bodyFrame([S.q[0], y, S.q[1]], [s, 0, -c], [0, 1, 0]), k = chickPose(t, m), e = ss(.66, 1.02, t);
  let M = mixM(S.M0, flat, ss(0, .2, t)), p = k.length > 1 ? blendPose(S.pose0, k[0], ss(0, 1, k[2])) : k[0]; if (e > 0) { M = mixM(M, F1, e); p = blendPose(p, pose1, e); } actor.bodyM = M; actor.pose = p;
  const roll = m * (.10 * ss(0, .24, t) * (1 - ss(.24, .34, t)) - .55 * ss(.28, .46, t) * (1 - ss(.55, .95, t))), lift = .10 * ss(.28, .45, t) * (1 - ss(.5, .8, t)), yb = seaY(P.bx, P.bz), bf = bodyFrame([P.bx, yb - .03 + lift, P.bz], [Math.sin(P.ba), 0, -Math.cos(P.ba)], V.norm([-c * roll, 1, -s * roll])); actor.board = S.B0 ? mixM(S.B0, bf, ss(0, .18, t)) : bf;
  const at = (q, f) => t >= q && S.cp < q && f(); at(.30, () => { sfx.splash(.4); const x = P.bx + rt[0] * .3, z = P.bz + rt[1] * .3; for (let i = 0; i < 22; i++) emit(i % 4 ? 1 : 0, [x + s * rnd(-.9, .9), yb + .05, z - c * rnd(-.9, .9)], [rt[0] * rnd(.6, 2.4) + rnd(-.4, .4), rnd(.5, 2), rt[1] * rnd(.6, 2.4) + rnd(-.4, .4)], i % 4 ? rnd(.014, .035) : rnd(.10, .2), .6, .85, i % 4 ? 0 : .5, i % 4 ? 9.8 : 5); });
  at(.62, () => { sfx.splash(.6); sfx.dive(); const x = S.q[0] - rt[0] * .55 + s * .5, z = S.q[1] - rt[1] * .55 - c * .5; for (let i = 0; i < 34; i++) emit(i % 4 ? 1 : 0, [x + rnd(-.22, .22), y + .05, z + rnd(-.22, .22)], [rnd(-1.5, 1.5), rnd(1, 3.4), rnd(-1.5, 1.5)], i % 4 ? rnd(.015, .04) : rnd(.12, .28), rnd(.5, .9), .85, i % 4 ? 0 : .5, i % 4 ? 9.8 : 5); }); S.cp = t;
}
