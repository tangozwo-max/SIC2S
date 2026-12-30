"use strict";
/* student.js - the surf student: yellow 8 ft foam board, yellow rash vest over the wetsuit, a face white with sunscreen.
   Lies flat with the head on the board, loses balance while sitting, throws the board away in front of every wave (it shoots back towards the beach until the 2 m leash is tight),
   and rides straight to the beach in the famous stance, if he does not nose dive first.
   n.st: OUT (paddles out), SIT, TIP (loses balance), DITCH (rolls off and dives), WATER (swims to the board), MOUNT, GO (wants this wave), SURF, FLY (over the nose) */
const FOAMY = mkBoard({ deck: [.98, .80, .07, .7], s1: [.10, .42, .72, .7], s2: [.98, .80, .07, .7], rail: [.90, .68, .04, .7], bot: [.95, .76, .08, .6], len: 2.44, w: .290, th: .100, foam: 1 }), STU_LEASH = 2.0, DECK = .036; // DECK = how much thicker than a normal board
const studentN = N => N < 3 ? 0 : clamp(Math.round(N * .2), 1, 4), isStu = n => !!n.stu;
/* flat like a towel: cheek on the deck, no arch, legs apart */
function poseFlat(pad, ph) {
  const a = poseProne(pad * .9, ph), w = .02 * Math.sin(ph) * pad;
  return Object.assign(a, { pel: [0, .165, -.22], che: [0, .195, .24], shAx: [1, w * 3, 0], sp: [0, .008, 0], head: [.015, .215, .425], look: [.62, -.30, .72], ftL: [.19, .10 + .05 * Math.sin(ph * 1.3) * pad, -1.02], ftR: [-.21, .10 - .05 * Math.sin(ph * 1.3) * pad, -1.0], knL: [.5, -1, 0], knR: [-.5, -1, 0], toL: [.3, -.3, -1], toR: [-.35, -.3, -1] });
}
/* the stance: feet wide, knees in, backside far out, stiff arms, eyes on the board. e = how much he is struggling */
function posePoo(t, e, kind = 3) {
  if (kind < 3) { // from drawings and a photo. 0 = sitting on the toilet, knees apart, one arm pointing ahead. 1 = bent over with the backside up. 2 = half squat, arms hanging
    const w = Math.sin(t * 5.1) * e, v = Math.sin(t * 3.7 + 1) * e, K = [
      { pel: [.11 + .02 * v, .44 + .03 * w, -.21], sp: [-.16 + .10 * v, .97, .05 + .10 * w], hip: [.05, .04 * w, 1], sh: [.12, .12 * w, 1], hd: [-.10, .97, .12], lk: [-.12, -.12, .95], a: [-.05, .06 + .10 * w, .54], b: [.02, -.36 + .05 * v, -.22], eb: [.25, .1, -1], fl: .18, fr: -.62, kl: [-.55, .1, 1], kr: [-.55, .1, -1], tl: [-.90, 0, .42], tr: [-.90, 0, -.42] },
      { pel: [.03 + .03 * v, .70 + .02 * w, -.43], sp: [-.12 + .08 * v, .20 + .08 * w, .97], hip: [1, .05 * w, .25], sh: [1, .10 * w, .18], hd: [0, .45, .85], lk: [-.05, -.35, .93], a: [.12, .10 + .12 * w, .52], b: [-.16, -.44, .14 + .06 * v], eb: [-.6, .2, -.8], fl: .06, fr: -.56, kl: [-.45, .1, .9], kr: [-.45, .1, .9], tl: [-.45, 0, .9], tr: [-.60, 0, .8] },
      { pel: [.17 + .03 * v, .51 + .03 * w, -.22], sp: [-.50 + .08 * v, .84, .16 + .08 * w], hip: [.18, .03 * w, 1], sh: [.25, .10 * w, 1], hd: [-.35, .88, .20], lk: [-.45, -.30, .80], a: [-.18, -.38 + .05 * w, .34], b: [-.12, -.42 - .05 * w, -.30], eb: [.5, 0, -.6], fl: .16, fr: -.60, kl: [-.75, .1, .65], kr: [-.80, .1, -.45], tl: [-.88, 0, .45], tr: [-.95, 0, -.2] }][kind], che = V.mad(K.pel, V.norm(K.sp), .47);
    return { pel: K.pel, hipAx: V.norm(K.hip), che, shAx: V.norm(K.sh), sp: O3, head: V.mad(che, V.norm(K.hd), .19), look: V.norm(K.lk), haL: V.add(che, K.a), haR: V.add(che, K.b), elL: [.3, -1, 0], elR: K.eb, ftL: [.03, .072, K.fl], ftR: [.03, .076, K.fr], knL: K.kl, knR: K.kr, toL: V.norm(K.tl), toR: V.norm(K.tr) };
  }
  const w = Math.sin(t * 5.1) * e, v = Math.sin(t * 3.7 + 1) * e, pel = [.235 + .03 * v, .45 + .035 * w, -.21], che = V.mad(pel, V.norm([-.80 + .10 * v, .62, .10 + .12 * w]), .46);
  return { pel, hipAx: V.norm([.22, .04 * w, 1]), che, shAx: V.norm([.30, .16 * w, 1]), sp: V.mul(V.norm([.7, .6, 0]), .035), head: V.mad(che, V.norm([-.62, .74, .16]), .185), look: V.norm([-.42, -.62, .62]),
    haL: V.add(che, [-.16, .07 + .13 * w, .53]), haR: V.add(che, [-.24, -.10 - .14 * w, -.47]), elL: [.2, -1, .1], elR: [.4, -1, -.1], ftL: [.02, .072, .10], ftR: [.03, .076, -.53], knL: [-1, .15, -.55], knR: [-1, .15, .50], toL: V.norm([-.80, 0, .55]), toR: V.norm([-.95, 0, -.25]) };
}
const poseUnder = t => Object.assign(poseProne(0, 0), { che: [0, .20, .24], sp: O3, head: [0, .22, .42], look: [0, .05, 1], haL: [.07, .20, .86], haR: [-.07, .20, .86], elL: [1, 0, 0], elR: [-1, 0, 0], ftL: [.09, .10 + .10 * Math.sin(t * 9), -1.06], ftR: [-.09, .10 - .10 * Math.sin(t * 9), -1.06] });

let stuPair = false; // two of them stick together
function makeStudent(k) {
  const bud = k === 1 && stuPair ? crowd.find(n => n.i === 100) : null, co = crowd.find(n => n.coach) || null, sitter = !!co && k < 3 || k % 4 === 0 || !!bud, x = co && k < 3 ? co.x + [-2.9, 2.8, 5.6][k] : bud ? bud.home.x + 2.7 : sitter ? peakX() + D.dir * rnd(13, 17) : peakX() + D.dir * ([2, -16, 16, -32][k % 4] + rnd(-4, 4));
  const wz = z => SPOTS[D.si].run ? Math.min(z + LINEUP_Z + 168, coast(x) - 18) : Math.min(-26, z * LINEUP_Z / -168); // at The Point the shallow water is further out
  const me = { i: 100 + k * 3, dir: D.dir, stu: 1, bud, wr: rnd(25, 60), look: 7 + k % 2, sty: STYLES[0], ag: 0, brd: FOAMY, sitter, home: { x, z: co && k < 3 ? co.z + [.6, -.5, .8][k] : bud ? bud.home.z + .3 : sitter ? LINEUP_Z - rnd(5, 9) : wz(rnd(-116, -80)) }, x, z: sitter ? LINEUP_Z - 6 : wz([-62, -40, -90, -56][k % 4] - rnd(0, 10)), st: sitter ? "SIT" : "OUT", psi: 0, v: .6, ph: rnd(6), sit: 0, t: rnd(4), sp: rnd(.95, 1.3), dv: -1, ld: -1, hs: -1, under: 0, fr: k, tip: rnd(50, 160), wait: rnd(4, 12), side: k % 2 ? 1 : -1, vao: Object.assign(makeVAO(new Float32Array(15000 * 10), [3, 3, 4], gl.DYNAMIC_DRAW), { n: 0 }) };
  if (bud) bud.bud = me; return me;
}
const near = (n, r = 9) => { const d = Math.hypot(n.x - actor.pos[0], n.z - actor.pos[2]); return 1 / (1 + d * d / (r * r)); };
function stuSplash(n, k, x = n.x, z = n.z) { const y = seaY(x, z); if (near(n) > .03) sfx.splash(k * near(n)); for (let i = 0; i < 34 * k; i++) emit(i % 3 ? 1 : 0, [x + rnd(-.3, .3), y, z + rnd(-.3, .3)], [rnd(-1.6, 1.6), rnd(1, 4) * Math.sqrt(k + .2), rnd(-1.4, 1.6)], i % 3 ? rnd(.015, .04) : rnd(.12, .32), rnd(.5, .9), .8, .5, i % 3 ? 9.8 : 4); }
/* the white water at a place: f = metres in front of it (negative = inside), c = section */
function foamAt(x, z) { let best = null; for (const w of waves) { const c = section(w, x); if (c.b < .4 && c.a < .55 || c.H < .35) continue; const f = z - foamFront(w, x); if (f > -5.5 && (!best || f < best.f)) best = { w, f, c }; } return best; }
/* seconds until the next wave that scares him */
function stuDanger(n) { let T = 99, W = null; for (const w of waves) { const c = section(w, n.x), s = n.z - 1.1 - crestZ(w, n.x); if (c.H < .45) continue; const f = c.b > .4 || c.a > .5 ? n.z - 1.1 - foamFront(w, n.x) : c.st > .55 ? s : 99; if (f > -.6 && f / (D.c + n.v) < T) { T = f / (D.c + n.v); W = w; } } return { T, w: W }; }
/* board free in the water, tied to his ankle: white water shoots it to the beach until the leash is tight, then it drags him along */
function freeBoard(n) { if (n.bd) return; const p = n.B ? [n.B[12], n.B[13], n.B[14]] : [n.x, 0, n.z]; n.bd = { x: p[0], z: p[2], y: p[1], vx: 0, vz: 0, psi: n.psi, r: 0, t: 0, hop: 0 }; }
function moveBoard(n, dt) {
  const b = n.bd; b.t += dt; const f = foamAt(b.x, b.z), hit = f && f.f < .5; b.vz = damp(b.vz, hit ? D.c * 1.15 : 0, hit ? 9 : 1.6, dt); b.vx = damp(b.vx, 0, 2, dt); b.x += b.vx * dt; b.z += b.vz * dt; const L = STU_LEASH + 1.2, dx = b.x - n.x, dz = b.z - n.z, d = Math.hypot(dx, dz) || 1;
  if (d > L) { const o = d - L, ux = dx / d, uz = dz / d; n.x += ux * o * .55; n.z += uz * o * .55; b.x -= ux * o * .45; b.z -= uz * o * .45; const vr = b.vx * ux + b.vz * uz; if (vr > 0) { b.vx -= ux * vr * .6; b.vz -= uz * vr * .6; } }
  b.sp = Math.hypot(b.vx, b.vz); if (d > 1.1 && b.sp > .6) b.psi = wrapPi(b.psi + clamp(wrapPi(Math.atan2(dx, -dz) - b.psi) * 6, -9, 9) * dt); // the tail is tied to him, so the nose swings away to the beach
  b.hop = damp(b.hop, hit ? .06 + .12 * Math.sin(b.t * 11) : 0, 7, dt); b.r = damp(b.r, hit ? Math.sin(b.t * 6.3 + n.i) * .9 : 0, 6, dt); const p = hit ? .38 * Math.sin(b.t * 8) : 0, s = Math.sin(b.psi), c = Math.cos(b.psi), F = [s * Math.cos(p), Math.sin(p), -c * Math.cos(p)], X0 = [c, 0, s], N0 = V.cross(F, X0), N = V.norm(V.add(V.mul(N0[1] < 0 ? V.mul(N0, -1) : N0, Math.cos(b.r)), V.mul(X0, Math.sin(b.r)))), X = V.norm(V.cross(N, F));
  b.y = damp(b.y, seaY(b.x, b.z) - .03 + b.hop, 14, dt); b.F = F; n.B = M4.basis(X, V.cross(F, X), F, [b.x, b.y, b.z]);
  // does it hit you?
  if (b.sp > 1.7 && b.t > .15 && !(n.hitT > G.t) && !G.auto) {
    const seg = (x, z) => { const k = clamp((x - b.x) * F[0] + (z - b.z) * F[2], -1.2, 1.2); return Math.hypot(x - b.x - F[0] * k, z - b.z - F[2] * k); };
    if (G.state === "PADDLE" && !P.wm && !P.under && P.grace <= 0 && !(P.swim && (P.swim.dep > .3 || P.swim.chick && P.swim.t > 1.22)) && !(P.dive >= 0 && diveKey(P.dive, P.dq).depth > .55)) { if (Math.min(seg(P.x, P.z), seg(P.x + Math.sin(P.psi) * .7, P.z - Math.cos(P.psi) * .7)) < .62) { n.hitT = G.t + 12; const w = f ? f.w : waves.slice().sort((p, q) => Math.abs(crestZ(p, P.x) - P.z) - Math.abs(crestZ(q, P.x) - P.z))[0]; spend(.12); sfx.wipe(); cam.shake = 1.2; P.hit = w; if (P.swim || !w) UI.say("Hit by a board", "Never paddle out behind a beginner", "bad"); else washed("Hit by a board", "Never paddle out behind a beginner", w, .75, { lost: Math.random() < .5, deep: false }); setTimeout(() => { if (crowd.includes(n)) yell(n, "sorry"); }, 4200); } }
    else if (G.state === "RIDE" && R && !R.air && R.t > 1.2 && Math.abs(actor.pos[1] - b.y) < .9 && seg(actor.pos[0], actor.pos[2]) < .7) { n.hitT = G.t + 12; wipe("Collision", "A loose board of a beginner"); setTimeout(() => { if (crowd.includes(n)) yell(n, "sorry"); }, 4200); }
  }
}
const rides = (w, x) => { const c = section(w, x); return c.H > .55 && (c.b > .4 || c.st > .6); }; // white water or a steep wall at his place
/* the wave gets him: board gone, a few turns under water. duck = the board was pushed down and jumps out */
function stuEaten(n, w, duck) { if (n.tk2 && n.tk2 !== CHAT) endTalk(n.tk2); stuSplash(n, 1.2); n.ate = (n.ate || 0) + 1; freeBoard(n); n.bd.t = 0; n.bd.vz = D.c * (duck ? 1.25 : 1.0); n.bd.hop = duck ? .9 : .35; n.sit = 0; n.pad = 0; n.v = 0; n.dep = .8; n.w0 = w; n.under = 1; n.want = null; if (Math.random() < .4) crowdLaugh(n); stuSpot(n, Math.random() < .45); stuGo(n, "WATER"); }
/* where he (and his friend) wait: next to the others, or right where the waves break */
function stuSpot(n, wrong) { if (!n.sitter) return; const co = crowd.find(q => q.coach), sl = (n.i - 100) / 3; const h = co && !wrong ? { x: co.home.x + ([-2.9, 2.8, 5.6][sl] || 0), z: co.home.z + rnd(-.5, .8) } : { x: peakX() + D.dir * (wrong ? rnd(-20, 6) : rnd(13, 17)), z: wrong ? LINEUP_Z + rnd(9, 24) : LINEUP_Z - rnd(5, 9) }; n.home = h; n.wr = wrong ? rnd(30, 60) : rnd(25, 60); n.wrong = wrong; if (n.bud) { n.bud.home = { x: h.x + (n.bud.x > n.x ? 2.7 : -2.7), z: h.z + .3 }; n.bud.wr = n.wr + 60; n.bud.wrong = wrong; if (n.bud.st === "SIT") { n.bud.drift = 1; stuGo(n.bud, "OUT"); } } }
function stuGo(n, st) { n.st = st; n.t = 0; }
/* you ran into him */
/* flat on the board, arms locked round the rails, shoulders up to the ears, head up and staring down the wave */
function posePanic(t) { const s = .008 * Math.sin(t * 40), p = poseFlat(0, 0); return Object.assign({}, p, { che: [0, .30 + s, .16], sp: [0, -.02, 0], head: [0, .47 + s, .34], look: [0, -.30, 1], haL: [.285, .03, .30], haR: [-.285, .03, .30], elL: [1, .5, -.5], elR: [-1, .5, -.5], ftL: [.24, .11 + s, -1.05], ftR: [-.24, .11 - s, -1.05] }); }
/* ---------------- the coach ----------------
   When there are two or more students there is often a coach: red lycra, cap, small narrow board. Sits between his students in the line-up, never takes a wave himself, shouts when one of them paddles for a wave and suffers when it goes wrong.
   co_chat = he explains something, his students listen. co_go1, co_go2 = he cheers on a student who paddles for a wave, it breaks off when the student falls. In Beginner you are one of his students too */
const COACH = { go: [["co_go1", [[0, "Paddle! Yes, yes!"], [4.4, "Yeah!"]]], ["co_go2", [[0, "Go! Go!"], [2.2, "Yes! Stand up!"], [3.6, "Go, go, go!"]]]], no: ["Oh no…", "Oh, not again!"] }, YOU = { me: 1, get pos() { return actor.pos; }, get st() { return G.state; } };
function makeCoach() { const x = peakX() + D.dir * rnd(14, 17), z = LINEUP_Z - rnd(6, 9); return { i: 91, dir: D.dir, coach: 1, look: 9, sty: STYLES[2], ag: 0, brd: MYBOARDS.expert.mesh, home: { x, z }, x, z, st: "SIT", psi: 0, v: 0, ph: rnd(6), sit: 1, t: rnd(4), sp: 2.4, dv: -1, ld: -1, hs: -1, under: 0, fr: 3, say: 0, sad: 0, go: 0, kn: Math.floor(rnd(0, 2)), km: 0, lA: 0, lesT: rnd(6, 14), vao: Object.assign(makeVAO(new Float32Array(15000 * 10), [3, 3, 4], gl.DYNAMIC_DRAW), { n: 0 }) }; }
const coachVol = (c, v, r) => { const d = Math.hypot(c.x - actor.pos[0], c.z - actor.pos[2]); return [d > 75 ? 0 : v / (1 + Math.pow(d / r, 2)), panOf(c.pos), clamp(d / 90, 0, 1)]; }, coachNear = c => Math.hypot(c.x - actor.pos[0], c.z - actor.pos[2]) < 60 && c.under < .3;
function coachNo(c) { if (coachNear(c)) UI.speak(COACH.no[c.km++ % COACH.no.length], c); }
function coachHush(c) { for (const k of [c.cl, c.les]) if (k && k.src) k.src.stop(); if (c.les) { c.lesT = rnd(12, 28); c.li = Math.max(0, c.les.i); } c.cl = c.les = null; }
function coachCheer(c, s) { coachHush(c); const [n, txt] = COACH.go[c.kn++ % 2]; c.at = s; c.cl = { s, t: 0, len: VOICES[n].s, txt, i: 0, src: oTalk(n, 0, VOICES[n].s) }; }
/* he explains something: he looks at one student after the other, they look at him */
function coachLesson(c, dt) {
  const L = crowd.filter(s => s.stu && s.st === "SIT" && s.sit > .9 && s.pos && Math.hypot(s.x - c.x, s.z - c.z) < 9), ok = calm(c) && c.sit > .95 && L.length; let k = c.les;
  if (!k) { c.lesT -= dt; if (c.lesT <= 0 && ok && setIn(c) > 4 && !CHAT && !TALKS.length && !c.cl && c.sad <= 0 && coachNear(c)) { const V0 = VOICES.co_chat, t0 = c.li ? V0.g[c.li % V0.g.length][0] - .05 : 0; /* goes on where he was interrupted */ k = c.les = { t: t0, i: -1, src: oTalk("co_chat", t0, V0.s - t0) }; talkT = Math.max(talkT, 26); } else return null; }
  k.t += dt; if (!ok || CHAT) k.bye = 1; const g = VOICES.co_chat.g; let on = 0; for (let i = 0; i < g.length; i++) if (k.t >= g[i][0] && k.t < g[i][0] + g[i][1]) { on = 1; if (k.i !== i) { if (k.bye && k.i >= 0) { k.i = i; coachHush(c); return null; } k.i = i; k.to = L[i % L.length]; c.tkP = i % 2; } } // interrupted: he finishes the sentence
  if (k.t > VOICES.co_chat.s || !L.length && k.bye) { coachHush(c); c.li = 0; c.lesT = rnd(50, 95); return null; }
  if (k.src) k.src.set(...coachVol(c, .75, 8)); for (const s of L) { s.hear = c; s.wait = Math.max(s.wait, 1.5); s.tip = Math.max(s.tip, 2); } return { on, to: k.to && k.to.pos ? k.to : L[0] };
}
function updateCoach(c, dt) {
  c.say -= dt; c.sad = Math.max(0, c.sad - dt); let pad = null, start = null; for (const s of crowd) { if (!s.stu || Math.abs(s.x - c.x) > 45) continue; const was = s.cs; s.cs = s.st; if (s.st === "GO" && s.want && (s.z - crestZ(s.want, s.x)) / D.c < 2.8 || s.st === "SURF" && s.t < 1) { pad = s; if (s.chW !== s.want) { s.chW = s.want; start = s; } } if (was !== s.st && (s.st === "FLY" || s.st === "TIP" || s.st === "WATER" && was !== "FLY" && was !== "DITCH" && was !== "MOUNT")) { if (c.cl && c.cl.s === s) { c.cl.src && c.cl.src.stop(); c.cl = null; } if (!c.cl && !c.les) { c.oh = s; c.ohT = .7; } } } // what are they doing?
  if (!G.real && !G.auto) { if (R && c.rd !== R) { c.rd = R; if (Math.abs(R.x - c.x) < 45) start = YOU; } if (c.cl && c.cl.s === YOU && (G.state === "WIPE" || G.state === "BAIL")) { c.cl.src && c.cl.src.stop(); c.cl = null; c.oh = YOU; c.ohT = .5; } }
  if (start && !c.cl && c.sad <= 0 && coachNear(c)) coachCheer(c, start);
  if (c.cl) { const k = c.cl; k.t += dt; while (k.i < k.txt.length && k.t >= k.txt[k.i][0]) { if (coachNear(c)) UI.speak(k.txt[k.i][1], c); k.i++; } if (k.src) k.src.set(...coachVol(c, 1, 13)); if (k.t > k.len || c.under > .4 || !k.s.me && !crowd.includes(k.s)) { if (k.t <= k.len && k.src) k.src.stop(); c.cl = null; } else if (k.s.pos) pad = k.s; }
  if (c.cl) c.ohT = c.ohs = 0; if (c.ohT > 0 && (c.ohT -= dt) <= 0) { c.sad = 3.4; c.say = 1.9; c.km = 0; coachNo(c); c.at = c.oh; c.ohs = 1; } else if (c.ohs && c.say <= 0) { c.ohs = 0; c.say = 2; coachNo(c); } else if (pad && c.sad <= 0) c.at = pad;
  const les = coachLesson(c, dt); c.lA = damp(c.lA, les && les.on ? 1 : 0, 6, dt);
  c.go = damp(c.go, pad && c.sad <= 0 ? 1 : 0, 5, dt); if (!c.pose || !c.X || c.sit < .9 || c.ld >= 0 || c.dv >= 0) return; const up = [c.X[1], c.Y[1], c.Z[1]], C = c.pose.che, t = c.t; let p = c.pose;
  if (c.at && c.at.pos && (pad || c.sad > 0)) p = glance(c, p, 1, [c.at.pos[0], c.at.pos[1] + .3, c.at.pos[2]]);
  if (les && les.to && c.go < .3) { const o = c.tk2; c.tk2 = { a: c, b: les.to }; c.tkA = c.lA; p = talkPose(c, p); c.tk2 = o; }
  if (c.go > .02) p = blendPose(p, Object.assign({}, p, { haR: V.add(C, V.add([-.22, 0, .42 + .12 * Math.sin(t * 11)], V.mul(up, .22 + .16 * Math.sin(t * 11)))), elR: [-1, -.4, -.2], haL: V.add(C, V.add([.10, 0, .24], V.mul(up, .20))), elL: [1, -.6, 0] }), c.go); // waves them on, one hand at the mouth
  const q = ss(0, .5, c.sad) * ss(3.4, 2.9, c.sad); if (q > .01) { const l = V.norm(V.add(V.mul(up, -.55), [.25 * Math.sin(t * 5), 0, .8])); p = blendPose(p, Object.assign({}, p, { head: V.add(p.head, V.add([0, 0, .04], V.mul(up, -.03))), look: l, haR: V.add(p.head, V.add([-.05, 0, .16], V.mul(up, -.02))), elR: [-.6, -1, .2] }), q); } // hand to the face, shakes his head
  c.pose = p;
}
function studentHit(n) { stuSplash(n, 1); freeBoard(n); n.bd.vz = 3; n.under = 1; stuGo(n, "WATER"); n.dep = 1; setTimeout(() => { if (crowd.includes(n)) yell(n, "sorry"); }, 3800); }
/* put him on his board: pos = board, body a little higher because the board is thick */
function onBoard(n, pos, F, N, pose) { setCrowd(n, pos, F, N, pose); n.M = M4.basis(n.X, n.Y, n.Z, V.mad(pos, n.Y, DECK)); }

function updateStudent(n, dt) {
  if (n.gl > 0) n.gl -= dt; if (n.chr > 0) n.chr -= dt; if (n.hs >= 0) { n.hs += dt; if (n.hs > 2.8) n.hs = -1; } n.tkA = damp(n.tkA || 0, n.tkE && n.tk2 ? 1 : 0, 6, dt); n.tkE = 0; n.w = null; n.riv = null; n.mad = 0; n.dv = n.ld = -1;
  const s = Math.sin(n.psi), c = Math.cos(n.psi), dep = depthAt(n.x, n.z);
  if (n.sitter && n.st === "OUT" && n.z > n.home.z + 22 && n.pos) { const d = V.sub(n.pos, cam.eye), L = V.len(d); if (L > 75 || -V.dot(d, cam.Z) < -3) { n.x = n.home.x; n.z = n.home.z; n.v = 0; n.psi = 0; n.sit = 1; n.tip = rnd(60, 160); n.wait = rnd(8, 18); stuGo(n, "SIT"); return; } } // nobody looks: back in the line-up, it would take him half an hour
  if (n.bd && n.st !== "MOUNT") moveBoard(n, dt);
  if (n.st === "OUT" || n.st === "SIT" || n.st === "GO") {
    const dg = stuDanger(n), go = n.st === "GO"; let tx = 0, sp = 0, turn = .9;
    const hf = foamAt(n.x, n.z); if (!go && hf && hf.f < .35 && hf.f > -1.2) { stuEaten(n, hf.w); return; }
    if (!go && dg.T < (n.st === "SIT" ? 1.5 : 1.25) && dep > .9 && !(n.want === dg.w) && n.brv !== dg.w) { // what now? Tries to duck dive, throws the board away, or just stares at it
      const r = Math.random(), sit = n.sit > .4; if (!sit && r < .48) { n.brv = dg.w; stuGo(n, "DUCK"); return; } if (r > (sit ? .50 : .80)) { n.brv = dg.w; n.sit = Math.min(n.sit, .99); return; } n.side = -n.side; n.w0 = dg.w; freeBoard(n); n.bd.t = 0; stuSplash(n, .35); n.p0 = [n.x, n.z]; stuGo(n, "DITCH"); return; }
    if (n.st === "OUT" && n.z < -64 && n.t > .2) for (const w of waves) { const t = (n.z - crestZ(w, n.x)) / D.c; if (t > (Math.cos(n.psi) < 0 ? 1.3 : 2.8) && t < 5.5 && n.ask !== w && rides(w, n.x)) { n.ask = w; if (Math.random() < (Math.cos(n.psi) < 0 ? .8 : .4)) { n.want = w; stuGo(n, "GO"); return; } } } // tired of paddling out: takes the next one from here
    if (n.st === "OUT") { const dx = n.home.x - n.x, dz = n.z - n.home.z; tx = clamp(Math.atan2(dx, Math.max(dz, 4)), -.6, .6) + .30 * Math.sin(n.t * .55 + n.i); sp = n.sp * (.8 + .3 * Math.sin(n.t * .7)); if (n.drift && Math.hypot(dx, dz) < 25 + 10) tx = Math.atan2(dx, dz); /* over to another spot, also towards the beach */ if (n.drift ? Math.hypot(dx, dz) < 1.8 || n.t > 45 : dz < 1.5) { n.drift = 0; stuGo(n, "SIT"); n.tip = rnd(60, 160); n.wait = rnd(5, 14); } }
    else if (n.st === "SIT") { // waits for a wave and has trouble just sitting there
      tx = .5 * Math.sin(n.t * .2 + n.i); n.tip -= dt * (n.sit > .95 ? 1 : 0); n.wait -= dt; n.wr -= dt; if (n.sitter && n.wr <= 0 && !n.tk2) { stuSpot(n, !n.wrong); n.drift = 1; stuGo(n, "OUT"); return; } if (n.tk2) { n.tip = Math.max(n.tip, 3); n.wait = Math.max(n.wait, 2); } if (n.tip <= 0) { n.side = Math.random() < .5 ? 1 : -1; stuGo(n, "TIP"); return; }
      if (n.wait <= 0 && n.sit > .9) for (const w of waves) { const e = foamAt(n.x, n.z), t = (n.z - crestZ(w, n.x)) / D.c; if (t > 2.6 && t < 6.5 && rides(w, n.x) && (!e || e.w !== w)) { n.want = w; stuGo(n, "GO"); return; } }
    } else { // turns round much too late and paddles like mad
      tx = Math.PI; turn = 2.1; const w = n.want; if (!w || !waves.includes(w)) { n.want = null; stuGo(n, "OUT"); return; } const q = section(w, n.x), d = n.z - crestZ(w, n.x), f = foamAt(n.x, n.z); sp = d / D.c < 3 ? 1.7 : .4;
      if (f && f.w === w && f.f < .4) { if (Math.cos(n.psi) < -.5) stuSurf(n, w, false); else { n.want = null; freeBoard(n); n.bd.t = 0; n.w0 = w; stuGo(n, "DITCH"); } return; }
      if (d < faceW(q) * .62 && d > 0) { if (q.st > .55 && Math.cos(n.psi) < -.5 && n.v > .9) { stuSurf(n, w, true); return; } } if (d < -1.5) { n.want = null; stuGo(n, "OUT"); n.wait = 3; return; } // it rolled through under him
    }
    { const m = Math.min(turn, 1.35); n.om = damp(n.om || 0, clamp(wrapPi(tx - n.psi) * 1.5, -m, m), 4.5, dt); n.psi = wrapPi(n.psi + n.om * dt); } n.v = damp(n.v, sp, 1.4, dt); n.x += Math.sin(n.psi) * n.v * dt; n.z -= Math.cos(n.psi) * n.v * dt; n.sit = clamp(n.sit + (n.st === "SIT" && n.t > .4 ? 1 / 2.4 : -1.1) * dt, 0, 1); n.pad = damp(n.pad || 0, sp > .3 && n.sit < .1 ? 1 : 0, 5, dt); n.ph += dt * (go ? 7.5 : 3.4) * n.pad;
    if (G.state === "PADDLE") { const dx = n.x - P.x, dz = n.z - P.z, d = Math.hypot(dx, dz) || 1; if (d < 1.7) { n.x += dx / d * (1.7 - d) * Math.min(1, dt * 4); n.z += dz / d * (1.7 - d) * Math.min(1, dt * 4); } }
    stuFloat(n, .06 * (1 - n.sit), .09 * Math.sin(n.t * 2.1) * (1 - .55 * n.sit), dt); return;
  }
  if (n.st === "DUCK") { // tries to duck dive: arms straight, foot on the tail, but there is far too much foam in this board. Only the nose goes under, the tail sticks out of the water
    const u = ss(0, .45, n.t), f = foamAt(n.x, n.z); if (f && f.f < .45) { n.duckN = (n.duckN || 0) + 1; stuEaten(n, f.w, 1); return; } if (n.t > 2.4) { stuGo(n, "OUT"); return; }
    const bob = .05 * Math.sin(n.t * 9), pt = -(.40 + bob) * u, y = seaY(n.x, n.z), F = [s * Math.cos(pt), Math.sin(pt), -c * Math.cos(pt)], up = [-s * Math.sin(pt), Math.cos(pt), c * Math.sin(pt)], rl = .10 * Math.sin(n.t * 6 + n.i) * u, N = V.norm(V.add(V.mul(up, Math.cos(rl)), V.mul(V.cross(up, F), Math.sin(rl)))), q = poseCobra(1, n.t), p = Object.assign({}, q, { ftR: V.add(q.ftR, [0, .24 * u, .04]), look: [0, -.5, .85] }); n.v = damp(n.v, .3, 2, dt); n.z -= c * n.v * dt; n.sit = 0; n.under = 0; onBoard(n, [n.x, y + .02 + .10 * u + .4 * bob * u, n.z], F, N, blendPose(poseFlat(0, 0), p, u)); if (u < 1 && Math.random() < dt * 30) emit(0, [n.x + s, y, n.z - c], [rnd(-.8, .8), rnd(.4, 1.4), rnd(-.8, .8)], rnd(.08, .2), .5, .6, .5, 5); return;
  }
  if (n.st === "TIP") { // arms fly up, the board rolls, and in he goes
    const u = n.t / 1.05; n.sit = 1; stuFloat(n, 0, n.side * (1.25 * u * u + .10 * Math.sin(n.t * 14) * (1 - u)), dt, u); if (u >= 1) { freeBoard(n); n.bd.t = 0; n.bd.vx = -n.side * c * .7; n.bd.vz = -n.side * s * .7; n.x += n.side * c * .55; n.z += n.side * s * .55; stuSplash(n, .8); n.dep = .5; n.sit = 0; stuGo(n, "WATER"); } return;
  }
  if (n.st === "DITCH") { // rolls off sideways and dives. The board is on its own now
    const t = n.t, u = ss(0, .5, t), f = foamAt(n.x, n.z), gone = t > 1.4 && !(f && f.f < 1.5 && f.f > -4.5) || t > 4, out = n.up = gone || n.up && t > .1 ? (n.up || 0) + dt : 0, sea = seaY(n.x, n.z); n.dep = lerp(.05, 1.35, ss(.35, 1.2, t)) * (1 - ss(0, .9, out)); n.dep = Math.min(n.dep, Math.max(.3, dep - .35)); n.x += s * .7 * dt * ss(.4, .8, t); n.z -= c * .7 * dt * ss(.4, .8, t); if (f && f.f < .5) n.z += D.c * .10 * dt;
    const pt = -.75 * ss(.3, .6, t) * ss(1.3, .8, t) + .7 * ss(0, .3, out) * ss(.95, .6, out), F = [s * Math.cos(pt), Math.sin(pt), -c * Math.cos(pt)], up = [-s * Math.sin(pt), Math.cos(pt), c * Math.sin(pt)], X0 = V.cross(up, F), a = n.side * Math.PI * 2 * ss(0, .75, t), N = V.norm(V.add(V.mul(up, Math.cos(a)), V.mul(X0, Math.sin(a)))), B = n.B; setCrowd(n, [n.x + n.side * c * .62 * u, sea - .12 - n.dep, n.z + n.side * s * .62 * u], F, N, blendPose(poseFlat(0, 0), poseUnder(t), ss(.25, .6, t))); n.B = B; n.under = n.dep;
    if (out > .9) { n.x += n.side * c * .62; n.z += n.side * s * .62; n.up = 0; n.dep = .1; stuGo(n, "WATER"); stuSplash(n, .3); } return;
  }
  if (n.st === "FLY") { // over the nose
    n.fv[1] -= 9.8 * dt; n.fp = V.mad(n.fp, n.fv, dt); n.x = n.fp[0]; n.z = n.fp[2]; const a = 1.0 + n.t * 5.2, F = [0, -Math.sin(a), Math.cos(a)], N = [0, Math.cos(a), Math.sin(a)], B = n.B; setCrowd(n, n.fp, F, N, poseTumble(n.t * 2 + n.i)); n.B = B; n.under = 0; if (n.t > .25 && n.fp[1] < seaY(n.x, n.z)) { n.pan = 0; stuSplash(n, 1); n.dep = 1.1; stuGo(n, "WATER"); } return;
  }
  if (n.st === "WATER") {
    const f = foamAt(n.x, n.z), inF = f && f.f < .4 && f.f > -4; if (inF) { n.dep = damp(n.dep, 1.0, 3, dt); n.z += D.c * .35 * dt; n.t = Math.min(n.t, .9); } else n.dep = damp(n.dep, 0, 2.2, dt); n.dep = Math.min(n.dep, Math.max(0, dep - 1.1)); n.under = n.dep;
    const b = n.bd, dx = b.x - n.x, dz = b.z - n.z, d = Math.hypot(dx, dz) || 1; if (n.t > .8 && !inF) { const v = 1.2 * dt; if (d > .55) { n.x += dx / d * v; n.z += dz / d * v; b.x -= dx / d * v * .5; b.z -= dz / d * v * .5; } else if (b.sp < 1) { n.mx = n.x; n.mz = n.z; n.my = n.pos[1]; n.M0 = n.M; n.psi = b.psi; stuGo(n, "MOUNT"); return; } }
    const h = Math.atan2(dx, -dz), F = [Math.sin(h), 0, -Math.cos(h)], B = n.B; setCrowd(n, [n.x, seaY(n.x, n.z) + .14 - n.dep, n.z], F, [0, 1, 0], n.dep > .5 ? poseTumble(n.t * 1.2 + n.i) : poseTread(n.t + n.i)); n.B = B; return;
  }
  if (n.st === "MOUNT") { // belly first, second attempt usually works
    const u = clamp(n.t / 1.7, 0, 1), b = n.bd, k = ss(.12, .62, u) - .30 * gau(u - .42, .07), e = clamp(k, 0, 1); n.x = b.x; n.z = b.z; n.under = 0; n.sit = 0; n.v = 0; n.pad = 0; const y = seaY(b.x, b.z), rl = .35 * Math.sin(u * 14) * (1 - u), S = Math.sin(n.psi), C = Math.cos(n.psi), F = [S, .03, -C], N = V.norm([C * rl, 1, S * rl]); onBoard(n, [b.x, y - .05 * e, b.z], F, N, blendPose(poseTread(n.t), poseFlat(.35 * (1 - u), n.t * 9), e)); const p1 = [n.M[12], n.M[13], n.M[14]], p = V.lerp([n.mx, y + .05, n.mz], p1, e); n.M = n.M.slice(); n.M[12] = p[0]; n.M[13] = p[1] + .18 * Math.sin(Math.PI * e); n.M[14] = p[2]; n.pos = [b.x, y, b.z];
    const dg = stuDanger(n); if (dg.T < .9 && u < .8) { n.dep = .3; stuGo(n, "WATER"); return; } if (u >= 1) { n.bd = null; n.want = null; stuGo(n, "OUT"); } return;
  }
  if (n.st === "SURF") {
    const w = n.want; if (!w || !waves.includes(w)) { n.want = null; stuGo(n, "OUT"); n.psi = Math.PI; return; } const q = section(w, n.x), fw = faceW(q), ff = foamFront(w, n.x), white = q.b > .4; n.psi = wrapPi(n.psi + clamp(wrapPi(Math.PI - n.psi) * 2, -2, 2) * dt); n.sit = 0; n.under = 0;
    n.m -= (n.m > -.35 ? 1.05 : 0) * dt; const zf = crestZ(w, n.x) + (1 - n.m) * fw; n.z = damp(n.z, white ? Math.max(zf, ff + .15) : zf, 16, dt); if (n.z < zf - 1.5) n.z = zf - 1.5; const qf = n.z - crestZ(w, n.x), y = Math.max(faceY(q, qf), seaY(n.x, n.z)), sl = Math.atan2(faceY(q, qf - .7) - faceY(q, qf + .7), 1.4);
    if (n.pan === 1 && white && n.t < n.tp && n.t < .3) { n.pan = 0; n.dive = false; n.green = false; }
    if (n.pan === 1 && (white || q.a > .45)) n.tp = Math.min(n.tp, Math.max(.35, n.t)); // the lip has him
    if (n.pan) { // panic: does not stand up, does not steer, only clamps on to the rails with a scared face, until the lip takes board and all over the falls
      n.m = Math.max(n.m, .62); const u = Math.max(0, n.t - n.tp), pt = -sl * .55 - 1.55 * ss(0, .42, u), sh = .05 * Math.sin(n.t * 31), rl = .10 * Math.sin(n.t * 5) + sh * .5, F = [0, Math.sin(pt), Math.cos(pt)], N = V.norm([Math.sin(rl), Math.cos(pt) * Math.cos(rl), -Math.sin(pt) * Math.cos(rl)]); if (u > 0) { n.pz = (n.pz || 0) + (1.2 + 3.2 * u) * dt; n.py = (n.py || 0) - 9.8 * u * dt; } else n.pz = n.py = 0; n.pyy = (n.pyy || 0); if (u <= 0) n.pyy = 0; else n.pyy += n.py * dt;
      const zz = n.z + n.pz, yy = Math.max(y + .06 + n.pyy, seaY(n.x, zz) - .1); onBoard(n, [n.x, yy, zz], F, N, posePanic(n.t)); if (u > 0 && Math.random() < dt * 60) emit(0, [n.x + rnd(-.5, .5), yy, zz - .6], [rnd(-1, 1), rnd(0, 1.5), D.c], rnd(.12, .3), .6, .7, .5, 6);
      if (u > .58) { n.pan = 2; stuSplash(n, 1, n.x, zz); n.z = zz; freeBoard(n); n.bd.t = 0; n.bd.vz = D.c * .5; n.bd.hop = .8; n.bd.psi = Math.PI; n.fp = [n.x, yy + .3, zz + .3]; n.fv = [rnd(-.6, .6), .6, D.c + 1.4]; n.want = null; if (n.dist() < 45) crowdLaugh(n); stuGo(n, "FLY"); } return;
    }
    if (n.green && n.dive && n.m < .22) { // the nose digs in
      n.nd = (n.nd || 0) + dt; const pt = -sl * .8 - 1.15 * ss(0, .32, n.nd), F = [0, Math.sin(pt), Math.cos(pt)], N = [0, Math.cos(pt), -Math.sin(pt)]; onBoard(n, [n.x, y + .10 - .1 * n.nd, n.z], F, N, blendPose(n.pose, poseTumble(1), ss(.1, .4, n.nd) * .5)); if (n.nd < dt * 1.5) stuSplash(n, .7, n.x, n.z + 1.1); if (n.nd > .34) { freeBoard(n); n.bd.t = 0; n.bd.vz = D.c * .5; n.bd.hop = .7; n.bd.psi = Math.PI; n.fp = V.add(n.pos, [0, .5, .5]); n.fv = [rnd(-.6, .6), 2.5, D.c + 2.3]; n.want = null; if (n.dist() < 45) crowdLaugh(n); stuGo(n, "FLY"); } return;
    }
    const up = n.t - n.tUp, st = ss(0, 1, up / 1.5), e = clamp(.55 + .5 * Math.max(0, n.t - n.tFall + 2.2), 0, 1.6), rl = (.10 * Math.sin(n.t * 4.3 + n.i) + .06 * Math.sin(n.t * 7.1)) * (up > 0 ? e : .5), pt = -sl * .75 + .07, F = V.norm([.05 * Math.sin(n.t * 2), Math.sin(pt), Math.cos(pt)]), N0 = V.norm([Math.sin(rl), Math.cos(rl) * Math.cos(pt), -Math.sin(pt)]), N = V.norm(V.sub(N0, V.mul(F, V.dot(F, N0)))), poo = posePoo(n.t, e, n.poo);
    onBoard(n, [n.x, y + .02, n.z], F, N, up <= 0 ? poseFlat(0, 0) : st < 1 ? st < .5 ? blendPose(poseFlat(0, 0), poseCobra(1, n.t), ss(0, .5, st)) : blendPose(poseCobra(1, n.t), poo, ss(.5, 1, st)) : poo);
    if (Math.random() < dt * 40) emit(Math.random() < .4 ? 0 : 1, [n.x + rnd(-.35, .35), y + .05, n.z + rnd(-.8, .9)], [rnd(-1, 1), rnd(.5, 2), D.c * .9], Math.random() < .4 ? rnd(.10, .25) : .025, .6, .7, .5, 7);
    if (n.t > n.tFall || dep < .8 || !white && !n.green && q.b < .2) { n.want = null; if (dep < .8 || n.t > n.tFall) { const sd = n.side = Math.random() < .5 ? 1 : -1; freeBoard(n); n.bd.t = 0; n.bd.psi = Math.PI; n.bd.vz = D.c * .9; n.fp = V.add(n.pos, [sd * .3, .45, 0]); n.fv = [sd * 1.8, 1.6, D.c * .7]; stuGo(n, "FLY"); } else { n.psi = Math.PI; stuGo(n, "OUT"); } }
    if (n.st === "SURF" && n.green && white && n.m < -.2) n.green = false;
  }
}
/* starts a ride: a green wave ends with the nose in the water most of the time */
function stuSurf(n, w, green) { n.want = w; n.green = green; n.dive = green && (n.scare || Math.random() < .68); n.nd = 0; n.scare = 0; n.pan = n.dive ? 1 : 0; if (n.pan) { n.tp = rnd(.75, 1.15); if (Math.random() < .5) setTimeout(() => { if (n.pan) yell(n, "nono"); }, 350); } n.poo = n.pooN = ((n.pooN === undefined ? Math.floor(n.i / 3) : n.pooN) + 1) % 4; n.m = clamp(1 - (n.z - crestZ(w, n.x)) / faceW(section(w, n.x)), -.35, .8); n.tUp = rnd(.7, 1.3); n.tFall = Math.random() < .3 ? n.tUp + rnd(.9, 1.6) : n.tUp + rnd(5, 10); n.wait = rnd(6, 14); n.dist = () => Math.hypot(n.x - actor.pos[0], n.z - actor.pos[2]); stuGo(n, "SURF"); stuSplash(n, .3); }
/* those next to him look over */
function crowdLaugh(n) { for (const m of crowd) if (m !== n && !m.stu && m.pos && m.st === "SIT" && Math.hypot(m.x - n.x, m.z - n.z) < 40) m.gl = rnd(1, 2.4); }
/* lying or sitting on the water. nose = nose up (he lies too far back), roll = wobble, tip = 0..1 falling off */
function stuFloat(n, nose, roll, dt, tip = 0) {
  const s = Math.sin(n.psi), c = Math.cos(n.psi), y = seaY(n.x, n.z), pt = Math.atan2(seaY(n.x + s, n.z - c) - seaY(n.x - s, n.z + c), 2), ps = .10 + .05 * Math.sin(n.t * 1.7 + n.i) + pt * .5, sf = sitF(n.sit), pp = lerp(pt + nose, ps, sf) + sitPitch(n.sit), F = [s * Math.cos(pp), Math.sin(pp), -c * Math.cos(pp)], up = [-s * Math.sin(pp), Math.cos(pp), c * Math.sin(pp)], X0 = V.cross(up, F), N = V.norm(V.add(V.mul(up, Math.cos(roll)), V.mul(X0, Math.sin(roll)))), pr = poseFlat(n.pad || 0, n.ph); n.under = 0; let pose = pr, yy = y - .035 - .03 * sf;
  if (n.sit > .01) { const q = poseSit(n.t + n.i, .7 * Math.sin(n.t * .5), 0, ps, 0), w = Math.sin(n.t * 3.1 + n.i) * .5 + Math.sin(n.t * 5.3) * .3, k = clamp(.10 + tip, 0, 1), C = V.add(q.che, [-roll * .25, 0, 0]); Object.assign(q, { che: C, head: V.add(q.head, [-roll * .32, 0, 0]), haL: V.lerp(q.haL, V.add(C, [.46, .10 + .22 * w + .25 * tip, .12]), k), haR: V.lerp(q.haR, V.add(C, [-.46, .10 - .22 * w + .25 * tip, .12]), k), elL: [.2, -1, 0], elR: [-.2, -1, 0] }); pose = poseSitUp(pr, q, n.sit); }
  onBoard(n, [n.x, yy, n.z], F, N, pose); if (n.hs >= 0) n.pose = sorryPose(n, pose, actor.pos); else if (n.tk2 && n.sit > .9) n.pose = talkPose(n, pose); else if (n.gl > 0) n.pose = glance(n, pose, ss(0, .3, n.gl));
  if ((n.pad || 0) > .5 && Math.floor(n.ph / Math.PI) !== n.sk) { n.sk = Math.floor(n.ph / Math.PI); const sd = n.sk % 2 ? 1 : -1; for (let i = 0; i < 5; i++) emit(1, [n.x + s * .7 + c * .4 * sd, y + .05, n.z - c * .7 + s * .4 * sd], [rnd(-1.2, 1.2), rnd(.8, 2.4), rnd(-1.2, 1.2)], rnd(.015, .035), .5, .8); } // splashes more than it moves him
}
/* leash of somebody who lost the board */
function drawStuLeash(n) {
  if (!n.bd || !n.M || !n.B || n.st === "MOUNT") return; const a = M4.pt(n.M, V.add(n.pose.ftR, [0, .05, 0])), b = M4.pt(n.B, [0, .10, -1.14]), sag = Math.max(0, STU_LEASH - V.len(V.sub(b, a))) * .25, p = []; for (let i = 0; i <= 8; i++) { const t = i / 8, q = V.lerp(a, b, t); q[1] -= sag * Math.sin(Math.PI * t); p.push(q); }
  bodyN = 0; loft(p.map((q, i) => { const d = V.norm(V.sub(p[Math.min(i + 1, 8)], p[Math.max(i - 1, 0)])), x = V.norm(V.cross([.3, 1, .2], d)); return { p: q, x, y: V.cross(d, x), rx: .009, ry: .009, c: [.12, .13, .15, .3] }; }), 5); gl.bindBuffer(gl.ARRAY_BUFFER, body.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bodyBuf.subarray(0, bodyN * 10)); drawObj(body, bodyN, M4.basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]), 0, 1);
}
