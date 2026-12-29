"use strict";
/* game.js - input, game states, physics, scoring, cameras.
   States: TITLE, PADDLE (paddle-out, line-up, duck dive, hold-down, take-off), RIDE (incl. air), WIPE, CARD (wave score), END. */
/* three modes: beginner (real false), advanced (real), expert (real + xp: same sea, no text, no help, nothing holds the board in the wave) */
const G = { real: true, xp: false, cnR: 14, cnE: 0, egg: 0, t: 0, state: "TITLE", mode: "free", clock: 300, scores: [], best: 0, paused: false, camMode: 0, slow: 1, waveNo: 0, auto: false };
try { G.best = +localStorage.getItem("surfgame.best") || 0; const s = JSON.parse(localStorage.getItem("surfgame.swell") || "null"); if (s) Object.assign(SW, { ft: clamp(+s.ft || 6, 3, 15), per: clamp(+s.per || 11, 6, 18), ang: clamp(+s.ang || 30, -45, 45) }); if (s && s.real === false) G.real = false; else if (s && s.xp) G.xp = true; if (s) for (const k of ["cnR", "cnE"]) if (isFinite(s[k])) G[k] = clamp(Math.round(s[k]), 0, 24); } catch (e) { }
{ const q = new URLSearchParams(location.search), n = (k, a, b, f) => { const v = parseFloat(q.get(k)); if (isFinite(v)) f(clamp(v, a, b)); }; n("ft", 3, 15, v => SW.ft = v); n("per", 6, 18, v => SW.per = v); n("ang", -45, 45, v => SW.ang = v); { const m = q.get("mode"); if (m) { G.real = !/^(easy|beginner)$/.test(m); G.xp = m === "expert"; } } n("crowd", 0, 24, v => G[G.real ? "cnR" : "cnE"] = Math.round(v)); }


// ---- input
const inp = { l: 0, r: 0, u: 0, d: 0, q: 0, e: 0, act: 0, actT: 9 }, held = {};
const KEYMAP = { arrowleft: "l", a: "l", arrowright: "r", d: "r", arrowup: "u", w: "u", arrowdown: "d", s: "d", q: "q", shift: "q", e: "e" };
/* W / arrow up: held = normal, tapped fast (or tapped and then held) = sprint */
const tapU = { on: 0, hold: 0, fast: 0, last: -9, sp: 0 };
function upKey(dn) { const t = performance.now() / 1000; if (dn) { if (t - tapU.last < .42) { tapU.fast = 1; tapU.sp = 1; } tapU.last = t; tapU.on = 1; inp.u = 1; } else { tapU.on = 0; tapU.off = t; if (!tapU.fast) inp.u = 0; } }
function tapStep() { if (!tapU.fast) return; const t = performance.now() / 1000; if (!tapU.on && t - tapU.last > .50) { tapU.fast = 0; inp.u = inp.q = 0; return; } inp.u = inp.q = 1; }
const press = () => { inp.act = 1; inp.actT = 0; onAct(); }, release = () => { inp.act = 0; };
const isPlay = () => G.state !== "TITLE" && G.state !== "END";
addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT" && e.key.startsWith("Arrow") && !isPlay()) return; const k = e.key.toLowerCase(); audioInit();
  if (k === "f") shout();
  if (k === "e" && !e.repeat && !G.paused && G.state === "PADDLE" && !P.held && !P.under && !P.swim) chickenDive();
  if (e.code === "Space") { e.preventDefault(); if (!e.repeat) { if (UI.studyOpen()) return; if (G.state === "TITLE" || G.state === "END") UI.start(G.mode); else press(); } return; }
  if (k.startsWith("arrow")) e.preventDefault(); if (KEYMAP[k] === "u" && isPlay()) { if (!e.repeat) upKey(1); } else if (KEYMAP[k] && isPlay()) inp[KEYMAP[k]] = 1; if (e.repeat) return;
  if (k === "escape" || k === "p") { if (UI.studyOpen()) UI.study(false); else if (isPlay()) UI.pause(!G.paused); }
  if (k === "c") { G.camMode = (G.camMode + 1) % 3; UI.toast(["Chase camera", "Beach camera", "Front camera"][G.camMode]); }
  if (k === "m") UI.sound(); if (k === "n") musicNext(); if (k === "h") UI.toggleKeys(); if (k === "l" && (G.state === "PADDLE" || G.state === "WALK" || G.state === "CARD")) { UI.card(null); card = null; toLineup(); } if (k === "t" && isPlay()) UI.pause(!G.paused); if (k === "g" || k === "b") UI.study(!UI.studyOpen());
});
addEventListener("keyup", e => { const k = e.key.toLowerCase(); if (e.code === "Space") release(); if (KEYMAP[k] === "u") upKey(0); else if (KEYMAP[k]) inp[KEYMAP[k]] = 0; });
addEventListener("blur", () => { inp.l = inp.r = inp.u = inp.d = inp.q = inp.e = inp.act = tapU.on = tapU.fast = 0; if (isPlay() && !G.auto) UI.pause(true); });
let padBtn = 0; function pollPad() { const p = navigator.getGamepads && [...navigator.getGamepads()].find(q => q); if (!p) return; const x = p.axes[0] || 0, y = p.axes[1] || 0, b = i => p.buttons[i] && p.buttons[i].pressed; if (Math.abs(x) > .25 || Math.abs(y) > .35 || b(2) || pollPad.on) { inp.l = x < -.25 ? -x : 0; inp.r = x > .25 ? x : 0; inp.u = y < -.35 || b(7) ? 1 : 0; inp.q = b(5) ? 1 : 0; inp.e = b(2) ? 1 : 0; inp.d = y > .35 || b(6) ? 1 : 0; pollPad.on = Math.abs(x) > .25 || Math.abs(y) > .35 || b(2) || b(6) || b(7); } if (b(0) && !padBtn) { if (isPlay()) press(); else UI.start(G.mode); } if (!b(0) && padBtn) release(); padBtn = b(0); if (b(3) && !pollPad.y && isPlay()) shout(); pollPad.y = b(3); }

// ---- what gets drawn as the surfer
const actor = { pos: [0, 0, INSIDE_Z], sh: [0, 0, 0], shA: 0, board: null, bodyM: null, pose: null, leash: 0 };
function drawActors() { if (!actor.board) return; const sh = actor.shade || 1; seeThrough(actor.board && [actor.board[12], 0, actor.board[14]]); if (P.brk && !G.title) drawObj(boardTail, boardTail.n, actor.board, 0, sh); else drawObj(board, board.n, actor.board, 0, sh); drawBoardBits(); if (actor.pose) drawSurfer(actor.bodyM, actor.pose, sh);
  const lsh = actor.leash && actor.leash.length ? actor.leash : leashIdle(); if (lsh) { bodyN = 0; const p = lsh; loft(p.map((q, i) => { const d = V.norm(V.sub(p[Math.min(i + 1, p.length - 1)], p[Math.max(i - 1, 0)])), x = V.norm(V.cross([.3, 1, .2], d)); return { p: q, x, y: V.cross(d, x), rx: .008, ry: .008, c: [.12, .13, .15, .3] }; }), 5); gl.bindBuffer(gl.ARRAY_BUFFER, body.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bodyBuf.subarray(0, bodyN * 10)); drawObj(body, bodyN, M4.basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]), 0, sh); } }
function setBoard(pos, F, N) { const Z = V.norm(F), X = V.norm(V.cross(N, Z)), Y = V.cross(Z, X); actor.pos = pos; actor.board = actor.bodyM = M4.basis(X, Y, Z, pos); actor.X = X; actor.Y = Y; actor.Z = Z; actor.sh = pos; actor.shA = 1; }
const toBoard = v => [V.dot(v, actor.X), V.dot(v, actor.Y), V.dot(v, actor.Z)];

// ================= paddling =================
/* chg = duck-dive load while Space is held (-1 = not loading), dive = seconds since release (-1 = not diving), dq = load of the running dive */
const P = { x: 0, z: INSIDE_Z, psi: 0, v: 0, ph: 0, pad: 0, chg: -1, chT: 0, dive: -1, dq: 0, stuck: null, hit: null, held: 0, push: 0, grace: 0, lineup: false, catchW: null, catchT: 0, diveQ: "", wk: 0, jump: -1, sit: 0, idle: 0, spr: 0, stam: 1, foamW: null, fst: -1, cob: 0, cobQ: 0, lean: 0, tn: 0, leap: -1, puff: false, brT: 0, brN: 0, uhT: 0, uhN: 0, stam: 1, wm: null, under: null, swim: null, drag: 0, popT: -1, popV: 0, bx: 0, bz: 0, ba: 0 };
let R = null, W = null, card = null; // ride, wipeout, result card
const LEAP_T = 1.1, STAND_D = .42, JUMP_D = .56; // water depth where the surfer stands up / jumps on the board
const depthAt = (x, z) => -landH(x, z), busy = () => P.chg >= 0 || P.dive >= 0;
const TRIM = .070; // how deep the board lies in the water with a surfer on it
const LINEUP_IDEAL = LINEUP_Z - 3; // best place to wait
function resetP(o) { Object.assign(P, { psi: 0, v: 0, chg: -1, dive: -1, stuck: null, held: 0, push: 0, grace: 1, catchW: null, diveQ: "", jump: -1, sit: 0, idle: 0, wm: null, under: null, swim: null, drag: 0, popT: -1, foamW: null, fst: -1, cob: 0, cobQ: 0, lean: 0, leap: -1, pv: null, puff: false, hit: null, missW: null, foam: null, next: null }, o); R = W = null; K = B = null; trail = []; actor.leash = null; G.state = "PADDLE"; }
/* carry on from where the surfer is */
function resume(x, z) { resetP({ x, z: clamp(z, -290, -14), sit: G.state === "CARD" && W && W.clean ? 0 : 0 }); }
function toLineup() { newBoard(); const eta = nextWaveIn(P.x, LINEUP_IDEAL); resetP({ x: -D.dir * 90, z: LINEUP_IDEAL, sit: 1, idle: 9 }); P.stam = Math.max(P.stam, .7); actor.pos = [P.x, 0, P.z]; seedSea(clamp(eta, 7, 14)); seedCrowd(); cam.cut = true; UI.say("Line-up", "Turn to the beach and sprint when the wave comes"); }
function toBeach() { newBoard(); resetP({ x: -D.dir * 90, z: 5 }); actor.pos = [P.x, 0, P.z]; G.state = "WALK"; P.wk = 9; P.gait = P.stride = 0; seedSea(24); seedCrowd(); cam.cut = true; }
const foamFront = (w, x) => { const c = section(w, x), l = crestZ(w, x), f = l + boreH(c.H, c.p) * 1.15 + .5; return c.b < .4 ? l + c.H * 1.35 * c.a : f; };
const foamH = w => { const c = section(w, P.x); return boreH(c.H, c.p) * Math.max(c.b, c.a * .9); };
const needDepth = w => clamp(.30 + .42 * foamH(w), .32, 1.25); // small foam: a shallow dive is enough
function nextFoam() { let best = null; for (const w of waves) { const c = section(w, P.x); if (c.b < .4 && c.a < .5 || c.H < .3) continue; const d = P.z - .95 - foamFront(w, P.x); if (d > -2.6 && (!best || d < best.d)) best = { w, d, T: d / (D.c + Math.max(0, P.v * Math.cos(P.psi))), hit: w === P.hit }; } return best; }
function onAct() {
  if (G.paused) return; if (G.state === "PADDLE") {
    if (P.held > 0 || P.under || P.swim || P.popT >= 0) return; if (P.foamW) { if (P.fst < 0 && !P.brk) P.cob = Math.max(P.cob, .01); return; } if (P.push > 0) return;
    if (!busy() && Math.cos(P.psi) < -.3 && P.sit < .4 && P.next && P.next.T < 3) { P.cob = .01; return; } /* a wave is coming from behind: hands on the deck, ready to jump up */
    if (!busy() && Math.cos(P.psi) > .2) { P.chg = 0; P.chT = 0; P.diveQ = ""; P.stuck = null; sfx.splash(.25); }
  } else if (G.state === "WALK") { // run, then throw yourself onto the board
    if (P.jump >= 0 || P.wk < .95 || P.noB) return; if (P.v < 1.0) { UI.say("Take a run-up", "Tap W fast to run, then Space"); return; } P.jump = 0; P.x0 = P.x; P.z0 = P.z; P.jv = P.v; sfx.stroke();
  } else if (G.state === "RIDE" && R.prone) { R.load = Math.max(R.load, .01); R.held = 1; } else if (G.state === "CARD" && card.t > .8) endCard();
}
/* the wave has the surfer: he slides down the face on his belly until he stands up */
/* call out. Somebody in front of you on your wave looks round, says sorry and leaves it. Whoever is deeper than you has priority and shouts back */
function shout() {
  if (CHAT) { endChat(); P.yT = G.t; return; } const cm = chatMate(); if (cm) { startChat(cm); P.yT = G.t; return; }
  if (G.t - (P.yT || -9) < 1.1 || P.wm || P.under || !(G.state === "RIDE" || G.state === "PADDLE" || G.state === "WALK")) return; P.yT = G.t; if (SCENE && G.state === "PADDLE") { const q = pickSay("sorry"); UI.speak(VOICES[q].t); if (!clip(q, 1)) sfx.yell(4, 1); SCENE.t += 14; return; } const s = pickSay("me"); UI.speak(VOICES[s].t); if (!clip(s, 1.1)) sfx.yell(3, 1.05); crowdHears();
}
function takeWave(w, m) { P.popT = -1; P.drag = 0;
  const o = w.npc || w.tk, deep = o && D.dir * (o.x - P.x) < 0; if (deep) { UI.say("Dropped in", "He has priority – get out of his way", "bad"); yell(o, "angry"); } w.ridden = true; w.amp = 1; if (!w.broken) w.on = Math.max(w.on, .12); if (!deep) { const p = D.dir * (P.x - w.xb); w.sh = D.dir * (p - clamp(p, 5.5, 11)); } /* the curl stays where the peak is, only pushed a little so that the take-off works */ trail = []; P.catchW = null; P.sit = 0;
  R = { w, x: P.x, m, th: -1.15, om: 0, v: Math.max(P.v, D.c * .8), t: 0, pop: 9, prone: true, p: 7.5, pts: 0, lines: [], n: {}, rot: 0, m0: 1, m1: 0, thx: 0, tube: 0, tubeT: 0, bestTube: 0, air: null, comp: 0, bt: -9, crouch: .9, bank: 0, tw: 0, far: 0, stall: 0, redir: 0, tPop: 0 };
  R.load = P.cob; R.held = P.cob > 0 && inp.act; const now = P.cobQ > 0; if (now) R.load = P.cobQL; P.cob = P.cobQ = 0; G.state = "RIDE"; G.waveNo++; cam.blend = 0; sfx.rumble(); if (now) popUp();
}
/* Hold Space = push the chest up (cobra), let go = jump up. The better it was loaded, the faster and the more speed. Too long on the belly costs speed */
function popUp() {
  if (P.brk) { UI.say("Only half a board", "This one stays on the belly"); return; } const l = R.load || 0, good = l > .55 && R.t < 1.6; R.prone = false; R.pop = .20 * Math.min(1, l * 1.3); R.tPop = R.t; R.held = 0; R.v += .3 + 1.2 * l;
  if (good) award("take", "Perfect take-off", 40); else UI.say(R.t >= 1.6 ? "Late take-off" : "Up!", l < .3 ? "Hold it longer to push up with more power" : ""); sfx.splash(.6);
}
/* a big wall of white water does not let you go even when the dive was good: medium = tumbled while holding on to the board, big = it may be torn away */
function bigFoam(w, fh, dep, need) {
  const s = fh * Math.sqrt(D.pow) * lerp(.55, 1, ss(-45, -115, P.z)) * clamp(need / dep, .6, 1.1), r = Math.random(); if (r > ss(.55, 1.0, s)) return false; const lose = Math.random() < .8 * ss(.95, 1.7, s);
  washed("", "", w, lose ? .7 : .5, { lost: lose, k: .5, grip: !lose, pitch: lose && dep < .8 && Math.random() < .35 }); spend(.02 + .02 * s); return true;
}
/* surfer sits where a set wave is about to break: he knows what is coming */
function impactCheck(dt) {
  P.uhT -= dt; if (P.uhT > 0 || P.held > 0 || busy() || P.foamW) return; for (const w of waves) { if (w.m < .8 || w.broken) continue; const T = (P.z - crestZ(w, P.x)) / D.c; if (T > 2.2 && T < 9 && P.z > w.bz + 6 && P.z < w.bz + 6 + D.c * 4.2) { P.uhT = 22; UI.speak("Uh-oh…"); sfx.uhoh(P.uhN++); return; } }
}
/* out of breath: heavy breathing until recovered */
function breathing(dt) { P.hv = damp(P.hv || 0, P.puff && P.dive < 0 && P.chg < 0 && !P.swim ? (P.brN % 2 ? .011 : -.005) : 0, 3.2, dt); // chest rises with the in-breath, sinks with the out-breath
  if (P.stam < .22) P.puff = true; if (P.stam > .5) P.puff = false; if (!P.puff || P.held > 0 || P.dive >= 0) { P.brT = .1; return; } P.brT -= dt; if (P.brT <= 0) { P.brN++; { const o = P.brN % 2 === 0, tired = ss(.5, .05, P.stam), len = sfx.pant(o, lerp(.12, .34, tired)); if (len) { P.brT = len + (o ? lerp(.40, .16, tired) : lerp(1.15, .42, tired)); return; } } const out = P.brN % 2 === 0; sfx.breath(out, lerp(1.15, .45, P.stam)); P.brT = lerp(.52, .85, P.stam) * (out ? 1.15 : .9); } }
function sandCloud(n, z) { for (let i = 0; i < n; i++) { const g = landH(P.x, z); emit(3, [P.x + rnd(-.35, .35), g + rnd(.02, .15), z + rnd(-.3, .3)], [rnd(-.5, .5), rnd(.15, .6), rnd(-.3, .5)], rnd(.10, .28), rnd(1, 2), .5, .28, .25, 1.4); } }
/* paddling out and the wave you want is already there: back arrow = stop, sit back on the tail, nose out of the water, spin round with left or right and leap straight into paddling for the beach. All in about two seconds, sitting up first takes twice as long */
function quickTurn(dt) {
  const hit = inp.d && !P.dnP; P.dnP = inp.d; const q = P.pv, out = Math.cos(P.psi);
  if (!q) { if (hit && P.sit < .12 && P.leap < 0 && (P.pad > .3 || P.v > 1) && out > -.2 && !busy() && !P.foamW && P.push <= 0 && P.held <= 0 && P.cob <= 0 && P.popT < 0 && depthAt(P.x, P.z) > .95) { P.pv = { t: 0, a: 0, lp: P.psi, off: 0 }; P.idle = 1.2; spend(.012); sfx.splash(.3); } return; }
  if (busy() || P.foamW || P.push > 0 || P.held > 0 || P.popT >= 0) { P.pv = null; return; }
  q.t += dt; P.idle = Math.max(P.idle, 1.2); q.a += wrapPi(P.psi - q.lp); const t = inp.r - inp.l, e = wrapPi(Math.PI - P.psi), was = q.e; q.e = e; if (t) q.d = t; q.lp = P.psi;
  const there = q.d && Math.abs(q.a) > .5 && (Math.abs(e) < .10 || was !== undefined && Math.abs(e) < .6 && Math.sign(was) !== Math.sign(e)); q.off = t || inp.d ? 0 : q.off + dt;
  if (there || q.off > .12 && out < -.45 && Math.abs(q.a) > .5) { if (there) P.psi = Math.PI; P.pv = null; P.sit = 1; P.leap = LEAP_T * .30; P.toB = 1; return; } // round: frog leap to the beach
  if (q.off > .25) P.pv = null; // let go before she was round: she just stays sitting
}
function updatePaddle(dt) {
  if (P.wm || P.under || P.swim) P.pv = null;  if (P.wm) { updateWash(dt); return; } if (P.under) { updateUnder(dt); return; } if (P.swim) { updateSwim(dt); return; }
  const turn = busy() || P.held > 0 || P.foamW || P.leap >= 0 ? 0 : inp.r - inp.l; impactCheck(dt); breathing(dt); quickTurn(dt);
  const back = inp.d && P.sit > .9 && !busy(); P.lean = P.pv ? damp(P.lean, ss(.25, .7, P.sit), 9, dt) : damp(P.lean, back ? 1 : 0, back ? 2.4 : 3.2, dt); P.tn = damp(P.tn, turn, 5, dt); G.egg += dt * 7 * Math.max(P.lean, .55 * Math.abs(P.tn) * P.sit); // sitting: lean back first, the higher the nose the faster the pivot
  { const f = ss(.55, 1, P.sit); P.psi = wrapPi(P.psi + (P.tn * lerp(.26, lerp(.78, .60, P.spr), P.pad) * (1 - f) + turn * lerp(.48, P.pv ? 4.1 : 2.9, P.lean * P.lean) * f) * dt); } /* lying: hardly turns with one arm, a wide curve while paddling. Sitting with the nose up: fast */ if (P.lean > .4 && Math.random() < dt * 16) emit(1, [P.x + rnd(-.5, .5), seaY(P.x, P.z) + .03, P.z + rnd(-.5, .5)], [rnd(-.7, .7), rnd(.4, 1.2), rnd(-.7, .7)], rnd(.012, .03), .45, .8);
  if (P.grace > 0) P.grace -= dt; if (P.dive < 0) P.pullK = damp(P.pullK || 1, 1, 1.5, dt); if (!P.foamW && P.push <= 0) { const f = foamPull(P.x, P.z, P.pullK || 1); P.z += f * dt; P.turb = damp(P.turb || 0, clamp(f / 2, 0, 1), 5, dt); if (P.turb > .1 && P.dive < 0 && Math.random() < dt * 34 * P.turb) emit(Math.random() < .5 ? 0 : 1, [P.x + rnd(-1.6, 1.6), seaY(P.x, P.z) + .06, P.z + rnd(-1.6, 1.6)], [rnd(-.6, .6), rnd(.5, 1.6), rnd(0, 1.6)], Math.random() < .5 ? rnd(.10, .28) : .03, rnd(.4, .8), .55, .4, 4); if (P.turb > .1 && P.dive >= 0 && cam.under) foamCloud(dt * 40 * P.turb, 1.2); } else P.turb = 0; const foam = nextFoam(); P.foam = foam;
  if (P.foamW) { // belly (or standing) ride in the white water, as long as the foam pushes
    const w = P.foamW, fh = foamH(w); P.v = D.c; P.z = damp(P.z, foamFront(w, P.x) + .45, 5, dt); P.x += (inp.l - inp.r) * -1.9 * dt; P.psi = damp(P.psi, Math.sign(P.psi || 1) * (Math.PI - .35 * (inp.r - inp.l) * Math.sign(P.psi || 1)), 4, dt); if (P.fst >= 0) P.fst += dt; else if (P.cob > 0) { if (inp.act) P.cob = Math.min(1, P.cob + dt / .42); else { P.fst = .2 * P.cob; P.cob = 0; sfx.splash(.3); UI.say("Standing in the white water", ""); } } P.cobS = P.cob; P.idle = 0; P.sit = 0;
    if (Math.random() < dt * 26) emit(0, [P.x + rnd(-1, 1), seaY(P.x, P.z) + .1, P.z - .7], [rnd(-1, 1), rnd(.5, 1.5), D.c], rnd(.15, .4), .7, .6, .5, 3);
    if (fh < .26 || inp.d || !waves.includes(w)) { P.foamW = null; P.fst = -1; P.grace = 1.5; P.v = 2; }
  } else if (P.push > 0) { P.push -= dt; P.z += D.c * (P.pushV || .7) * dt; P.v = 1; if (Math.random() < dt * 30) emit(0, [P.x + rnd(-1, 1), seaY(P.x, P.z) + .1, P.z - .6], [rnd(-1, 1), rnd(.5, 1.5), 1], rnd(.2, .45), .7, .6, .5, 3); if (P.push <= 0) P.grace = 1.5; }
  else {
    if (P.cob > 0) { if (inp.act) { if (P.next && P.next.T < (P.v > 2.8 ? 1.0 : .6)) P.cob = Math.min(1, P.cob + dt / .42); /* pressed early: she paddles on until the wave is right behind her */ if (!P.next || P.next.T > 3.5 || Math.cos(P.psi) > -.2) P.cob = 0; } else { P.cobQ = P.cob > .02 ? .7 : 0; P.cobQL = P.cob; P.cob = 0; } } P.cobQ = Math.max(0, P.cobQ - dt); P.cobS = damp(P.cobS || 0, P.cob > 0 ? P.cob : P.cobQ > 0 ? P.cobQL : 0, 12, dt); // let go a moment too early: still counts
    const cob = P.cob > .02 || P.cobQ > 0, sprint = inp.q && P.stam > 0 && !P.tired && !busy() && !cob && !P.pv, f = DF(), go = (inp.u || inp.q) && !busy() && !cob && !P.pv; P.spr = damp(P.spr, sprint ? 1 : 0, 5, dt); if (sprint) spend(.105 * dt); else if (go) rest(P.stam < .85 ? .016 : 0, dt); else if (!busy()) rest(P.sit > .5 ? .080 : .045, dt); // easy paddling lets you recover, slowly
    if (inp.d && !go && !busy() && P.sit < .5) P.idle = Math.max(P.idle, 1.2); if (P.stam <= 0) P.tired = true; if (P.stam > .15) P.tired = false; P.obT = Math.max(0, (P.obT || 0) - dt); if (P.stam <= .01 && P.obT <= 0) { P.obT = go ? 7 : 12; UI.say("Out of breath", go ? "Stop paddling and rest" : "Rest until the bar fills up", "bad"); sfx.exhausted(); }
    P.idle = go || busy() || cob ? 0 : P.idle + dt; if (go && P.sit > .92 && P.leap < 0) P.leap = 0; if (busy()) P.leap = -1;
    if (P.leap < 0) P.toB = 0; if (P.leap >= 0) { const l0 = P.leap; P.leap += dt; if (P.toB) P.psi = wrapPi(P.psi + wrapPi(Math.PI - P.psi) * (1 - Math.exp(-dt * 7))); if (l0 < LEAP_T * .48 && P.leap >= LEAP_T * .48) { P.v = 2.5; sfx.splash(.35); const y = seaY(P.x, P.z), s = Math.sin(P.psi), c = Math.cos(P.psi); for (let i = 0; i < 16; i++) emit(1, [P.x + s * rnd(.2, .9) + rnd(-.3, .3), y + .04, P.z - c * rnd(.2, .9) + rnd(-.3, .3)], [rnd(-1, 1) + s, rnd(.6, 1.8), rnd(-1, 1) - c], rnd(.014, .035), .5, .85); } if (P.leap >= LEAP_T) { P.leap = -1; P.sit = 0; } }
    else { const up = P.idle > 1.1 && P.v < 1.3 && depthAt(P.x, P.z) > .95, s0 = P.sit; P.sit = clamp(s0 + (P.pv ? 1 / .5 : up ? 1 / SIT_T : busy() ? -5 : go ? -2.2 : -1 / SIT_T) * dt, 0, 1); if (s0 < .66 && P.sit >= .66) { sfx.splash(.12); for (let i = 0; i < 10; i++) { const q = i % 2 ? .4 : -.4, c = Math.cos(P.psi), n = Math.sin(P.psi); emit(1, [P.x + c * q - n * .3, seaY(P.x, P.z) + .03, P.z + n * q + c * .3], [rnd(-.5, .5), rnd(.4, 1.1), rnd(-.5, .5)], rnd(.012, .03), .4, .8); } } }
    P.pad = damp(P.pad, go && P.leap < 0 ? 1 : 0, 6, dt); P.arm1 = damp(P.arm1 || 0, !go && !busy() && P.sit < .05 && turn ? 1 : 0, 5, dt); if (P.arm1 > .1) P.ph += dt * 3 * P.arm1; const weak = lerp(.48, 1, ss(.02, .28, P.stam)); P.ph += dt * (3.2 + 2.6 * P.pad + 4.2 * P.spr) * P.pad * weak; const vt = P.stuck ? 0 : P.dive >= 0 ? 1.9 : P.chg >= 0 ? 1.3 : P.leap >= 0 ? (P.leap > LEAP_T * .48 ? 2.2 : 0) : go ? Math.min(D.c * .86, lerp(2.5, 3.9, P.spr) * f.speed * (P.brk ? .6 : 1)) * lerp(.36, 1, ss(.01, .28, P.stam)) * (1 - .7 * P.sit) : 0; if (P.drag > 0) { const d = Math.min(P.drag, dt * 4.2); P.z += d; P.drag -= d; if (cam.under) foamCloud(dt * 45, 1); } P.v = damp(P.v, vt, P.stuck ? 9 : P.pv ? 3.2 : go ? 1.6 : cob ? .16 : .8, dt); /* hands on the deck: the board glides on */
    P.x += Math.sin(P.psi) * P.v * dt; P.z -= Math.cos(P.psi) * P.v * dt;
    if (go && P.leap < 0) { const s = Math.floor(P.ph / Math.PI); if (s !== P.stroke) { P.stroke = s; sfx.stroke(); const side = s % 2 ? 1 : -1, c = Math.cos(P.psi), sn = Math.sin(P.psi), hx = P.x + sn * .7 + c * .35 * side, hz = P.z - c * .7 + sn * .35 * side, y = seaY(hx, hz); for (let i = 0; i < 7; i++) emit(1, [hx, y + .05, hz], [rnd(-.8, .8), rnd(.6, 1.8), rnd(-.8, .8)], rnd(.015, .035), .45, .8); emit(0, [hx, y + .04, hz], [0, .1, 0], .10, .7, .35, .35, 0); } }
  }
  // duck dive: load while held, go on release
  if (P.chg >= 0) { P.chT += dt; P.chg = clamp((P.chT - .10) / 1.05, 0, P.stam > .06 ? 1 : .35); if (!inp.act && P.chT > .20) { P.dq = P.chg; P.dive = 0; P.chg = -1; spend(.028 + .036 * P.dq); sfx.splash(.4 + .3 * P.dq); } }
  if (P.dive >= 0 && !(P.stuck && P.stuck.t > 0)) {
    const T = diveTime(P.dq), e0 = P.dive; P.dive += dt; const y = seaY(P.x, P.z), k = P.dive / T;
    if (e0 / T < .10 && k >= .10) { sfx.dive(); for (let i = 0; i < 12 + 18 * P.dq; i++) emit(1, [P.x + rnd(-.4, .4), y + .05, P.z + rnd(-1, .3)], [rnd(-1.6, 1.6), rnd(1, 3.2), rnd(-1.4, 1.4)], rnd(.02, .05), .7, .9); }
    if (k > .15 && k < .85 && Math.random() < dt * 60) emit(2, [P.x + rnd(-.3, .3), actor.pos[1] + rnd(0, .3), P.z + rnd(-.3, 1)], [rnd(-.2, .2), rnd(.4, 1), rnd(0, .4)], rnd(.012, .04), 1.2, .8, 0, 0);
    if (P.dive >= T) { P.dive = -1; P.stuck = null; sfx.surface(); P.v = Math.max(P.v, 1.2 + 1.2 * P.dq); if (P.diveQ) UI.say(P.diveQ, P.diveS || "", P.diveB ? "" : "good"); for (let i = 0; i < 18; i++) emit(1, [P.x + rnd(-.3, .3), y + .1, P.z - .8], [rnd(-1.3, 1.3), rnd(1, 2.6), rnd(-1, 1)], rnd(.02, .05), .6, .9); }
  }
  // nose against the sand: stuck, no way forward, then float up
  if (P.stuck) { if (P.stuck.t > 0) { P.stuck.t -= dt; if (Math.random() < dt * 14) sandCloud(1, P.stuck.z); if (P.stuck.t <= 0) { P.dq = Math.min(P.dq, .3); P.dive = diveTime(P.dq) * .62; P.chg = -1; } } }
  else if (busy() && actor.Z && actor.Z[1] < 0) { const s = BOARD_L / 2, nx = actor.pos[0] + actor.Z[0] * s, nz = actor.pos[2] + actor.Z[2] * s, ny = actor.pos[1] + actor.Z[1] * s + .07; if (ny < landH(nx, nz) + .02) { const c = P.chg >= 0 ? loadKey(P.chg, P.chT) : diveKey(P.dive, P.dq); P.stuck = Object.assign(c, { t: 1.0, z: nz }); P.dive = Math.max(P.dive, 0); P.chg = -1; P.v = 0; cam.shake = .8; sfx.rumble(); sandCloud(16, nz); UI.say("Nose in the sand", "Too shallow – only tap Space here", "bad"); } }
  // foam reaches the surfer: depth against the height of the foam decides
  if (foam && !foam.hit && foam.d < .15 && P.held <= 0 && P.push <= 0 && !P.foamW) {
    P.hit = foam.w; const w = foam.w, fh = foamH(w), impact = w.brT < 2.7 && w.H > 1.15 && P.z > w.bz, dep = P.dive >= 0 ? (P.stuck ? P.stuck.depth : diveKey(P.dive, P.dq).depth) : 0, need = needDepth(w), beach = Math.cos(P.psi) < -.7 && !busy(), kick = foamKick(fh, P.z), rip = kick > .80 || w.brT < 4 && kick > .55; /* rip: a wave that has only just broken, or the white water of a big set: nobody stays on the board */ if (P.grace > 0) { }
    // the lip lands on the surfer: nothing helps
    else if (impact && !beach) { washed("Impact zone", dep >= need ? "It broke right on you – no dive helps here" : "The lip landed on you – E chicken dive goes deeper", w, dep >= need ? 1.2 : 1.6, { deep: w.base > 1.7, lost: true, k: 1.4, pitch: dep < .95 && w.base > 1.7 && Math.random() < (P.dive >= 0 || P.chg >= 0 ? .7 : .4) }); return; }
    // white water: turbulent all the way down. A deep dive keeps the loss small, but there is no clean way through
    else if (G.real && dep >= need && bigFoam(w, fh, dep, need)) return;
    else if (dep >= need) { P.pullK = clamp(need / dep, .45, 1.1); spend(.010 * fh); P.diveQ = ""; cam.shake = .35 + .25 * fh; sfx.rumble(); }
    else if (rip && (beach || dep < .12 || dep > need * .55)) { washed("Thrown off the board", beach ? "Too much white water to ride it lying down" : dep >= .12 ? "The dive was too shallow for this one" : w.brT < 4 ? "The wave has just broken – dive deep or roll off" : "Big set – dive deep or roll off", w, beach ? .9 : 1, { lost: true, deep: impact && w.base > 1.7, k: .8 }); return; }
    else if (beach) { if (section(w, P.x).b < .4) { wipe("Over the falls", "Too far inside – the lip landed on you", true); return; } P.foamW = w; P.fst = -1; cam.shake = .5; sfx.splash(.8); UI.say("White water ride", "Space stand up · S let it go"); }
    else if (P.dive >= 0 && dep > need * .55) { const fk = clamp(foamKick(fh, P.z), .2, 1.3); P.push = (.25 + .75 * fk) * lerp(.5, 1, DF().drag); P.pushV = .5 + .3 * fk; P.dive = -1; P.stuck = null; cam.shake = .7; spend(.03); UI.say("Too shallow", "Load longer for bigger foam", "bad"); sfx.splash(.8); }
    else if (foamKick(fh, P.z) < .62) { P.push = .22 + .55 * foamKick(fh, P.z); P.pushV = .45 + .35 * foamKick(fh, P.z); } // small, close to the beach or short period: a nudge, no washing machine
    else { const [t, s] = P.chg >= 0 ? ["Released too late", "Let go while the ring is green"] : P.dive >= 0 ? [P.dive < diveTime(P.dq) * .5 ? "Dive too late" : "Up too early", "Let go while the ring is green"] : ["Washed", Math.abs(Math.sin(P.psi)) > .7 ? "Never lie sideways to the foam" : "Hold Space to load, let go to dive under"]; washed(t, s, w); return; }
  }
  // blue wave (not broken yet): a dive goes through clean; if it is steep, the pull behind the crest throws the surfer out the back
  for (const w of waves) { if (w.ridden || w.on > .55) { w.ps = undefined; continue; } const s = P.z - crestZ(w, P.x), ps = w.ps; w.ps = s; if (!(ps > 0 && s <= 0) || P.push > 0 || P.foamW) continue; const c = section(w, P.x); if (c.H < .7 || c.b > .25) continue; const dep = P.dive >= 0 && !P.stuck ? diveKey(P.dive, P.dq).depth : 0, pop = ss(.62, .97, c.st) * clamp(c.H / 2.2, .35, 1.2);
    if (dep > .28) { if (pop > .28) { P.popT = 0; P.popV = pop; P.dive = P.chg = -1; P.diveQ = ""; sfx.surface(); } else { P.diveQ = "Clean through the blue wave"; P.diveS = ""; P.diveB = false; } }
    else if (c.st > .95 && c.H > 1.3 && G.real && Math.cos(P.psi) > -.3) { P.drag = 1.6 * D.pow * c.H * .6; cam.shake = .5; UI.say("Nearly sucked over", "Duck dive a steep wave before it breaks"); sfx.splash(.6); } }
  if (P.popT >= 0) { const t0 = P.popT; P.popT += dt; P.v = 2.8; if (t0 === 0) { const y = seaY(P.x, P.z); for (let i = 0; i < 16; i++) emit(i % 4 ? 1 : 0, [P.x + rnd(-.5, .5), y + .1, P.z + rnd(-.6, .8)], [rnd(-1.1, 1.1), rnd(.8, 2.4), rnd(-1.4, .4)], i % 4 ? rnd(.015, .045) : rnd(.12, .3), rnd(.6, 1), .85, i % 4 ? 0 : .5, i % 4 ? 9.8 : 5); } if (P.popT > .8) { P.popT = -1; sfx.splash(.3); } }
  P.thr = foam && !foam.hit ? { T: foam.T, d: foam.d, blue: false } : null; if (Math.cos(P.psi) > .2) for (const w of waves) { if (w.broken || w.ridden) continue; const s = P.z - .9 - crestZ(w, P.x), c = section(w, P.x); if (s > 0 && c.H > .8 && c.st > .5) { const T = s / (D.c + Math.max(0, P.v * Math.cos(P.psi))); if (T < 3.4 && (!P.thr || T < P.thr.T)) P.thr = { T, d: s, blue: true }; } }
  P.lineup = P.z < LINEUP_Z + 22 && P.z > LINEUP_Z - 26; P.x = clamp(P.x, -255, 255); P.z = Math.max(P.z, -290);
  // a wave lifts the surfer from behind
  P.next = null; for (const w of waves) { if (w.ridden || w.on > .7 && section(w, P.x).b > .08) continue; const s = P.z - crestZ(w, P.x); if (s > -1 && (!P.next || s < P.next.s)) P.next = { w, s, T: s / D.c }; }
  { let b = null, bt = 99; for (const w of waves) { const s = P.z - crestZ(w, P.x), c = section(w, P.x); if (s < -2 || Math.max(c.H, w.broken ? 0 : w.base) < .55) continue; const t = s / D.c - (w.m > .8 ? 4 : 0); if (t < bt) { bt = t; b = w; } } // the peak of the next wave that matters: camera and head follow it
    const at = b ? [clamp(b.px !== undefined && !b.broken ? b.px : b.xb, P.x - 28, P.x + 28), Math.max(.6, b.H * .8), 0] : [peakX(), .6, P.z - 60]; if (b) at[2] = crestZ(b, at[0]); P.pk = P.pk && Math.abs(P.pk[2] - at[2]) < 200 ? V.lerp(P.pk, at, 1 - Math.exp(-dt * 2.5)) : at; }
  if (P.next && P.held <= 0 && !busy() && !P.foamW) {
    const { w, s } = P.next, c = section(w, P.x), beach = Math.cos(P.psi) < -.45, m = 1 - s / faceW(c), ld = P.cob > 0 || P.cobQ > 0, need = (ld ? .68 : .9) * (c.st > .90 ? 1.6 : lerp(4.6, 2.2, ss(.50, .90, c.st)));
    if (beach && c.a > .38 && m > .30 && c.b < .4) { wipe("Over the falls", "Too far inside – take off further out", true); return; } // under the lip: pitched head first
    if (m > .16 && s > 0 && c.H > .5) { if (beach && c.st > .5 && P.v > need && c.b < .1) { takeWave(w, clamp(m, .30, .86)); return; } if (P.missW !== w && m > .85) { P.missW = w; if (beach && c.st > .5) UI.say("Missed it", P.v < 2 ? "Paddle before it reaches you" : "Sprint to catch it this far out"); else if (beach && P.v > 2 && w.m > .8) UI.say("Not steep enough here", "Get closer to the bump in the wave"); } }
  }
  posePaddle(dt); watchPeak(dt);
  // shallow enough: get off and carry the board
  if (P.glide > 0) P.glide -= dt; if (depthAt(P.x, P.z) < .13) P.v *= Math.exp(-dt * 6); if (depthAt(P.x, P.z) < STAND_D && P.held <= 0 && !busy() && !(P.glide > 0 && P.v > .7)) { P.foamW = null; G.state = "WALK"; P.wk = 0; P.jump = -1; P.push = 0; P.gait = 0; P.stride = 0; P.from = { board: actor.board, pose: actor.pose, y: actor.pos[1] }; sfx.surface(); if (!P.walked) { P.walked = 1; UI.say("On the beach", "Walk around, or walk back into the sea"); } }
}
/* chest and shoulders pump while out of breath */
function heave(p) { const h = P.hv || 0; if (Math.abs(h) < .0005) return; p.che = V.add(p.che, [0, h, 0]); p.head = V.add(p.head, [0, h * 1.1, 0]); }
/* turning without paddling: only the outside arm pulls */
function oneArm(p) { const k = P.arm1 || 0; if (k > .02) { if (P.tn > 0) p.haL = V.lerp(p.haL, armStroke(1, P.ph), k); else p.haR = V.lerp(p.haR, armStroke(-1, P.ph), k); } return p; }
/* the head is always turned to the peak of the wave, also over the shoulder when she paddles for it. The neck only goes so far, the rest comes from the eyes */
function watchPeak(dt) {
  const o = actor.pose; if (!o || !o.look || !actor.X || !P.pk) return; const off = busy() || P.leap >= 0 || P.foamW || P.popT >= 0 || P.cobS > .3 || P.pv ? 1 : 0; P.hk = damp(P.hk === undefined ? 1 : P.hk, off ? 0 : 1, 5, dt); if (P.hk < .01) { P.ha = undefined; return; }
  const d = V.norm(V.sub(P.pk, V.add(actor.pos, [0, .5, 0]))), l = [V.dot(d, actor.X), V.dot(d, actor.Y), V.dot(d, actor.Z)], mx = lerp(1.72, 1.45, ss(.3, .8, P.sit)); let a = Math.atan2(l[0], l[2]); if (Math.abs(a) > 2.6 && P.ha !== undefined) a = Math.sign(P.ha || 1) * Math.abs(a); /* straight behind her: stays on the side she looks over already */ a = clamp(a, -mx, mx); P.ha = P.ha === undefined ? a : damp(P.ha, a, 4.5, dt);
  const v = clamp(l[1], -.1, .35), q = [Math.sin(P.ha), v, Math.cos(P.ha)]; o.look = V.norm(V.lerp(o.look, V.norm(q), P.hk)); const tw = P.hk * ss(.6, 1.7, Math.abs(P.ha)) * Math.sign(P.ha); if (P.sit < .3) o.head = V.add(o.head, [.03 * tw, .012 * Math.abs(tw), -.02 * Math.abs(tw)]);
}
function posePaddle(dt) {
  const s = Math.sin(P.psi), c = Math.cos(P.psi), fw = [s, 0, -c]; let y = seaY(P.x, P.z); actor.shade = 1;
  const a = seaY(P.x + fw[0] * .8, P.z + fw[2] * .8), b = seaY(P.x - fw[0] * .8, P.z - fw[2] * .8), L = [c, 0, s]; let pitch = Math.atan2(a - b, 1.6), roll = Math.atan2(seaY(P.x + L[0] * .4, P.z + L[2] * .4) - seaY(P.x - L[0] * .4, P.z - L[2] * .4), .8);
  if (P.popT >= 0) { const u = P.popT / .8; y = y + .30 * P.popV * Math.sin(Math.PI * Math.min(1, u * 1.05)); pitch = lerp(.34, .035, ss(.15, 1, u)) * Math.min(1, P.popV + .3); }
  if (P.foamW) { pitch = clamp(pitch, -.28, .1); roll *= .3; y = Math.max(y, .12); }
  let k = P.chg >= 0 ? loadKey(P.chg, P.chT) : P.stuck && P.stuck.t > 0 ? P.stuck : P.dive >= 0 ? diveKey(P.dive, P.dq, P.stuck) : null;
  if (k) { const calm = ss(.1, .5, k.depth), base = lerp(y, Math.min(y, .15), calm); y = base - Math.max(k.depth, TRIM); pitch = lerp(pitch, 0, calm) + k.pitch; roll = roll * (1 - calm) + (P.stuck && P.stuck.t > 0 ? .10 * Math.sin(P.stuck.t * 14) * P.stuck.t : P.chg > .85 ? .015 * Math.sin(G.t * 26) : 0); } else { roll += .07 * Math.sin(P.ph) * P.pad + (P.turb || 0) * (.10 * Math.sin(G.t * 5.3) + .06 * Math.sin(G.t * 8.7)); pitch += (P.turb || 0) * .07 * Math.sin(G.t * 6.1 + 1); pitch += .035 + .02 * P.pad; }
  const F = V.norm([fw[0] * Math.cos(pitch), Math.sin(pitch), fw[2] * Math.cos(pitch)]), N0 = V.norm([-fw[0] * Math.sin(pitch), Math.cos(pitch), -fw[2] * Math.sin(pitch)]); const sit = k ? 0 : P.sit; if (sit > .01) {
    const u = P.leap >= 0 ? P.leap / LEAP_T : -1, back = u < 0 ? 0 : ss(0, .34, u) * (1 - ss(.38, .52, u)), sf = u < 0 ? sitF(sit) : sit * (1 - ss(.42, .82, u)), lean = Math.max(P.lean, back * .8), t = G.t;
    const ps = .105 + .05 * Math.sin(t * 1.15) + .025 * Math.sin(t * 2.3 + 1) + .86 * lean, pt = lerp(pitch, ps, sf) + (u < 0 ? sitPitch(sit) : 0) - (u < 0 ? 0 : .10 * Math.sin(Math.PI * ss(.5, .95, u))); // the nose dips in and out of the water
    const Z = V.norm([fw[0] * Math.cos(pt), Math.sin(pt), fw[2] * Math.cos(pt)]), N = rotAx(V.norm([-fw[0] * Math.sin(pt), Math.cos(pt), -fw[2] * Math.sin(pt)]), Z, -roll * .6 + .16 * P.tn * P.lean), ss0 = poseSit(t, clamp(wrapPi(-P.psi) * -.3, -.8, .8) * (1 - P.lean), lean, ps, P.tn), pr = poseProne(P.pad, P.ph);
    const pw = [P.x - fw[0] * .24, y - .14 - .06 * lean + .02 * Math.sin(t * 1.15 - .9), P.z - fw[2] * .24], X = V.cross(N, Z), sitPos = V.sub(pw, V.add(V.mul(N, ss0.pel[1]), V.mul(Z, ss0.pel[2]))), pos = V.lerp([P.x, y - TRIM, P.z], sitPos, sf); if (u >= 0) pos[1] += .10 * Math.sin(Math.PI * ss(.42, .95, u));
    setBoard(pos, Z, N); actor.pose = u < 0 ? poseSitUp(pr, ss0, sit) : u < .68 ? blendPose(ss0, poseLeap(), ss(.40, .66, u)) : blendPose(poseLeap(), pr, ss(.68, 1, u)); heave(actor.pose); actor.shA = .5; return; }
  setBoard([P.x, y - (k ? 0 : P.foamW ? .03 : TRIM), P.z], F, rotAx(N0, F, -roll)); actor.pose = k ? poseDive(k, P.ph) : P.cobS > .02 ? blendPose(poseProne(P.pad, P.ph), poseCobra(1, G.t), ss(0, 1, P.cobS)) : oneArm(poseProne(P.pad, P.ph)); if (P.foamW && P.fst >= 0) { actor.pose = P.fst < .7 ? posePopup(P.fst / .7, toBoard([0, 1, 0])) : poseStand(toBoard([0, 1, 0]), .55, .3 * (inp.l - inp.r), .5, 0, G.t); } if (!k) heave(actor.pose); actor.shA = k ? 0 : .8;
}

// ================= on the beach =================
const mixM = (a, b, t) => { const g = (m, i) => [m[i], m[i + 1], m[i + 2]], Z = V.norm(V.lerp(g(a, 8), g(b, 8), t)), y = V.lerp(g(a, 4), g(b, 4), t), X = V.norm(V.cross(y, Z)); return M4.basis(X, V.cross(Z, X), Z, V.lerp(g(a, 12), g(b, 12), t)); };
function updateWalk(dt) {
  P.wk += dt; rest(.075, dt); actor.leash = null; const dep = depthAt(P.x, P.z), jumping = P.jump >= 0, up = ss(0, .95, P.wk); G.walk = 1;
  if (!jumping) {
    P.psi = wrapPi(P.psi + (inp.r - inp.l) * 2.4 * dt); const vt = P.wk < .8 ? 0 : inp.q ? lerp(4.3, 1.05, ss(.08, .80, dep)) : (inp.u ? 1 : inp.d ? -.55 : 0) * lerp(2.1, 1.0, ss(0, .6, dep)); P.v = damp(P.v, vt, P.wk < 0 ? 3.2 : inp.q ? 3.2 : 7, dt); P.run = damp(P.run || 0, inp.q && P.wk > .8 ? ss(.9, 2.6, P.v) : 0, 6, dt); const nx = P.x + Math.sin(P.psi) * P.v * dt, nz = P.z - Math.cos(P.psi) * P.v * dt;
    if (landH(nx, nz) < 7 && nz < 42 && Math.hypot(nx - 26, nz - 20) > 4.5) { P.x = clamp(nx, -240, 240); P.z = nz; } P.stride = damp(P.stride, clamp(Math.abs(P.v) / 1.9, 0, 1), 8, dt); const g0 = P.gait; P.gait += P.v * dt * lerp(3.1, 2.25 + 1.6 * ss(.1, .6, dep), P.run);
    if (Math.floor(g0 / Math.PI) !== Math.floor(P.gait / Math.PI)) { if (dep > .03) { const rn = P.run, y = seaY(P.x, P.z), fx = Math.sin(P.psi), fz = -Math.cos(P.psi), sd = Math.floor(P.gait / Math.PI) % 2 ? .1 : -.1, x = P.x - fz * sd + fx * .3 * rn, z = P.z + fx * sd + fz * .3 * rn; if (rn > .4) sfx.splash(.22 + .15 * rn); else sfx.stroke(); // every foot that hits the water throws it up
      for (let i = 0; i < 9 + 30 * rn; i++) { const a = rnd(6.28), q = rnd(.4, 1) * (.9 + 1.5 * rn); emit(1, [x + rnd(-.1, .1), y + .03, z + rnd(-.1, .1)], [Math.cos(a) * q + fx * P.v * .35, rnd(.6, 1.9) * (1 + .75 * rn), Math.sin(a) * q + fz * P.v * .35], rnd(.014, .036), .6, .88); } if (rn > .4) for (let i = 0; i < 5; i++) emit(0, [x + rnd(-.2, .2), y + .1, z + rnd(-.2, .2)], [rnd(-.8, .8) + fx, rnd(.6, 1.6), rnd(-.8, .8) + fz], rnd(.08, .18), .5, .5, .4, 4); }
      else { sfx.step(); if (P.run > .5) for (let i = 0; i < 2; i++) { const gy = landH(P.x, P.z); emit(3, [P.x + rnd(-.1, .1), gy + .04, P.z + rnd(-.1, .1)], [rnd(-.4, .4), rnd(.3, .8), rnd(-.4, .4)], rnd(.05, .10), .5, .45, .2, 3); } } }
    if (dep > .95) { P.jump = 0; P.jv = 1; P.x0 = P.x; P.z0 = P.z; if (Math.cos(P.psi) < .25) P.psi = 0; } // deep enough: dive onto the board
  }
  if (P.brk && dep < .05) { newBoard(); UI.say("New board", "Back out there"); sfx.score(.3); }
  if (P.noLeash && !P.noB && !P.loose && dep < .02 && P.wk > 1) { P.noLeash = 0; UI.say("New leash", "Back out there"); sfx.score(.3); }
  if (P.loose && !P.noB) P.noB = 1; if (P.noB) { if (Math.hypot(P.bx - P.x, P.bz - P.z) < 1.5) { P.noB = P.loose = 0; UI.say("Got the board back", ""); sfx.surface(); } else if (jumping || dep > .85) { P.jump = -1; const b = [P.bx, P.bz]; resetP({ x: P.x, z: P.z, psi: P.psi }); P.bx = b[0]; P.bz = b[1]; startSwim("", ""); return; } }
  const s = Math.sin(P.psi), c = Math.cos(P.psi), X = [-c, 0, -s], Z = [s, 0, -c], T = .85; let y = landH(P.x, P.z), k = 1 - up, pose, bm;
  if (jumping) { P.jump += dt; const u = clamp(P.jump / T, 0, 1), sp = Math.max(1.6, P.jv) + .9 * ss(0, .3, u); P.x += s * sp * dt; P.z -= c * sp * dt; k = ss(.12, .72, u); y = lerp(landH(P.x0, P.z0), Math.max(seaY(P.x, P.z), landH(P.x, P.z) + .06), ss(.1, .9, u)) + (.42 + .05 * Math.min(P.jv, 4)) * Math.sin(Math.PI * clamp((u - .1) / .9, 0, 1)); }
  const bodyM = M4.basis(X, [0, 1, 0], Z, [P.x, y, P.z]), w0 = poseWalk(P.gait, P.stride), w = P.run > .02 ? blendPose(w0, poseRun(P.gait, ss(.08, .4, dep)), P.run) : jumping ? poseWalk(P.gait, 1) : w0, pr = poseProne(0, 0);
  if (jumping) { const fly = Object.assign({}, pr, { ftL: [.12, .30, -1.02], ftR: [-.10, .16, -1.08] }), u = P.jump / T; pose = blendPose(w, u < .8 ? fly : blendPose(fly, pr, ss(.8, 1, u)), k); }
  else { const crouch = Object.assign({}, w, { pel: [0, .52, -.18], che: [0, .86, .16], head: [0, 1.06, .30], haL: [.24, .25, .34], haR: [-.24, .25, .34] }), q = 1 - k; pose = q < .5 ? blendPose(pr, crouch, ss(0, .5, q)) : blendPose(crouch, w, ss(.5, 1, q)); }
  const cw = v => V.add(V.add(V.mul(X, v[0]), [0, v[1], 0]), V.mul(Z, v[2])), sway = .02 * Math.cos(P.gait * 2) * P.stride + .03 * P.run * Math.cos(P.gait * 2 + .5), carry = M4.basis(cw(CARRY.X), cw(CARRY.Y), V.norm(cw(CARRY.Z)), V.add([P.x, y + sway, P.z], cw(CARRY.P)));
  const flat = M4.basis(X, [0, 1, 0], Z, [P.x, y + (jumping ? -TRIM * k : Math.max(P.wk < 0 ? .05 : 0, seaY(P.x, P.z) - y) * k), P.z]); actor.X = X; actor.Y = [0, 1, 0]; actor.Z = Z; actor.pos = [P.x, y, P.z]; actor.bodyM = bodyM; actor.board = mixM(carry, flat, jumping ? k : ss(.35, 1, k)); actor.pose = pose; if (P.noB) { const g0 = landH(P.bx, P.bz), wet = g0 < -.05, n = wet ? seaN(P.bx, P.bz) : [0, 1, 0], F = [Math.sin(P.ba), 0, -Math.cos(P.ba)]; actor.board = bodyFrame([P.bx, Math.max(seaY(P.bx, P.bz), g0 + .06), P.bz], V.norm(V.sub(F, V.mul(n, V.dot(F, n)))), n); pose.haR = [-pose.haL[0], pose.haL[1], .06 + .26 * Math.sin(P.gait) * P.stride]; pose.elR = [-.4, -.2, -1]; } actor.shade = 1; actor.sh = [P.x, 0, P.z]; actor.shA = dep > .02 ? .5 : 0;
  if (jumping && P.jump >= T && -landH(P.x, P.z) < .15) { // still on the beach: the board digs in and stops
    P.jump = -1; P.run = 0; P.wk = -.75; P.v = P.jv * .75; P.stride = 0; cam.shake = .7; sfx.thud(); const gy = landH(P.x, P.z); for (let i = 0; i < 16; i++) emit(3, [P.x + rnd(-.4, .4), gy + .05, P.z + rnd(-.5, .5)], [rnd(-1, 1), rnd(.4, 1.5), rnd(-1, 1)], rnd(.06, .16), .7, .5, .3, 3); UI.say("Stuck in the sand", "Jump later, when there is water under you"); return; }
  if (jumping && P.jump >= T) { P.jump = -1; P.run = 0; P.glide = 3; G.state = "PADDLE"; P.v = P.jv + 1.0; P.pad = 0; P.sit = P.idle = P.lean = 0; P.leap = -1; P.foamW = null; P.grace = .4; P.hit = null; P.chg = P.dive = -1; P.held = P.push = 0; sfx.splash(.8); const y1 = seaY(P.x, P.z); for (let i = 0; i < 46; i++) emit(i % 4 ? 1 : 0, [P.x + rnd(-.4, .4), y1 + .05, P.z + rnd(-1, .7)], [rnd(-2.2, 2.2), rnd(.8, 3), rnd(-2, 1)], i % 4 ? rnd(.015, .045) : rnd(.12, .3), rnd(.5, .9), .85, i % 4 ? 0 : .5, i % 4 ? 9.8 : 5); }
}

// ================= riding =================
const repeat = n => Math.pow(.72, n);
function award(id, name, pts, quiet) { if (!R) return; const n = R.n[id] = (R.n[id] || 0) + 1, near = 1 + .45 * Math.exp(-Math.max(0, R.p) / 6), v = Math.round(pts * near * repeat(n - 1) * lerp(.72, 1.25, clamp((R.w.base - 1.2) / 4, 0, 1))); R.pts += v; R.lines.push(name); if (!quiet) UI.trick(name, v, near > 1.2 && id !== "take"); if (v > 70 && id !== "take" && id !== "bt" && id !== "tube" && !G.auto && Math.random() < .5) crowdCheers(); if (id !== "take" && id !== "bt") sfx.score(clamp(v / 150, .2, 1)); }
/* she is happy about a good ride, a tube or a landed air */
function happy(p = 1) { if (G.auto || G.t < (G.hpT || 0) || Math.random() > p || !(G.state === "RIDE" || G.state === "KICK" || G.state === "PADDLE") || P.wm || P.under) return; G.hpT = G.t + 14; const s = pickSay("happy"); UI.speak(VOICES[s].t); if (!clip(s, .5)) sfx.yell(1, .7); }
const XP = () => G.xp && !G.auto;
const judge = pts => 10 * (1 - Math.exp(-pts / 1350));
/* a wave that was only ridden lying down gives no score */
function finishProne(msg) { const x = R.x, z = actor.pos[2]; resetP({ x, z, psi: Math.PI, v: 3, grace: 1 }); if (msg) UI.say(msg, ""); }
function finish(title, clean) {
  if (R.prone) { finishProne(title); return 0; }
  if (R.tubeT > .4) bankTube(clean); const sc = Math.round(judge(R.pts * (clean ? 1 : .82)) * 100) / 100; if (clean && sc >= 4) setTimeout(() => happy(), 600); card = { t: 0, title, clean, score: sc, time: R.t, tube: R.bestTube, lines: R.lines.slice(-9), n: R.n };
  if (!G.auto) { G.scores.push(sc); if (sc > G.best) { G.best = sc; card.pb = true; try { localStorage.setItem("surfgame.best", sc); } catch (e) { } } }
  if (clean && !G.auto) { G.scores.pop(); card = null; kick(title); return sc; } P.x = R.x; P.z = crestZ(R.w, R.x) + 2; if (clean) { W = { t: 0, clean: true, x: R.x, z: crestZ(R.w, R.x) - 2.5 }; G.state = "CARD"; UI.card(card); } return sc;
}
function wipe(title, sub, flip) { if (R) { finish(title, false); if (card) card.sub = sub; } else card = null; const p = actor.pos.slice(), v = R ? [D.dir * R.v * .5, 3.2, 2.5] : [0, 3, 4]; W = { t: 0, p, v, title, sub, x: p[0], z: p[2], flip }; if (flip) { W.v = [D.dir * .6, 2.6, D.c + 2.4]; W.p[1] = Math.max(W.p[1], seaY(p[0], p[2])) + .3; P.sit = 0; } if (!R) UI.say(title, sub, "bad"); G.state = "WIPE"; cam.shake = 1.4; G.slow = .45; sfx.wipe(); for (let i = 0; i < 60; i++) emit(i % 3 ? 1 : 0, p, [rnd(-4, 4), rnd(1, 6), rnd(-3, 4)], i % 3 ? rnd(.02, .06) : rnd(.25, .6), rnd(.7, 1.3), .9, i % 3 ? 0 : .7, i % 3 ? 9.8 : 3); }
function bankTube(ok) { const s = R.tubeT; R.bestTube = Math.max(R.bestTube, s); R.tubeT = 0; if (ok && s > 1.5 && !G.auto) { crowdCheers(); setTimeout(() => happy(), 500); } if (ok) award("tube", s > 3 ? "Deep barrel " + s.toFixed(1) + " s" : "Tube " + s.toFixed(1) + " s", 46 * s * (1 + .20 * s)); }
function endTurn() { // a turn is over: name it and score it
  const r = R.rot, a = Math.abs(r), pw = clamp(R.vMax / 9.5, .5, 1.5), back = R.thx; if (a > .75) {
    const sq = R.snq, sd = D.dir > 0 ? "Backside " : "Frontside "; R.snq = null; const lk = R.t - R.bt < 1.9 ? 1.35 : 1; // regular stance: going right with the wave behind you = backside
    if (back > 2.15) award("cut", back > 2.75 && R.p < 5 ? "Roundhouse cutback" : "Cutback", (back > 2.75 ? 135 : 95) * pw * (R.radT > .3 ? 1.25 : 1));
    else if (sq && r < 0) award(sq.v > 1.15 ? "vert" : "snap", sd + (sq.v > 1.15 ? "vertical" : "") + (sq.v > 1.15 ? sq.rad ? " snap, fins out" : " snap" : "snap"), (sq.rad ? 88 : 66) * (sq.v > 1.15 ? 1.35 : 1) * pw * lk);
    else if (r > 0 && R.m0 < .30) { R.bt = R.t; R.btp = pw; award("bt", "Bottom turn", 16 * pw, a < 1.2); }
    else if (r < 0 && R.m1 > .62) { const link = R.t - R.bt < 1.9 ? 1.35 : 1; award("snap", R.m1 > .9 ? (a > 1.9 ? "Vertical re-entry" : "Off the lip") : "Snap", (R.m1 > .9 ? 78 : 58) * pw * clamp(a / 1.5, .7, 1.5) * link); }
  } R.rot = 0; R.m0 = R.m; R.m1 = R.m; R.vMax = R.v; R.thx = 0; R.radT = 0;
}
function updateRide(dt) {
  const w = R.w; R.t += dt; R.pop += dt; const dir = D.dir; let c = section(w, R.x); R.p = c.p; const fw = faceW(c), Lf = Math.hypot(c.H, fw) * 1.04;
  if (R.air) { updateAir(dt, w); return; } if (R.flo) { updateFloat(dt); return; } R.fgr = Math.max(0, (R.fgr || 0) - dt);
  const pr = R.prone, popping = !pr && R.pop < .6, st = popping ? 0 : dir * (inp.l - inp.r) * (pr ? .55 : 1), Fr = faceFrame(w, R.x, clamp(R.m, -.5, .97)), slope = clamp(Fr.U[1], 0, 1);
  if (pr) { if (inp.act && R.load > 0) { R.held = 1; R.load = Math.min(1, R.load + dt / .42); } else if (R.held) { popUp(); return; } }
  rideSpace(dt); if (G.state !== "RIDE") return; planSection(dt); if (R.flo) { updateFloat(dt); return; } const rad = !pr && inp.e ? 1 : 0; R.radT = (R.radT || 0) + rad * dt;
  // steering. Speed or E lets the board go vertical; E also takes the brake out of the cutback
  const low = ss(.45, -.05, R.m), wmax = 1.45 + 1.60 * clamp(R.v / 9, .25, 1.2); let om;
  if (R.redir > 0) { R.redir -= dt; om = -5.2; }
  else if (Math.abs(st) > .05) { const out = st * R.th > 0 ? Math.abs(R.th) : 0, upw = st > 0, lim = upw ? lerp(.80, 1.34, Math.max(rad, ss(7.5, 11, R.v))) : .75, res = upw ? .96 * ss(lim, lim + .22, out) : rad ? 0 : .82 * ss(.75, 1.15, out) * (1 - ss(1.62, 1.85, out)); om = st * wmax * (1 + .55 * rad) * (1 - (XP() ? 0 : res)); } // resists past a normal turn; keep holding for a cutback
  else if (XP() && !pr) om = 0; // expert: the board goes where it points, nobody brings it back to the middle of the face
  else { const tgt = clamp((lerp(pr ? .34 : .44, .52, R.tube) - R.m) * 1.25, -.42, pr ? .25 : .50), e = wrapPi(tgt - R.th); om = clamp(e * 2.3, -1.9, 1.9); }
  // snap: heading up the face, then steering down again near the top throws the board round
  if (!pr && !(R.sn > 0) && st < -.05 && R.m > .56 && R.v > 5 && R.th > (rad ? .5 : .85)) { R.sn = .7; R.snR = rad; R.snq = { v: Math.max(R.th, R.thUp || 0), rad }; R.snT = R.t; sfx.carve(1); cam.shake = Math.max(cam.shake, .35 + .3 * rad); }
  // back arrow = snap: at once near the top, or loaded while coming up from the bottom turn and thrown as soon as she gets there. Everywhere else it stalls
  { const dn = inp.d && !R.dnP; R.dnP = inp.d; const s = pr || popping || G.auto ? 0 : snapReady(); if (!(R.sn > 0)) { if (s && (dn || s === 1 && inp.d && st > .05 && R.th > .6)) R.arm = 1.5; if (R.arm > 0) { R.arm -= dt; if (!s || st < -.05 && s === 1) R.arm = 0; else if (s === 2) { R.arm = 0; R.snP = .24; R.snH = Math.min(1.42, Math.max(R.th, .2) + .75); R.sn = .7 + R.snP; R.snR = 1; R.snq = { v: Math.max(R.th, R.thUp || 0), rad: 1 }; R.snT = R.t; R.redir = 0; sfx.carve(1); cam.shake = Math.max(cam.shake, .65); } else om = clamp((1.08 - R.th) * 5, -1, 2.4); } } else R.arm = 0; }
  if (R.sn > 0) { R.sn -= dt; const q = R.t - R.snT; if (R.snR && q < R.snP) om = clamp((R.snH - R.th) * 9, -1, 5.5); /* pre-snap: the board goes straight up while head and chest already turn */ else om = -(R.snR ? 9.2 : 7) * ss(0, R.snR ? .10 : .16, R.snR ? q - R.snP : q); /* then it whips round */ if (st >= -.05 && !R.snR || q > .1 && R.th < (R.snR ? -1.35 : -1.05)) { R.sn = 0; if (R.snR && q > R.snP) R.post = .62; } if (!R.snR || q > R.snP * .7) { for (let i = 0; i < (R.snR ? 5 : 3); i++) spray(1.35, Fr, 1.25); snapFan(Fr); } } else if (R.post > 0) { // after the snap: she hangs there folded over the board, the tail still sliding, while the spray flies; then she drops in again. Steering up ends it earlier
    R.post -= dt * (st > .05 && R.post < .40 ? 2.5 : 1); om = clamp((-1.42 - R.th) * 5, -2.5, 2.5); if (R.post > .28) snapFan(Fr); } R.pst = damp(R.pst || 0, R.post > 0 ? 1 : 0, 6, dt); R.slide = damp(R.slide || 0, R.sn > 0 ? (R.snR ? R.t - R.snT < R.snP ? .10 : -.75 : -.25) : R.post > 0 ? -.35 : 0, 9, dt); R.thUp = Math.max((R.thUp || 0) - dt * 1.5, R.th);
  if (R.t < 1.0 && om > 0 && R.m > .35) om *= .25; R.om = damp(R.om, om, R.sn > 0 || R.t - (R.snT || -9) < .75 && om > R.om ? 18 : 8, dt); /* the snap also stops crisply: nose down the face, not back into the white water */
  if (!pr && (Math.sign(R.om) !== Math.sign(R.rot) && Math.abs(R.rot) > .05 && Math.abs(R.om) > .3 || Math.abs(R.om) < .22 && Math.abs(R.rot) > .5)) endTurn(); if (pr) R.rot = 0;
  R.rot += R.om * dt; R.th = wrapPi(R.th + R.om * dt); R.m0 = Math.min(R.m0, R.m); R.m1 = Math.max(R.m1, R.m); R.vMax = Math.max(R.vMax || 0, R.v); R.thx = Math.max(R.thx, Math.abs(R.th));
  // bottom turn: compress on the rail, then the stored drive comes back on the way up
  const load = low * clamp(Math.abs(R.om) / 2.6, 0, 1); R.comp = clamp(R.comp + (load > .25 ? load * 1.6 : 0) * dt, 0, 1); if (R.th > .35 && R.m > .12 && R.comp > 0) { const g = Math.min(R.comp, dt * 2.2); R.comp -= g; R.v += g * 4.2; }
  // speed
  if (R.sn > 0 || R.arm > 0) R.noSt = 1; else if (!inp.d) R.noSt = 0; R.stall = damp(R.stall, inp.d && !R.noSt ? 1 : 0, 6, dt); /* still holding the key after the snap does not brake */ const inTube = R.tube > .5, vt = D.Vp * (.68 + .70 * c.st) * (inp.u || inp.q ? 1.14 : 1) * (pr ? .93 : 1) * (1 + .24 * ss(3.5, 0, R.p) * ss(.9, .4, Math.abs(R.th)) * (R.tube > .5 ? .5 : 1)) * lerp(1, .42, R.stall) * (inTube ? .86 : 1) * lerp(.62, 1, Math.abs(Math.cos(R.th)));
  R.v += (-9.8 * slope * Math.sin(R.th) * .62 + (vt - R.v) * (R.stall > .3 ? 1.5 : .62) - Math.abs(R.om) * .30 + (inp.u || inp.q ? 6.5 * slope * Math.max(0, -Math.sin(R.th) - .25) : 0) - ss(-.25, -1.15, R.m) * R.v * (XP() ? .22 : .62)) * dt; R.v = clamp(R.v, 1.2, 17.5);
  R.x += dir * R.v * Math.cos(R.th) * dt; if ((pr || popping) && R.t < .8 && R.m < .74) R.m += (.82 - R.m) * 5.5 * dt; /* the wave lifts you first */ R.m += R.v * Math.sin(R.th) / Lf * dt * .92 * (R.sn > 0 ? .55 : R.post > 0 ? lerp(1, .22, ss(0, .35, R.post)) : pr ? lerp(.12, 1, ss(.7, 1.8, R.t)) : 1) - (1 - clamp(R.v / 4.5, 0, 1)) * .5 * dt + ss(-.15, -.8, R.m) * D.c * (XP() && !pr ? .16 : .95) / Lf * dt; if (XP() && !pr && R.m < -1.15) { driveOut(); return; } if (R.m < -1.7) R.m = -1.7;
  c = section(w, R.x); R.p = c.p;
  if (pr) { if (R.m > .90) { P.v = 1.5; finishProne("Slid off the back"); return; } if (R.m > .62 && c.a > .5 && R.t > .8) { wipe("Over the falls", "Too high under the lip", true); return; } if (c.b > .35) { const w2 = R.w; finishProne(""); w2.ridden = false; P.foamW = w2; P.hit = w2; UI.say("White water ride", "Space stand up · S let it go"); return; } }
  // at the lip
  if (R.m > .90 && Math.sin(R.th) > .1 && !(R.sn > 0)) { const up = R.v * Math.sin(R.th); if (inp.actT < .45 && up > 3 && R.t > 1) { launch(up); return; } if (XP()) { if (c.a >= .72 && R.t > 1) { lipHit("lip"); return; } if (R.t > .8) { kick(""); return; } } else if (st > .05 && R.t > 1.2 && c.a >= .55) { R.lipT = (R.lipT || 0) + dt; if (R.lipT > .12 && !G.auto) { lipHit("lip"); return; } } else if (st > .05 && R.t > 2.6) { R.lipT = (R.lipT || 0) + dt; if (R.lipT > .17) { kick(R.dang ? "Out over the back" : "Kicked out"); return; } } else if (R.redir <= 0 && R.t > .9) { R.lipT = 0; R.redir = .30; const pw = clamp(up / 8, .3, 1.3); cam.shake = Math.max(cam.shake, .45 * pw); sfx.carve(1); for (let i = 0; i < 40 * pw; i++) spray(1.5, Fr, 1); } }
  else R.lipT = 0;
  R.m = Math.min(R.m, .975);
  // tube
  const cover = D.lip > .72 && R.p < D.Lp * .12 && R.p > -(D.Lt + 1) && R.m < .86 && R.m > -.35; R.tube = damp(R.tube, cover ? 1 : 0, 5, dt); if (cover) { R.tubeT += dt; R.crT = 0; } else if (R.tubeT > 0) { R.crT = (R.crT || 0) + dt; if (R.crT > .35) { if (R.tubeT > .45) { bankTube(true); sfx.cheer(); for (let i = 0; i < 40; i++) emit(0, V.add(actor.pos, [-dir * 2, rnd(.3, 1.4), rnd(-1, 1)]), [dir * rnd(4, 10), rnd(-.3, 1), rnd(0, 2)], rnd(.3, .7), rnd(.6, 1.2), .35, 1.4, .5); } R.tubeT = 0; } }
  if (!R.cw && dir * R.x > CLIFF_X - 38) { R.cw = 1; UI.say("It is closing out", "Ride up and over the back", "bad"); R.dang = true; }
  if (!pr && R.t > 1.2 && !G.auto && !R.fgr) { const k = lipContact(w); R.lc = k ? (R.lc || 0) + dt : 0; if (R.lc > (k === "head" ? .16 : .10)) { lipHit(k); return; } }
  // endings
  const deep = D.lip > .72 ? -(D.Lt + .6) : -1.8; const wet = !R.fgr && (R.p < deep || c.b > .35), qf = (1 - R.m) * faceW(c), ff = Math.max(boreH(c.H, c.p) * 1.15 + .5, c.a * c.H * 1.45) + .15; R.run = false;
  if (wet && qf > ff) R.run = true; // in front of the white water, running for the beach
  else if (wet && R.m < .15 && Math.sin(R.th) < -.45) { const x = R.x, z = crestZ(w, x) + qf; closeRide("Outran the section", true); w.ridden = false; w.on = 1; R = null; resetP({ x, z, psi: Math.PI, v: D.c }); P.foamW = w; P.hit = w; P.fst = .8; return; }
  else if (wet) { wipe(D.dir * w.xb > CLIFF_X - 20 ? "Closed out" : "Caught by the foam", D.dir * w.xb > CLIFF_X - 20 ? "Ride over the back before the cliff" : c.b > .35 && R.p > 0 ? "A section closed out in front of you" : D.lip > .72 ? "Tuck (↑) to race out of the tube" : "Stay ahead of the curl"); return; }
  if (R.m > .84 && c.a > .5 && !R.fgr && R.redir <= 0 && !(R.sn > 0)) { R.hi = (R.hi || 0) + dt; if (R.hi > .5) { lipHit("lip"); return; } } else R.hi = 0;
  if (G.state !== "RIDE" || !R) return; R.far = R.p > (XP() ? 38 : 27) ? R.far + dt : 0; if (R.far > 1.6) { finish("Off the shoulder", true); return; } if (dir * R.x > CLIFF_X + 45) { wipe("Closed out", "Ride over the back before the cliff"); return; } if (crestZ(w, R.x) > -46) { finish("Rode it to the inside", true); return; }
  poseRide(dt, w, c);
}
/* the tail throws a fan of water up over the lip */
/* 2 = near the top, the back arrow snaps now. 1 = climbing after the bottom turn, it is kept until she is up there. 0 = it stalls (also in the tube) */
function snapReady() { if (!R || R.prone || R.air || R.flo || R.tube > .4 || R.v < 4) return 0; return R.m > .52 && R.th > .05 || R.m > .64 && R.th > -.35 ? 2 : R.th > .35 && R.m > -.3 ? 1 : 0; }
function snapFan(Fr) {
  // a wall of water: most of it straight up, well above the lip, the rest in a wide fan down the line; with a cloud of fine mist that hangs a little longer
  const big = R.snR ? 1 : 0, k = clamp(R.v / 8.5, .6, 1.35) * (big ? 1.18 : 1), o = V.mad(V.mad(actor.pos, actor.Z, -.72), actor.Y, .04), n = (big ? R.post > 0 ? 12 * R.post / .62 : 17 : 13) * k; for (let i = 0; i < n; i++) { const line = big && Math.random() < .45, a = line ? rnd(.3, 1.9) : rnd(-.45, .55), h = (line ? rnd(1.8, 6) : rnd(3.6, big ? 10.2 : 8.6)) * k * (1 - .25 * Math.abs(a - .1)), puff = Math.random() < (big ? .34 : .24);
    emit(puff ? 0 : 1, V.add(o, [rnd(-.25, .25), rnd(0, .15), rnd(-.2, .2)]), [D.dir * a * 5.2 * k + Fr.U[0] * h * .3, h, D.c * .75 - (puff && big ? rnd(1.6, 4.4) : rnd(0, 2.6))], puff ? rnd(.12, big ? .30 : .26) : rnd(.012, .044), rnd(.8, 1.5), puff ? big ? .42 : .5 : .95, puff ? big ? 1.0 : .7 : 0, puff ? 7.5 : 9.8, .25); }
}
function spray(k, Fr, big) { const side = Math.sign(R.om) || 1, F = actor.Z, inside = V.add(V.mul(Fr.A, -D.dir * Math.sin(R.th) * side), V.mul(Fr.U, Math.cos(R.th) * side)), p = V.add(V.mad(actor.pos, F, rnd(-.8, -.2)), V.mul(inside, -.15)), sp = (1.6 + R.v * .52) * k * rnd(.55, 1.1), d = V.add(V.add(V.mul(inside, -sp * .85), V.mul(Fr.N, sp * rnd(.25, .75))), V.mul(F, R.v * .30)); d[0] += rnd(-.7, .7); d[1] += rnd(0, 1.2); if (Math.random() < .30) emit(0, p, V.mul(d, .75), rnd(.10, .24) * big, rnd(.45, .9), .55, .9, 5, 1.2); else emit(1, p, d, rnd(.010, .032), rnd(.5, 1), .95, 0, 9.8, .3); }
function poseRide(dt, w, c) {
  const Fr = faceFrame(w, R.x, R.m), yw = R.th + (R.slide || 0), F0 = V.add(V.mul(Fr.A, D.dir * Math.cos(yw)), V.mul(Fr.U, Math.sin(yw))), I = V.add(V.mul(Fr.A, -D.dir * Math.sin(yw)), V.mul(Fr.U, Math.cos(yw)));
  R.bank = damp(R.bank, clamp((R.sn > 0 && R.snR && R.t - R.snT < R.snP ? 0 : R.om) / 3.1, -1, 1) * clamp(R.v / 7, .4, 1.1) * (.92 + .22 * (inp.e ? 1 : ss(9, 12, R.v))), 9, dt); R.bb = damp(R.bb || 0, D.dir > 0 && !R.prone && R.pop > .7 ? ss(.18, .62, R.bank) * ss(.70, .42, R.m) * ss(1.45, 1.05, R.th) * (1 - ss(.55, .95, R.th) * ss(.02, .16, R.m)) : 0, 8, dt); R.bt2 = damp(R.bt2 || 0, D.dir > 0 && !R.prone && R.pop > .7 ? Math.max(R.sn > 0 ? 1 : 0, ss(.15, .5, -R.bank)) * ss(.50, .70, R.m) * (R.post > 0 ? 0 : 1) + (R.post > 0 ? 1 : 0) : 0, R.sn > 0 ? 11 : 7, dt); R.snK = damp(R.snK || 0, R.sn > 0 && R.snR || R.arm > 0 && R.m > .40 ? 1 : 0, R.sn > 0 ? 14 : 5, dt); R.rise = damp(R.rise || 0, D.dir > 0 && !R.prone && R.pop > .7 && !(R.sn > 0) ? ss(.40, .85, R.th) * ss(.0, .14, R.m) * (1 - R.bb) * (1 - R.bt2) * (R.arm > 0 ? ss(.62, .48, R.m) : 1) : 0, 9, dt); const bk0 = R.bank * (1 - .42 * R.bb) /* backside bottom turn: less tilt of the board, more lean of the body */, N = V.norm(V.add(V.mul(Fr.N, Math.cos(bk0)), V.mul(I, Math.sin(bk0)))); const trimUp = .05 + .12 * R.stall; setBoard(V.mad(Fr.P, Fr.N, .02 + .10 * Math.abs(R.bank)), V.mad(F0, N, trimUp), N);
  // body: legs work against the board, head stays closer to vertical, whole body leans into the turn
  const up = V.norm(V.add(V.add(V.mul(actor.Y, .55), [0, .50, 0]), V.mul(I, R.bank * .70))), u = toBoard(up); u[1] = Math.max(u[1], .55); const lu = V.norm(u), side = Math.sign(V.dot(I, actor.X)) || 1;
  const turn = Math.abs(R.bank), ext = clamp(R.v * Math.sin(R.th) * .09, 0, .35) * (1 - turn), stI = D.dir * (inp.l - inp.r) * (R.prone ? 0 : 1), low = ss(.55, .10, R.m), rise = ss(.35, .9, Math.sin(R.th)) * (1 - low), top = ss(.66, .86, R.m) * ss(.2, .7, turn);
  // low in the bottom turn, long on the way up, low again when the board comes round at the top; small pumps in between
  const want = clamp(.34 + .78 * turn * low + .45 * top + .55 * R.tube + .22 * (inp.u ? 1 : 0) + .2 * R.stall - .34 * rise - ext * .5 + .09 * Math.sin(G.t * 3.4) * (1 - turn) * (1 - R.tube), .02, 1.08); R.crouch = damp(R.crouch, want, want > R.crouch ? 9 : 6, dt);
  // a turn starts in the front arm and the eyes, then the chest, then the hips, the board comes last
  R.lead = damp(R.lead || 0, clamp(stI * D.dir * 1.15 + R.bank * side * .25 - .5 * side * (R.slide || 0), -1.2, 1.2), 13, dt); R.tw = damp(R.tw, R.lead * .95 - .12 * R.stall, 7.5 + 4 * Math.abs(R.slide || 0), dt); R.hip = damp(R.hip || 0, R.tw, 5.5, dt);
  let pose = R.prone ? poseCobra(R.load || 0, G.t) : R.pop < .6 ? posePopup(R.pop / .6, lu) : poseStand(lu, R.crouch, R.tw, clamp(.18 + turn * .55 + .3 * rise - R.tube * .5, 0, 1), R.tube, G.t, { lead: R.lead, hip: R.hip });
  if (R.bb > .01) pose = blendPose(pose, poseBackBottom(lu, pose, G.t), R.bb); if (R.rise > .01) pose = blendPose(pose, poseBackRise(lu, pose, G.t), R.rise); if (R.bt2 > .01) pose = blendPose(pose, blendPose(R.snK > .01 ? blendPose(poseBackTop(lu, pose, G.t), posePreSnap(lu, pose, (a, b, c) => toBoard(V.norm([-D.dir * a, b, c]))), R.snK) : poseBackTop(lu, pose, G.t), poseBackSnap(lu, pose, V.norm(toBoard(V.norm([-D.dir * lerp(-.45, .30, R.pst || 0), -.80, .52]))), (a, b, c) => toBoard(V.norm([-D.dir * a, b, c]))), ss(.45, -.55, R.th)), R.bt2); const drag = R.bb > .1 || R.prone || R.slide < -.1 ? 0 : ss(.40, .80, turn) * ss(.75, .45, R.m) * ss(.55, .95, R.crouch) * (R.pop > .7 ? 1 : 0); if (drag > 0) { const k = side > 0 ? "haL" : "haR", sh = side > 0 ? 1 : -1; pose[k] = V.lerp(pose[k], [sh * .64, .02, .16], drag); } // hand towards the water in the deep part of the turn
  if (R.stall > .1 && drag <= 0 && !R.prone) pose.haR = V.lerp(pose.haR, [toBoard(I)[0] > 0 ? .55 : -.55, .55, -.45], R.stall * .8); actor.pose = pose; actor.shade = 1 - .28 * R.tube; actor.shA = 1;
  // take-off: the board drops in and throws water out on both sides next to the chest
  if ((R.prone || R.pop < .7) && R.t < 2.2) for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, pf = Math.random() < .4; emit(pf ? 0 : 1, V.mad(V.mad(actor.pos, actor.X, s * .24), actor.Z, rnd(-.7, .35)), V.add(V.add(V.mul(actor.X, s * rnd(1.2, 3.2)), [0, rnd(1, 3), D.c * rnd(.7, 1.05)]), V.mul(actor.Z, rnd(0, 1.5))), pf ? rnd(.10, .24) : rnd(.012, .035), rnd(.4, .8), pf ? .55 : .9, pf ? .8 : 0, pf ? 6 : 9.8); }
  // spray, track, wash behind the board
  const n = turn > .28 ? (turn - .2) * R.v * 26 * dt : 0; for (let i = 0; i < Math.floor(n + Math.random()); i++) spray(.6 + turn * .75, Fr, 1); if (Math.random() < R.v * dt * 1.6) emit(0, V.mad(actor.pos, actor.Z, -.85), [rnd(-.4, .4), rnd(.2, .9), rnd(-.4, .4)], .09, .5, .5, .5, 2);
  if (turn > .5 && Math.random() < dt * 5) sfx.carve(turn); R.trT = (R.trT || 0) - dt; const wd = .11 + .20 * turn; if ((R.bt2 || 0) > .35) R.gap = true; /* in the snap the spray is the track */ if (R.trT <= 0) { R.trT = .035; const tl = V.mad(actor.pos, actor.Z, -.65), t2 = R.x - (actor.pos[0] - tl[0]); trail.push({ w, x: t2, m: R.m - Math.sin(R.th) * .65 / Math.hypot(c.H, faceW(c)), sx: -Math.sin(R.th) * D.dir, sy: Math.cos(R.th), wd, al: .62 + .38 * turn, age: 0, k: G.t * 5, gap: R.gap }); R.gap = false; }
}
function launch(up) { R.redir = 0; if (Math.abs(R.rot) > .75) endTurn(); R.rot = 0; const vy = clamp(2.8 + up * .52, 3.6, 8.2); R.air = { y: 0, vy, spin: 0, w: 0, t: 0, top: 0, th0: R.th, T: 2 * vy / 9.8 }; inp.actT = 9; sfx.splash(.5); UI.toast("Spin with ← →"); const Fr = faceFrame(R.w, R.x, .95); for (let i = 0; i < 26; i++) spray(1.2, Fr, 1); }
function updateAir(dt, w) {
  const a = R.air, dir = D.dir; a.t += dt; a.vy -= 9.8 * dt; a.y += a.vy * dt; a.top = Math.max(a.top, a.y); R.x += dir * R.v * .72 * dt; R.p = section(w, R.x).p; const st = dir * (inp.l - inp.r), left = Math.max(0, (a.vy + Math.sqrt(Math.max(0, a.vy * a.vy + 19.6 * Math.max(a.y, 0)))) / 9.8);
  const good = -.55, near = wrapPi(good - (a.th0 + a.spin)); if (Math.abs(st) > .05) a.w = damp(a.w, st * 6.4, 7, dt); else a.w = damp(a.w, clamp(near / Math.max(left, .16), -5.5, 5.5), 9, dt); a.spin += a.w * dt; R.th = a.th0 + a.spin; R.m = lerp(.97, .80, clamp(a.t / a.T, 0, 1));
  const Fr = faceFrame(w, R.x, R.m), flat = V.norm([dir, 0, 0]), sea1 = V.norm([0, .35, -1]), F = V.add(V.mul(flat, Math.cos(R.th)), V.mul(sea1, Math.sin(R.th))), k = ss(.8, 0, a.y), N = V.norm(V.lerp(V.norm([0, 1, .35]), Fr.N, k)), base = V.mad(Fr.P, Fr.N, .04);
  setBoard([base[0], base[1] + Math.max(a.y, 0), base[2] + .35 * Math.sin(Math.PI * clamp(a.t / a.T, 0, 1))], V.sub(F, V.mul(N, V.dot(F, N))), N); actor.shA = ss(2, 0, a.y); const u = V.norm(toBoard(V.norm(V.add(V.mul(actor.Y, .8), [0, .4, 0])))); R.crouch = damp(R.crouch, a.t < a.T * .7 ? 1.0 : .55, 8, dt); const ps = poseStand(u, R.crouch, clamp(a.w * .10, -.8, .8), .55, 0, G.t); if (a.top > .5) { const g = ss(.15, .35, a.t) * ss(a.T, a.T * .72, a.t); ps.haR = V.lerp(ps.haR, [-.24, .09, .02], g); } actor.pose = ps; actor.shade = 1;
  if (a.y <= 0 && a.vy < 0) { const err = Math.abs(wrapPi(good - R.th)), turns = Math.abs(a.spin); R.air = null; R.gap = true; if (err > 1.25) { wipe("Dug a rail", "Land with the nose pointing down the line"); return; } R.th = wrapPi(R.th); R.m = .80; R.rot = 0; R.om = 0; R.v = clamp(R.v * .92 + 1, 5, 15); cam.shake = .5; sfx.splash(.7); const f = turns > 5.2 ? "360 air" : turns > 2.9 ? "Air reverse" : "Air"; award("air" + f, f + "  " + a.top.toFixed(1) + " m", 70 + a.top * 62 + Math.max(0, turns - 1.6) * 42); setTimeout(() => happy(.7), 250); for (let i = 0; i < 30; i++) emit(i % 2, V.add(actor.pos, [rnd(-.6, .6), .05, rnd(-.4, .4)]), [rnd(-2.5, 2.5), rnd(.8, 3), rnd(-1, 2.5)], i % 2 ? rnd(.02, .05) : rnd(.15, .4), .7, .8, .5, 7); }
}
/* pitched over the falls: nose digs in, the tail comes over the head, surfer and board turn over together */
function poseFlip(dt) {
  for (let i = 0; i < 3; i++) W.p[i] += W.v[i] * dt; W.v[1] -= 9.8 * dt; G.slow = damp(G.slow, 1, .5, dt); const u = W.t / 1.05, an = -(.35 + 4.9 * ss(0, 1, u)), F = [0, Math.sin(an), Math.cos(an)], N = [0, Math.cos(an), -Math.sin(an)], y = seaY(W.p[0], W.p[2]); W.p[1] = Math.max(W.p[1], y - .25);
  setBoard(W.p.slice(), F, N); const pr = poseProne(0, 0), f = ss(.15, .7, u); actor.pose = blendPose(pr, Object.assign(poseTumble(W.t * 2), { pel: [0, .30, -.10], che: [0, .42, .34], head: [0, .52, .56], ftL: [.16, .75, -.85], ftR: [-.14, .95, -.70] }), f * .85); actor.board = M4.basis(actor.X, actor.Y, actor.Z, V.mad(W.p, actor.Y, -.35 * f)); actor.shA = 0; actor.shade = 1;
  if (Math.random() < dt * 60) emit(0, V.add(W.p, [rnd(-.8, .8), rnd(-.2, .4), rnd(-.8, .4)]), [rnd(-1, 1), rnd(0, 2), W.v[2] * .7], rnd(.15, .4), .7, .6, .6, 5); if (u > .45 && !W.dug) { W.dug = 1; sfx.splash(1); cam.shake = 1; for (let i = 0; i < 40; i++) emit(i % 3 ? 1 : 0, [W.p[0] + rnd(-.5, .5), y, W.p[2] + .8], [rnd(-2.5, 2.5), rnd(1.5, 5), rnd(-1, 3)], i % 3 ? rnd(.02, .05) : rnd(.2, .5), 1, .9, .5, i % 3 ? 9.8 : 5); }
}
function updateWipe(dt) {
  W.t += dt; if (W.flip && W.t < 1.05) { poseFlip(dt); return; } if (W.flip) { if (G.real && !card) { const p = W.p.slice(); resetP({ x: p[0], z: p[2] }); washed("", "", null, 1.15, { deep: D.H > 1.7, lost: true }); return; } W.flip = false; W.spl = 0; W.t = .3; } G.slow = damp(G.slow, 1, 1.6, dt); for (let i = 0; i < 3; i++) W.p[i] += W.v[i] * dt; W.v[1] -= 9.8 * dt; const y = seaY(W.p[0], W.p[2]); if (W.p[1] < y - .3) { if (!W.spl) { W.spl = 1; sfx.splash(1); for (let i = 0; i < 40; i++) emit(i % 2, [W.p[0], y, W.p[2]], [rnd(-3, 3), rnd(2, 6), rnd(-3, 3)], i % 2 ? rnd(.02, .06) : rnd(.2, .5), 1, .9, .6, i % 2 ? 9.8 : 5); } W.v = [W.v[0] * .94, (y - .45 + .25 * Math.sin(W.t * 5) - W.p[1]) * 3, D.c * .5]; }
  if (W.spl && W.t < 2 && Math.random() < dt * 40) emit(0, [W.p[0] + rnd(-1.4, 1.4), y + .1, W.p[2] + rnd(-1.2, 1.2)], [rnd(-1, 1), rnd(.3, 1.6), 1], rnd(.3, .7), .9, .6, .6, 2);
  const r = W.spl ? 1.3 + (W.rs = (W.rs || W.t * 2.6) + dt * 1.2) : W.t * 2.6 + 1.3, F = V.norm([Math.sin(r * .6), Math.cos(r), Math.sin(r)]), N0 = V.norm([Math.cos(r * .8), Math.sin(r * 1.1), -Math.cos(r)]), N = V.norm(V.sub(N0, V.mul(F, V.dot(N0, F)))); setBoard(W.p.slice(), F, N); actor.pose = poseTumble(W.t * .8); actor.bodyM = actor.board; actor.shA = 0; actor.shade = 1;
  const bq = W.t * 3.2, bp = [W.p[0] - D.dir * 1.6 * Math.min(1, W.t * 1.5), Math.max(y + .05, W.p[1] + 1.5 * Math.sin(Math.min(W.t, 1) * Math.PI)), W.p[2] + 1.1]; const f = W.spl ? Math.max(0, 1 - W.t * .5) : 1; actor.board = M4.basis(V.norm([Math.cos(bq * f), Math.sin(bq * f) * f, 0]), V.norm([-Math.sin(bq * f) * f, Math.cos(bq * f), 0]), [0, 0, 1], bp);
  if (!G.auto && R && card && W.t > (W.lip ? .8 : 1.9)) { // no cut: the score shows while you are washed around or swim for the board
    G.slow = 1; UI.card(card); G.cardT = 4.2; card = null; const lw = W.lip || (waves.includes(R.w) && Math.abs(crestZ(R.w, W.p[0]) - W.p[2]) < 6 ? R.w : null), hit = !!W.lip, bk = W.brk, p = W.p; R = null; resume(p[0], p[2]); P.grace = 2.5; P.bx = p[0] - D.dir; P.bz = p[2] + 1.5; if (lw) lw.ridden = true;
    if (hit && G.real) washed("", "", lw, .95, { deep: D.H > 1.7, lost: true, k: bk ? 2.2 : 1 }); else if (hit) washed("", "", lw, .8); else startSwim("", "", 1); return; }
  if (W.t > 2.3) { G.slow = 1; if (card && R) { G.state = "CARD"; W.clean = false; UI.card(card); } else { const p = W.p; resume(p[0], p[2]); P.grace = 2.5; startSwim("", "", 1); } }
}
function updateCard(dt) { card.t += dt; W.t += dt; if (W.clean) { P.x = W.x; W.z -= .3 * dt; P.z = W.z; P.psi = damp(P.psi, 0, 3, dt); P.pad = P.v = 0; P.dive = P.chg = -1; P.held = 0; P.catchW = null; if (W.t < dt * 1.5) P.psi = D.dir * 1.2; const s = Math.sin(P.psi), y = seaY(P.x, P.z), sit = poseProne(0, 0); setBoard([P.x, y - TRIM, P.z], [s, .04, -Math.cos(P.psi)], [0, 1, 0]); actor.pose = blendPose(poseStand([0, 1, 0], .6, 0, .3, 0, G.t), sit, ss(.1, .9, W.t)); actor.shade = 1; } else updateWipeIdle(dt); if (card.t > (G.auto ? 3 : 6)) endCard(); }
function updateWipeIdle(dt) { const y = seaY(W.p[0], W.p[2]); W.p[1] = damp(W.p[1], y - .1, 4, dt); W.p[2] += D.c * .2 * dt; setBoard(W.p.slice(), [0, .25, -1], [0, 1, .25]); actor.pose = Object.assign(poseProne(0, 0), { head: [0, .62, .38], che: [0, .38, .24] }); }
function endCard() { UI.card(null); card = null; if (G.auto) { startAuto(); return; } if (G.mode === "heat" && G.clock <= 0) { UI.end(); return; } const q = W && (W.clean ? [W.x, 0, W.z] : W.p) || [P.x, 0, P.z]; const cl = !W || W.clean; resume(q[0], q[2]); P.grace = 2; if (!cl && G.real) startSwim(); }

// ================= cameras =================
const gyAt = p => seaY(p[0], p[2]);
function updateCamera(dt) {
  const p = actor.pos, dir = D.dir; let e, a, fov = .92, k = 5, roll = 0; const portrait = innerWidth < innerHeight;
  if ((G.state === "RIDE" || (G.state === "WIPE" && R)) && R) {
    const mode = G.auto ? (Math.floor(R.t / 5) % 2 ? 1 : 0) : G.camMode, H = R.w.H; if (mode === 0) { // chase: low, beside the wall
      const tb = R.tube, cut = ss(1.7, 2.6, Math.abs(R.th)); const nr = ss(4.5, 1.5, R.p); e = [p[0] - dir * lerp(clamp(R.p + 2, 2.6, 4.9), 2.5, tb), p[1] + lerp(1.55 + .10 * H, .80, tb), p[2] + lerp(2.9 + 1.6 * nr, -.10, tb)]; a = [p[0] + dir * lerp(3.2, 6, tb) * (1 - .8 * cut), p[1] + lerp(.65, .75, tb), p[2] - lerp(.9, .0, tb)]; fov = lerp(1.0, 1.22, tb) + clamp((R.v - 8) * .018, 0, .14); { const q = Math.max(ss(5.5, 2.5, R.p), .6 * ss(.9, 1.3, Math.abs(R.th))) * (1 - ss(.1, .5, tb)); if (q > 0) { e = V.lerp(e, [p[0] + dir * 1.4, p[1] * .6 + 1.7, Math.max(p[2], crestZ(R.w, R.x) + H * 1.5) + 4.2 + .5 * H], q); a = V.lerp(a, [p[0] - dir * .2, p[1] + .5, p[2]], q); } } roll = -R.bank * .06 * dir; k = 7; }
    else if (mode === 1) { e = [p[0] + dir * 5.5, 1.5 + .42 * H, crestZ(R.w, R.x) + 9.5 + 1.8 * H]; a = [p[0] - dir * 1.2, .5 * H + .3, p[2]]; fov = .82; }
    else { e = [p[0] + dir * 6.2, p[1] + 1.1, p[2] + 2.7]; a = [p[0] - dir * 1, p[1] + .75, p[2] - .4]; fov = .92; }
    if (R.air) { a[1] = lerp(a[1], p[1] + .3, .5); } cam.blend = Math.min(1, (cam.blend || 0) + dt * .9); if (cam.blend < 1) k = lerp(1.6, k, cam.blend);
  } else if (G.state === "KICK" && K && K.lose) { e = [p[0] - dir * 6.4, Math.max(p[1] * .5, 0) + 2.1, p[2] - 2.4]; a = [p[0] + dir * .4, Math.max(p[1] + .2, .3), p[2]]; k = 4; fov = .98; }
  else if (G.state === "KICK") { e = [p[0] - dir * 5.2, Math.max(p[1], 0) + 1.7, p[2] - 1.6]; a = [p[0] + dir * .6, p[1] + .55, p[2]]; k = 2.8; fov = .92; }
  else if (G.state === "BAIL") { e = B.thr ? (B.t > .62 ? [p[0] - dir * 2.5, Math.max(B.w.H, 1) + 2.0, crestZ(B.w, p[0]) - 7.5] : [p[0] + dir * 1.5, 1.9, crestZ(B.w, p[0]) + B.w.H * 1.7 + 5]) : [p[0] - dir * 3.6, 1.6, p[2] + 4.4]; a = [p[0], Math.max(p[1] - .3, .1), p[2]]; k = B.thr && B.t < .62 ? 9 : 3.4; fov = .95; }
  else if (G.state === "WIPE" || (G.state === "CARD" && W)) { const q = W.p || p; e = W.lip ? [q[0] + dir * 3.2, 1.9, q[2] + 7.5] : W.flip || W.dug ? [q[0] - dir * 6.5, 2.2, q[2] + 2.8] : W.clean ? [q[0] - dir * 5, 3.0, q[2] - 6.5] : [q[0] - dir * 4, 3.0, q[2] + 7]; a = [q[0], W.clean ? .9 : W.lip ? Math.max(.4, q[1]) : .4, q[2]]; k = W.lip ? 6 : 2.2; }
  else {
    const s = Math.sin(P.psi), c = Math.cos(P.psi); P.popC = P.popT >= 0 ? .7 : Math.max(0, (P.popC || 0) - dt); if (P.popC > 0 && G.state === "PADDLE" && !P.wm && !busy()) { const x = p[0] - dir * 4.2, z = P.z - 1.2; e = [x, Math.max(seaY(x, z), 0) + 1.3, z]; a = [p[0], p[1] + .3, P.z - .1]; k = 7; fov = .88; } // stays at the side while he comes out behind the wave
    else if (G.state === "WALK") { const y = p[1]; e = [p[0] - s * 4.4 + c * .9, Math.max(y, 0) + 2.05, P.z + c * 4.4 + s * .9]; a = [p[0] + s * 2, Math.max(y, 0) + 1.05, P.z - c * 2]; k = 2.6; fov = .92; }
    else if (busy()) { const u = P.cu = damp(P.cu || 0, diveCam(), 14, dt), sd = -dir; e = [p[0] + sd * lerp(4.0, 3.6, u), lerp(1.05, p[1] + .18, u), P.z - .9 + .6 * u]; a = [p[0], lerp(.55 + .2 * Math.max(P.chg, 0), p[1] + .30, u), P.z - .15]; k = P.chg >= 0 ? 4 : 9; fov = .86; }
        else if (P.wm && P.heldMax > 1) { const M = P.wm, q = M.e, r = q * .22; const lift = M.seq[M.i][0] === "lift"; e = lift ? [p[0] + dir * 3.4, Math.max(0, gyAt(p)) + 1.3, p[2] + 4.6] : [p[0] + 2.8 * Math.cos(r), Math.min(p[1] + .25, gyAt(p) - .5), p[2] + 2.8 * Math.sin(r)]; a = p.slice(); k = lift ? 5 : 7; fov = lift ? .95 : 1.05; roll = lift ? 0 : .26 * Math.sin(q * .9); }
    else if (P.under) { e = [p[0] + 3.3, p[1] + .1, p[2]]; a = p.slice(); k = 5; fov = 1.0; roll = P.under.roll; }
    else if (P.swim) { const S = P.swim, dp = ss(.45, .9, S.dep); e = [p[0] + dir * lerp(2.6, 3.2, dp), lerp(1.75, p[1] + .1, dp), P.z + lerp(4.4, .6, dp)]; a = [lerp((p[0] + P.bx) / 2, p[0], dp), lerp(.15, p[1], dp), lerp((P.z + P.bz) / 2 - .6, P.z, dp)]; k = 5; fov = .95; }
    else { // paddling or sitting: looks to where the surfer goes, but the incoming wave stays in the picture, towards the edge. Turning with left / right swings the view a bit further to that side
      const w = P.pk, fw = w ? clamp(Math.atan2(w[0] - p[0], Math.max(6, P.z - w[2])), -.55, .55) : 0, half = Math.atan(Math.tan(cam.fov / 2) * (portrait ? 1.35 : 1) * RW / RH), df = wrapPi(P.psi - fw), ad = Math.abs(df); if (!P.cs || ad < 2.5 && ad > .25) P.cs = ad < 2.5 && ad > .25 ? Math.sign(df) : D.dir;
      const inp0 = busy() || P.foamW ? 0 : inp.r - inp.l; P.cp = damp(P.cp || 0, inp0, inp0 ? 2.2 : 1.5, dt); P.cw = damp(P.cw === undefined ? fw : P.cw, fw, 1.2, dt); P.co = damp(P.co || 0, P.cs * half * .74 * ss(.05, 1.25, ad), 1.5, dt); const f = P.cw + clamp(P.co + .38 * P.cp, -half * .74 - .24, half * .74 + .24), back = ss(.35, -.25, c), F = [Math.sin(f), 0, -Math.cos(f)], r = lerp(5.9, 7.1, back);
      e = [p[0] - F[0] * r, lerp(2.15, 2.35, back), P.z - F[2] * r]; a = [p[0] + F[0] * lerp(4.6, 3, back), lerp(.35, .95, back), P.z + F[2] * lerp(4.6, 3, back)]; k = 3.4; let up = 0; for (const t of [.25, .45, .65, .85]) up = Math.max(up, (seaY(lerp(p[0], e[0], t), lerp(P.z, e[2], t)) + .42 - lerp(p[1] + .3, e[1], t)) / t); if (up > 0) { e[1] += Math.min(up, 7); k = 4.5; } if (P.held > 0) { e[1] = 3; a = [p[0], .3, P.z]; } }
  }
  if (portrait) { const q = V.sub(e, a); if (!(R && R.tube > .4)) e = V.add(a, V.mul(q, 1.18)); }
  if (cam.cut) { cam.eye = e; cam.at = a; cam.cut = false; } else { // follow in the surfer's frame so speed causes no lag
    const mv = cam.last ? V.sub(p, cam.last) : [0, 0, 0]; if (V.len(mv) < 3) { const fy = R ? .35 : 0; cam.eye = V.add(cam.eye, [mv[0], mv[1] * fy, mv[2]]); cam.at = V.add(cam.at, [mv[0], mv[1] * fy, mv[2]]); } const q = 1 - Math.exp(-k * dt); cam.eye = V.lerp(cam.eye, e, q); cam.at = V.lerp(cam.at, a, Math.min(1, q * 1.4)); }
  cam.last = p.slice(); cam.fov = damp(cam.fov, fov, 4, dt); cam.roll = damp(cam.roll, roll, 5, dt); cam.shake = Math.max(0, cam.shake - dt * 1.9);
  const gy = seaY(cam.eye[0], cam.eye[2]), lo = landH(cam.eye[0], cam.eye[2]), diving = busy() && G.state === "PADDLE"; if (!diving) P.cu = 0; if (diving) { const u = P.cu; if (P.dive >= 0) cam.eye[1] = lerp(Math.max(cam.eye[1], gy + .3), Math.min(p[1] + .2, gy - .42), u); else cam.eye[1] = Math.max(cam.eye[1], gy + .4); if (cam.eye[1] < lo + .22) cam.eye[1] = lo + .22; } else if (G.state === "PADDLE" && P.wm && P.heldMax > 1 && P.wm.e > .25) { const lift = P.wm.seq[P.wm.i][0] === "lift"; cam.eye[1] = Math.max(lift ? Math.max(cam.eye[1], gy + .5) : Math.min(cam.eye[1], gy - .35), lo + .25); } else if (G.state === "PADDLE" && (P.under || P.swim && P.swim.dep > .5)) cam.eye[1] = Math.max(Math.min(cam.eye[1], gy - (P.under ? .3 : .2)), lo + .25); else if (!(R && R.tube > .3)) cam.eye[1] = Math.max(cam.eye[1], gy + .55, lo + .6);
}

/* 0 = camera above water, 1 = down with the surfer. In very shallow water it stays above. */
function diveCam() { if (P.dive < 0) return 0; const T = diveTime(P.dq), deep = ss(.65, .95, depthAt(P.x, P.z)); return (P.stuck ? (P.stuck.t > 0 ? 1 : ss(.95, .72, P.dive / T)) : ss(.10, .22, P.dive / T) * ss(.92, .82, P.dive / T)) * deep; }

// ---- spray and mist thrown by the waves themselves
function waveSpray(dt) {
  const px = actor.pos[0]; for (const w of waves) {
    if (Math.abs(crestZ(w, px) - actor.pos[2]) > 75) continue; const hb = w.H * D.fm; for (let i = 0; i < Math.floor((26 + 60 * D.pow) * dt + Math.random()); i++) { const x = px + rnd(-20, 20), c = section(w, x), h = boreH(c.H, c.p); if (c.b < .6 || h < .22 || c.p > -9) continue; emit(Math.random() < .55 ? 0 : 1, [x, h * rnd(.4, 1.05), crestZ(w, x) + rnd(-.3, h)], [rnd(-1, 1), rnd(1, 3.2) * Math.sqrt(h), D.c + rnd(-.5, 1.8)], Math.random() < .5 ? rnd(.10, .3) * (.7 + .5 * D.pow) : .03, rnd(.5, .9), .6, .5, 7); }
    if (w.on < .3 || Math.abs(w.xb - px) > 60) continue; const s = w.on * D.lip * clamp(w.H / D.H, 0, 1);
    const N = (n) => Math.floor(n * dt + Math.random()); for (let i = 0; i < N(150 * s); i++) { const p = -rnd(0, D.Lt + 9), x = w.xb + D.dir * p, c = section(w, x), z0 = crestZ(w, x), T = c.H * 1.5; const cave = p > -D.Lt * .8; if (cave) emit(0, [x, .15, z0 + T + rnd(0, .7)], [D.dir * rnd(-1, 2), rnd(1.5, 4.8) * Math.sqrt(w.H / 3), D.c + rnd(0, 2)], rnd(.22, .55), rnd(.6, 1.1), .75, .9, 7); else emit(Math.random() < .7 ? 0 : 1, [x, hb * rnd(.5, 1.1), z0 + rnd(-1, hb)], [rnd(-1, 1), rnd(1, 4.2) * Math.sqrt(w.H / 3), D.c + rnd(-1, 1.5)], Math.random() < .7 ? rnd(.2, .6) : .04, rnd(.6, 1.2), .7, .9, 6); }
    for (let i = 0; i < N(75 * w.on); i++) { const p = rnd(-1, D.Lp * 1.6), x = w.xb + D.dir * p, c = section(w, x), sz = Math.random(); emit(sz < .5 ? 0 : 1, [x, c.H * 1.01, crestZ(w, x) + rnd(-.2, .2) + c.a * .4], [rnd(-.5, .5), rnd(.8, 2.4), D.c - rnd(2, 4.6)], sz < .5 ? rnd(.10, .26) : rnd(.015, .035), rnd(.6, 1.3), sz < .5 ? .30 : .8, .9, sz < .5 ? 2 : 7); } // offshore wind on the lip
  }
}

// ================= autopilot (title screen, tests) =================
function startAuto() { newBoard(); G.auto = true; G.mode = "free"; seedCrowd(); resetP({ x: -D.dir * 90, z: LINEUP_Z + 2 }); waves = []; SET.q = []; SET.end = 99; const w = addWave(LINEUP_Z - 2 - D.K * P.x, 1.05, P.x - D.dir * 7.5); w.grow = w.amp = 1; w.H = w.base; P.psi = Math.PI; actor.pos = [P.x, 1, P.z]; takeWave(w, .84); R.t = .6; R.load = 1; popUp(); R.t = 0; R.th = -.75; R.v = 7.5; cam.cut = true; R.plan = 0; }
function autopilot() {
  inp.l = inp.r = inp.u = inp.d = 0; inp.q = inp.e = 0; if (G.state === "RIDE") inp.act = 0; if (G.state === "WALK") { inp.u = inp.q = 1; const d = depthAt(P.x, P.z); if (d > .3 && P.v > 1.2 && P.jump < 0 && P.wk > 1) { inp.act = 1; onAct(); inp.act = 0; } } else if (G.state === "CARD" && !G.auto && card.t > 1) { UI.card(null); card = null; toLineup(); } else if (G.state === "PADDLE") { const f = P.thr && P.thr.blue ? null : P.foam, out = P.z > LINEUP_IDEAL + 3; if (P.under) { const a = P.under.a; if (Math.abs(a) > .15) inp[a > 0 ? "l" : "r"] = 1; if (Math.abs(a) < 1.2) inp.u = 1; return; } if (P.swim) { const F = P.foam; inp.act = F && !F.hit && F.T < 1.7 ? 1 : 0; const e = wrapPi(Math.atan2(P.bx - P.x, -(P.bz - P.z)) - P.psi); if (Math.abs(e) > .2) inp[e > 0 ? "r" : "l"] = 1; else inp.u = 1; inp.d = 1; return; } if (P.wm) return; if (P.thr && P.thr.blue && P.dive < 0 && out) { if (P.chg < 0 && P.thr.T < 1.9) { inp.act = 1; onAct(); } if (P.chg >= 0) inp.act = P.thr.T < .85 ? 0 : 1; if (P.chg >= 0) return; } if (P.foamW) { inp.d = 1; return; }
    if (P.chg >= 0) { inp.act = !f || f.hit || f.T < 1.0 ? 0 : 1; return; } if (f && !f.hit && f.d > 0 && f.T < 2.1 && P.dive < 0 && Math.abs(P.psi) < .5) { inp.act = 1; onAct(); return; }
    if (!out && P.next && P.next.w.px !== undefined && !P.next.w.tk) P.x += clamp(P.next.w.px + D.dir * 7.5 - P.x, -.02, .02); const n = P.next, go = !out && n && n.w.m > .8 && !n.w.tk && n.T < 7, e = wrapPi((go ? Math.PI : 0) - P.psi); if (Math.abs(e) > .12) inp[e > 0 ? "r" : "l"] = 1; if (out) inp.u = 1; if (go && n.T < 2.0 && Math.abs(e) < .5) inp.q = 1; if (P.sit > .4 && Math.abs(e) > .3 && !out) inp.d = 1; }
  else if (G.state === "RIDE" && R.prone) { if (R.t > .6) { R.load = 1; popUp(); } }
  else if (G.state === "RIDE" && !R.air) { const set = v => { if (v * D.dir > 0) inp.l = 1; else inp.r = 1; }; if (R.t < 1.1) return; if (R.dang) { set(1); inp.u = 1; return; } if (R.dn === undefined) R.dn = true; if (R.p < 1.2) { inp.u = 1; if (R.m < .15) set(1); return; } if (R.t < 6 && R.t > 2.2 && !R.didTube && D.lip > .75) { if (R.p > .6 && R.m > .1) { inp.d = 1; if (R.p < 1.4) R.didTube = 1; return; } }
    if (R.p > 13) { if (Math.abs(R.th) < 2.7 && !R.cb) set(R.m > .45 ? -1 : 1); return; } if (R.up) { if (R.th < 1.15) set(1); if (R.m > .80) { R.up = false; if (R.v > 9 && Math.random() < .5) { inp.act = 1; inp.actT = 0; } } } else { if (R.th > -.8) set(-1); if (R.m < .14) R.up = true; } }
}

// ================= main loop =================
let last = performance.now(), acc = 0, fpsT = 0, fpsN = 0, hudT = 0; const STEP = 1 / 90;
function step(dt) {
  G.t += dt; inp.actT += dt; tapStep(); if (G.auto) autopilot(); updateWaves(dt); updateCrowd(dt); updateBirds(dt); for (const q of trail) { q.age += dt; q.m += D.c / Math.max(2.4, D.H * 2) * .55 * dt; } trail = trail.filter(q => q.age < 3.1);
  if (G.state === "PADDLE") updatePaddle(dt); else if (G.state === "WALK") updateWalk(dt); else if (G.state === "RIDE") updateRide(dt); else if (G.state === "WIPE") updateWipe(dt); else if (G.state === "CARD") updateCard(dt); else if (G.state === "KICK") updateKick(dt); else if (G.state === "BAIL") updateBail(dt); cardTimer(dt); driftBoards(dt);
  if (G.mode === "heat" && !G.auto && isPlay() && G.clock > 0) { G.clock -= dt; if (G.clock <= 0) { G.clock = 0; UI.say("Heat over", G.state === "RIDE" ? "This wave still counts" : ""); if (G.state === "PADDLE" || G.state === "WALK") setTimeout(() => UI.end(), 1200); } }
  if (CHAT) chatPose(); waveSpray(dt); updateParts(dt); updateCamera(dt); if (G.auto && !G.title) G.auto = false;
}
function frame(now) {
  requestAnimationFrame(frame); let raw = Math.min(.1, (now - last) / 1000); last = now; pollPad(); musicTick(raw); if (G.paused || UI.studyOpen() || document.hidden) return;
  acc += raw * G.slow; let n = 0; while (acc >= STEP && n < 12) { step(STEP); acc -= STEP; n++; } if (n === 12) acc = 0; render(); audioTick(); hudT += raw; if (hudT > .05) { UI.tick(hudT); hudT = 0; }
  fpsT += raw; fpsN++; if (fpsT > 1.2) { const f = fpsN / fpsT; G.fps = f; fpsT = fpsN = 0; const o = resScale; if (f < 42) resScale = Math.max(.45, resScale * .85); else if (f > 57 && resScale < 1) resScale = Math.min(1, resScale * 1.08); if (Math.abs(o - resScale) > .01) resize(); }
}
