"use strict";
/* heat.js - a heat: two surfers, one in red, one in blue, 5 minutes, the two best waves count.
   Rules (after the WSL ones):
   - Nobody has priority at the start. Whoever rides the first wave gives it to the other one. After that it belongs to the one who has been back at the take-off zone for longer.
   - You lose it when you ride a wave, or paddle for one and miss it.
   - Who has priority may take any wave. If the other one gets in his way it is an interference: only his best wave counts then. Without priority the one closer to the peak has the right of way, there the second wave is halved. Two interferences = disqualified.
   Side 0 = you, side 1 = the other one (the computer, or your friend: then the host is the judge, and everything that is his to decide is sent as HT messages).
   Horn: one blast = start, two = end, many = emergency stop: the clock stands still, in to the beach until the all clear. */
/* own recordings: put the files into music/ and write the path here, e.g. start: "music/horn1.mp3". Empty = the horn made by the browser, or no call at all */
const HEAT_SOUND = { start: "", end: "", stop: "", over: "", minute: "", red: "", blue: "", score: "", interference: "", clear: "" };
const HT = {
  round: 1, more: 0, won: 0, battle: null, over: 0,
  on: false, solo: false, pri: 0, sc: [[], []], pend: [], pen: [[], []], away: [0, 0], used: 0, opp: null, stop: null, LOOK: 0, brds: {}, tap: {},
  RB: [{ n: "Red", c: [.80, .07, .07, .4], h: "#d8272b" }, { n: "Blue", c: [.05, .20, .78, .4], h: "#1f58d6" }],
  side: k => MP.on && !MP.host ? 1 - k : k, col(k) { return this.RB[this.side(k)]; }, name(k) { return k ? MP.on ? FR.name || "Friend" : this.who : MP.on && MP.name || "You"; },
  // ---- start and end
  begin() {
    this.round = this.more ? this.round : 1; this.more = 0; const w = ["Lani", "Skye", "Ines", "Mara", "Noa", "Tess"]; Object.assign(this, { on: true, solo: !MP.on, pri: 0, sc: [[], []], pend: [], pen: [[], []], away: [0, 0], used: 0, opp: null, stop: null, ended: 0, wait: 0, n0: 0, n1: 0, lastR: null, tryW: null, fw: null, ot: 0, ost: "", clash: {}, bar: null, m1: 0, h: "", t: 0, over: 0, won: 0, battle: null });
    this.who = w[Math.floor(Math.random() * w.length)]; this.stopAt = this.solo && (/[?&]stop/.test(location.search) || Math.random() < .08 && !/[?&]nostop/.test(location.search)) ? /[?&]stop/.test(location.search) ? 285 : rnd(110, 210) : -1; this.dress(); FR.look = this.LOOK + 2 * this.RB.length + (this.side(1) ? AVATARS.length : 0) + FR.av;
  },
  off() { if (!this.on) return; this.on = this.solo = false; this.opp = null; FR.look = 10 + FR.av; this.dress(); $("ht").hidden = true; $("hud").classList.remove("hh"); this.quiet(); },
  /* the lycras: your own wetsuit gets one, the others are extra looks */
  dress() {
    const L = LOOKS_S[0]; if (!this.LOOK) { this.LOOK = LOOKS_S.length; for (const I of [[5, 6], AVATARS.map(a => a.look)]) for (const r of this.RB) for (const i of I) LOOKS_S.push(Object.assign({}, LOOKS_S[i], { top: r.c, top2: r.c, vest: 1 })); }
    if (this.on) { const c = this.col(0).c; L.top = L.top2 = c; L.vest = 1; } else settings();
  },
  /* the opponent: same class, so the same kind of board in other colours */
  seed() {
    const b = MYBOARDS[myBoard()], k = myBoard(); if (!this.brds[k]) this.brds[k] = mkBoard(Object.assign({}, b, { mesh: null, art: undefined, deck: [.95, .96, .97, 1], s1: [.08, .26, .72, 1], s2: [.08, .26, .72, 1], rail: [.08, .26, .72, 1], bot: [.88, .90, .94, .8] }));
    PACK = 1; LANES = 0; const sd = Math.random() < .5 ? 1 : -1, x = peakX() + sd * rnd(5, 7), z = LINEUP_Z - rnd(4, 7), n = { i: 0, ht: 1, dir: D.dir, look: this.LOOK + (this.side(1) ? 2 : 0) + (Math.random() < .5 ? 1 : 0), sty: STYLES[{ easy: 0, mid: 4, fish: 1, real: 2, expert: 2, gun: 3 }[k] || 0], ag: .3, brd: this.brds[k], home: { x, z }, x, z, st: "SIT", psi: 0, v: 0, ph: rnd(6), sit: 1, t: rnd(4), sp: 2.7, dv: -1, ld: -1, hs: -1, under: 0, fr: 0, vao: Object.assign(makeVAO(new Float32Array(15000 * 10), [3, 3, 4], gl.DYNAMIC_DRAW), { n: 0 }) };
    crowd.push(n); this.opp = n; this.ost = "SIT";
  },
  // ---- the horn: two air horns a little apart in pitch, blown together
  file(k) { const u = HEAT_SOUND[k]; if (!u || !soundOn) return false; const a = this.tap[k] || (this.tap[k] = new Audio(u)); a.volume = .85; a.currentTime = 0; a.play().catch(() => { }); return true; },
  quiet() { for (const k in this.tap) this.tap[k].pause(); if (this.hornG && AC) { this.hornG.gain.setTargetAtTime(0, AC.currentTime, .03); this.hornG = null; } },
  horn(kind) {
    if (this.file(kind) || !AC || !AU.master) return; const T = AC.currentTime + .05, B = kind === "start" ? [[0, 1.15]] : kind === "end" ? [[0, .85], [1.2, 1.0]] : Array.from({ length: 9 }, (_, i) => [i * .72, .52]), out = this.hornG = AC.createGain(); out.gain.value = .15; if (!PA.init()) return; out.connect(PA.horn);
    const sh = AC.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) cv[i] = Math.tanh((i / 128 - 1) * 2.6); sh.curve = cv; const pk = AC.createBiquadFilter(), lp = AC.createBiquadFilter(), hp = AC.createBiquadFilter(); pk.type = "peaking"; pk.frequency.value = 1500; pk.Q.value = .9; pk.gain.value = 9; lp.type = "lowpass"; lp.frequency.value = 5200; hp.type = "highpass"; hp.frequency.value = 260; sh.connect(hp); hp.connect(pk); pk.connect(lp); lp.connect(out);
    for (const [a, len] of B) for (const [f, v, at] of [[392, .34, 0], [394.6, .22, .012], [494, .32, .03], [497, .20, .04], [784, .10, .02]]) { const o = AC.createOscillator(), g = AC.createGain(), t = T + a + at, e = T + a + len; o.type = "sawtooth"; o.frequency.setValueAtTime(f * .90, t); o.frequency.exponentialRampToValueAtTime(f, t + .06); o.frequency.setValueAtTime(f, e - .05); o.frequency.exponentialRampToValueAtTime(f * .93, e + .1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .025); g.gain.setValueAtTime(v, e - .03); g.gain.exponentialRampToValueAtTime(.001, e + .10); o.connect(g); g.connect(sh); o.start(t); o.stop(e + .15); }
    for (const [a, len] of B) { const s = AC.createBufferSource(), g = AC.createGain(), q = AC.createBiquadFilter(); s.buffer = AU.white; q.type = "bandpass"; q.frequency.value = 3200; q.Q.value = .6; g.gain.setValueAtTime(0, T + a); g.gain.linearRampToValueAtTime(.12, T + a + .02); g.gain.setTargetAtTime(0, T + a + len, .03); s.connect(q); q.connect(g); g.connect(out); s.start(T + a, Math.random(), len + .2); } // the air
  },
  say(t, s = 4.5, hot) { this.bar = { t, e: this.t + s, hot }; },
  // ---- priority
  set(p) { if (p === this.pri) return; this.pri = p; if (p) { const c = this.col(p - 1); this.say(c.n + " has priority", 4); this.file(c.n.toLowerCase()); } this.send(); },
  /* side k rode a wave (rode) or paddled for one and missed it */
  use(k, rode) { const o = 1 - k; if (this.pri !== o + 1) this.set(this.away[o] ? 0 : o + 1); if (rode) this.away[k] = this.t; this.used = 1; },
  back(k, inZone) { if (this.battle) { if (this.battle.t > 0 && inZone && !this.pri) this.set(k + 1); return; } if (this.away[k] && this.t - this.away[k] > 2 && inZone) { this.away[k] = 0; if (!this.pri && this.used) this.set(k + 1); } else if (!this.pri && this.used && !this.away[k] && this.away[1 - k]) this.set(k + 1); },
  total(k) { const L = this.sc[k].slice().sort((a, b) => b - a), P = this.pen[k]; if (P.length > 1) return 0; const f = !P.length ? 1 : P[0] === "p" ? 0 : .5; return (L[0] || 0) + (L[1] || 0) * f; },
  best(k) { return this.sc[k].slice().sort((a, b) => b - a).slice(0, 2); },
  interference(k, kind, tell = true) {
    if (this.pen[k].length > 1) return; this.pen[k].push(kind); const c = this.col(k), two = this.pen[k].length > 1; UI.say("Interference " + c.n.toLowerCase(), two ? (k ? this.name(1) + " is" : "You are") + " disqualified" : kind === "p" ? "Only the best wave counts" : "The second wave counts half", k ? "ht" : "bad ht"); this.say("Interference " + c.n, 6, 1); this.file("interference"); if (tell) this.tell({ p: this.pen }); if (two) this.over = this.t + 4;
  },
  /* she rode into the other one: whose fault? On the same wave the one without the right of way, otherwise the one who rides, the other one only sits or paddles there */
  crash(n) { const same = R && this.ow === R.w && (n.st === "RIDE" || this.t - this.oend < 4), /* also when she has just left your wave */ k = same && this.right(R.w, n) === 1 ? 1 : 0; this.disqualify(k); return k; },
  disqualify(k) { if (this.pen[k].length > 1) return; this.pen[k] = ["p", "p"]; const c = this.col(k); UI.say("Collision", k ? this.name(1) + " is disqualified" : "Your fault: disqualified", k ? "ht" : "bad ht"); this.say(c.n + " disqualified", 1e9, 1); this.file("interference"); this.tell({ p: this.pen }); this.over = this.t + 5; },
  // ---- the judges take a few seconds
  judge(k, s) { this.pend.push({ k, s, t: this.t + rnd(3.2, 5) }); },
  // ---- with a friend: the host decides
  judgeHere() { return !MP.on || MP.host; },
  send() { this.tell({ pri: this.pri }); }, tell(o) { if (MP.on && MP.host && MP.up) MP.ev(Object.assign({ k: "heat" }, o)); },
  event(d) { if (!this.on || !MP.on) return; const sw = p => p === 1 ? 2 : p === 2 ? 1 : 0; if (MP.host) { if (d.miss) this.use(1, false); return; } if (d.pri !== undefined) { this.set(sw(d.pri)); if (this.battle && this.pri) this.outside(); } if (Array.isArray(d.s)) for (const k of [0, 1]) if (Array.isArray(d.s[1 - k]) && !this.sc[k].length) this.sc[k] = d.s[1 - k].slice(0, 40).map(v => clamp(+v || 0, 0, 10)); if (Array.isArray(d.p)) for (const k of [0, 1]) { const L = Array.isArray(d.p[1 - k]) ? d.p[1 - k] : []; while (this.pen[k].length < Math.min(2, L.length)) this.interference(k, L[this.pen[k].length] === "p" ? "p" : "h", false); } },
  // ---- Expert: from the beach. Three, two, one, horn, and whoever is at the take-off zone first gets priority. The five minutes start then
  beach() { P.z = Math.min(P.z, coast(P.x) + 7) + (SPOTS[D.si].run ? 3 : 7); this.battle = { t: -3.4, x: P.x, z: P.z, psi: P.psi, n: 4 }; actor.pos = [P.x, 0, P.z]; cam.cut = true; const n = this.opp; if (n) Object.assign(n, { st: "BEACH", x: P.x + (P.x > ARENA.cx(SPOTS[D.si]) ? -1.7 : 1.7), z: P.z, psi: P.psi, v: 0, sit: 0, g: 0, j: -1, sp: Math.min(3.3, 2.45 + .12 * this.round) }); },
  battling(dt) {
    const b = this.battle, go = b.t >= 0; b.t += dt; if (!go) { P.x = b.x; P.z = b.z; P.v = 0; P.psi = b.psi; P.run = 0; P.stride = 0; P.jump = -1; const k = Math.ceil(-b.t); if (k !== b.n && k > 0) { b.n = k; UI.say(String(k), k === 3 ? "Paddle battle: the first one outside gets priority" : "", "ht"); sfx.score(.2); } if (b.t >= 0) { this.horn("start"); UI.say("Go!", "", "good ht"); ARENA.cheer(1.6); } }
    else if (this.judgeHere() && (this.pri || b.t > 150)) this.outside();
  },
  outside() { this.battle = null; if (this.opp) this.opp.sp = 2.7; const k = this.pri - 1; UI.say(k < 0 ? "The heat is on" : k ? this.name(1) + " was faster" : "You have priority", "Five minutes from now", k ? "ht" : "good ht"); ARENA.cheer(1); },
  /* the opponent on the sand: waits, runs, throws himself onto the board */
  runner(n, dt) {
    const b = this.battle, go = b && b.t > .12, s = Math.sin(n.psi), c = Math.cos(n.psi), dep = -landH(n.x, n.z), T = .8; if (n.j < 0) { n.v = damp(n.v, go ? 5.2 * (1 - .45 * ss(.05, .55, dep)) : 0, go ? 2.2 : 8, dt); n.x += s * n.v * dt; n.z -= c * n.v * dt; n.g += n.v * dt * 2.25; if (go && dep > .5) { n.j = 0; n.jy = groundH(n.x, n.z); sfx.splash(.3); } } else { n.j += dt; n.x += s * 3.6 * dt; n.z -= c * 3.6 * dt; }
    const u = clamp(n.j / T, 0, 1), k = n.j < 0 ? 0 : ss(.1, .7, u), y = n.j < 0 ? groundH(n.x, n.z) : lerp(n.jy, seaY(n.x, n.z), ss(.1, .9, u)) + .45 * Math.sin(Math.PI * u), X = [-c, 0, -s], Z = [s, 0, -c], rn = ss(.6, 3, n.v), w = blendPose(poseWalk(n.g, Math.min(1, n.v)), poseRun(n.g, ss(.08, .4, dep)), rn), pose = k ? blendPose(w, poseProne(0, 0), k) : w; setCrowd(n, [n.x, y, n.z], Z, [0, 1, 0], pose); const cw = q => V.add(V.add(V.mul(X, q[0]), [0, q[1], 0]), V.mul(Z, q[2])), sw = .03 * rn * Math.cos(n.g * 2), carry = M4.basis(cw(CARRY.X), cw(CARRY.Y), V.norm(cw(CARRY.Z)), V.add([n.x, y + sw, n.z], cw(CARRY.P))); n.B = k ? mixM(carry, n.M, k) : carry; n.under = 0;
    if (n.j < 0 && dep > .03 && Math.random() < dt * 24 * rn) for (let i = 0; i < 4; i++) emit(1, [n.x + rnd(-.2, .2), seaY(n.x, n.z) + .05, n.z], [rnd(-1.4, 1.4), rnd(.6, 2.4), rnd(-1.6, .6)], rnd(.014, .035), .6, .85); if (n.j >= T) { sfx.splash(.4); n.st = "OUT"; n.t = 0; n.v = 3; n.dv = n.ld = -1; n.sit = 0; for (let i = 0; i < 26; i++) emit(i % 4 ? 1 : 0, [n.x + rnd(-.4, .4), seaY(n.x, n.z) + .05, n.z + rnd(-.8, .6)], [rnd(-2, 2), rnd(.8, 3), rnd(-2, 1)], i % 4 ? rnd(.015, .04) : rnd(.12, .28), .8, .85, i % 4 ? 0 : .5, i % 4 ? 9.8 : 5); }
  },
  // ---- which wave the other one wants (instead of chooseTaker)
  choose(w) {
    w.ask = 1; const n = this.opp; if (this.stop || this.battle || !n || G.clock <= 0 || n.w || n.st !== "SIT" && n.st !== "OUT" || this.away[1] && Math.hypot(n.x - n.home.x, n.z - n.home.z) > 25) return; const here = G.state === "PADDLE" && P.lineup, last = G.clock < 70, good = clamp((w.m - .8) / .25, 0, 1);
    if (this.pri === 1 && here) { n.w = w; n.two = 1; n.rk = 1; n.said = 1; return; } // yours if you want it: he paddles along and takes it only when you let it go
    if (this.pri === 2 || !here || Math.random() < Math.min(.6, .36 + .05 * this.round)) { if (this.pri === 2 && here && !last && Math.random() > .45 + .4 * good) return; w.tk = n; n.w = w; n.two = 0; n.rk = 0; n.said = 1; if (w.px === undefined) w.px = peakX() + rnd(-1, 1) * SPOTS[D.si].wob; }
  },
  /* both paddle for the same wave */
  duel(n) {
    const w = n.w; if (n.st !== "GO" || !w || n.pbT > 0) return; const T = (n.z - crestZ(w, n.x)) / D.c, me = mePaddles(w) && D.si === PSI; if (T > 2.9) return;
    if (this.pri === 2) return; if (me && (this.pri === 1 || D.dir * (P.x - n.x) < 0)) { n.pbT = .25; return; } // it is yours
    if (n.two && T < 1.9) { n.two = 0; n.rk = 0; w.tk = n; if (me && !w.call1) { w.call1 = 1; yell(n, "mine"); } }
  },
  opponent(dt) {
    const n = this.opp; if (!n || !crowd.includes(n) || n.st === "BEACH") return; this.duel(n); const st = n.st, was = this.ost;
    if (st === "RIDE" && was !== "RIDE") { const w = n.w; if (w.hp === undefined) w.hp = this.pri; this.use(1, true); this.ot = 0; this.oturn = 0; this.osc = !this.stop && !this.ended; } else if (st === "RIDE") { this.ow = n.w; this.ot += dt; this.oturn += Math.abs(n.th) * dt; }
    if (was === "RIDE" && st !== "RIDE") { if (this.osc) this.judge(1, this.mark(st === "WIPE")); this.oend = this.t; } if (st === "PULL" && was === "GO" && this.pri === 2 && !this.stop) this.use(1, false); this.ost = st;
    const inZ = (st === "SIT" || st === "OUT") && n.z < LINEUP_Z + 22 && Math.abs(n.x - peakX()) < 60; this.back(1, inZ);
    if (this.stop) { n.w = null; n.home = { x: n.x, z: -16 }; if (st === "SIT") n.st = "OUT"; } else if (this.away[1] && st === "OUT" && this.t - this.oend > 13 && n.pos && Math.hypot(n.x - cam.eye[0], n.z - cam.eye[2]) > 42) { n.home = crowdSpot(0); n.x = n.home.x + D.dir * 14; n.z = n.home.z + 6; n.v = 1; n.dv = n.ld = -1; } // the jet ski brings him back when you are not looking
  },
  /* the first opponent is not that good, each one after a heat you won is a bit better */
  mark(fell) { const [a, b] = [[1.6, 4.6], [2.6, 6], [3.6, 7.8], [5, 9.2]][G.xp ? 3 : { easy: 0, mid: 1 }[myBoard()] === undefined ? 2 : { easy: 0, mid: 1 }[myBoard()]], v = lerp(a, b, Math.random()) * clamp(.35 + this.ot / 13, .35, 1.04) * (fell ? .62 : 1) * Math.min(1.25, .62 + .08 * this.round); return Math.round(clamp(v, .3, 9.8) * 30) / 30; },
  // ---- every step
  step(dt) {
    if (!this.on || G.state === "END" || G.title) return; this.t += dt; if (this.solo) this.opponent(dt); if (this.battle) this.battling(dt); ARENA.tick(dt);
    const H = this.judgeHere(), ride = G.state === "RIDE" && R && !R.prone ? R : null;
    if (ride && ride !== this.lastR) { this.lastR = ride; ride.hs = this.stop || this.ended || this.battle ? 1 : 0; if (ride.w.hp === undefined) ride.w.hp = this.pri; this.tryW = null; if (H && !this.battle) this.use(0, true); }
    // paddled hard for it, and it rolled through
    if (G.state === "PADDLE" && P.next && P.next.T < .7 && mePaddles(P.next.w) && !P.next.w.broken) this.tryW = P.next.w; if (this.tryW && G.state === "PADDLE") { const w = this.tryW; if (!waves.includes(w)) this.tryW = null; else if (P.z - crestZ(w, P.x) < -2) { this.tryW = null; if (this.pri === 1) { if (H) this.use(0, false); else MP.ev({ k: "heat", miss: 1 }); } } } else if (G.state !== "PADDLE" && G.state !== "RIDE") this.tryW = null;
    if (H) this.back(0, G.state === "PADDLE" && P.lineup && !P.wm && !P.under && !P.swim);
    // the friend
    if (MP.on && H && MP.up) { const f = FR.ride && !FR.ride.prone ? FR.ride : null; if (f && f.w !== this.fw) { this.fw = f.w; if (f.w.hp === undefined) f.w.hp = this.pri; this.use(1, true); } if (!f) this.fw = null; this.back(1, FR.st === "PADDLE" && FR.si === D.si && FR.pos && FR.pos[2] < LINEUP_Z + 22 && Math.abs(FR.pos[0] - peakX()) < 60); this.sT = (this.sT || 0) + dt; if (this.sT > 3) { this.sT = 0; this.send(); } }
    if (H && ride && !ride.air && !this.stop && !this.battle) this.clashes(dt, ride);
    // new scores
    if (G.scores.length > this.n0) { for (; this.n0 < G.scores.length; this.n0++) if (!(this.lastR && this.lastR.hs)) this.judge(0, G.scores[this.n0]); } if (MP.on && FR.sc.length > this.n1) for (; this.n1 < FR.sc.length; this.n1++) this.judge(1, FR.sc[this.n1]);
    for (const q of this.pend.slice()) if (this.t > q.t) { this.pend.splice(this.pend.indexOf(q), 1); this.sc[q.k].push(q.s); this.say(this.name(q.k) + " " + q.s.toFixed(2), 5, 1); this.file("score"); if (q.s > 5) ARENA.cheer(q.s / 6); if (!q.k && G.state !== "RIDE") UI.say(q.s.toFixed(2), q.s >= 8 ? "Excellent" : q.s >= 6 ? "Good" : q.s >= 4 ? "Fair" : q.s >= 2 ? "Poor" : "", q.s >= 6 ? "good" : ""); }
    if (!this.m1 && G.clock < 60 && G.clock > 0) { this.m1 = 1; this.say("One minute", 5, 1); this.file("minute"); }
    if (this.over && this.t > this.over && G.clock > .02 && !this.ended) G.clock = .01; if (this.stopAt > 0 && !this.over && G.clock < this.stopAt && !this.stop && !this.ended) { this.stopAt = -1; this.alarm(); } if (this.stop) this.stopped(dt);
    if (G.clock <= 0 && !this.ended) { this.ended = this.t; this.horn("end"); this.file("over"); } if (this.wait && (this.settled() || this.t - this.wait > 14)) UI.end();
  },
  settled() { return !this.pend.length && !(this.opp && this.opp.st === "RIDE") && !(MP.on && MP.up && FR.ride && !FR.ride.prone); },
  /* two on one wave: who was not allowed to be there? */
  clashes(dt, r) {
    const n = this.solo ? this.opp : FR, f = this.solo ? n && n.st === "RIDE" && n.w === r.w && n.dir === r.dir : FR.ride && !FR.ride.prone && FR.ride.w === r.w && FR.ride.dir === r.dir; if (!f || Math.abs(n.x - r.x) > 38) return; const c = this.clash, w = r.w; if (c.w !== w) { this.clash = { w, t: 0 }; return; } if (c.done) return; c.t += dt; if (c.t < .8) return;
    const hp = c.hp = c.hp === undefined ? this.right(w, n) : c.hp; if (hp === 1 && this.solo) { n.out = 1; if (c.t < 3) return; } c.done = 1; this.interference(hp === 1 ? 1 : 0, w.hp ? "p" : "h");
  },
  /* whose wave is it: priority, or else the one closer to the peak */
  right(w, n) { return w.hp || (D.dir * ((R ? R.x : P.x) - n.x) < 0 ? 1 : 2); },
  // ---- emergency stop
  alarm() { this.stop = { t: 0, h: 0, in: 0 }; this.say("Heat stopped", 1e9, 1); UI.say("Emergency stop", "Shark sighted. Head in to the beach now", "bad ht"); },
  stopped(dt) {
    const s = this.stop; s.t += dt; s.h -= dt; if (s.h <= 0 && !s.in && s.t < 60) { s.h = 13; this.horn("stop"); if (s.t > 5 && G.state === "PADDLE") UI.say("Head in", "The clock stands still until everybody is out of the water", "bad"); }
    const safe = G.state === "WALK" || G.state === "PADDLE" && P.z > -26; s.in = safe ? s.in + dt : 0; if (s.in > dt && s.in < dt * 2.5) UI.say("Wait on the beach", "The head judge restarts the heat"); if (s.in > 7 || s.t > 150) { this.stop = null; this.bar = null; this.quiet(); this.file("clear"); if (this.opp) { const h = this.opp.home = crowdSpot(0); Object.assign(this.opp, { x: h.x, z: h.z, st: "SIT", w: null, dv: -1, ld: -1, sit: 1 }); } this.away = [0, 0]; this.fresh = 1; toLineup(); this.fresh = 0; UI.say("All clear", "The heat goes on"); this.horn("start"); }
  },
  // ---- the table, top left
  row(k) {
    const c = this.col(k), a = this.total(k), b = this.total(1 - k), L = this.best(k), P = this.pen[k], ahead = a > b || a === b && (L[0] || 0) > (this.best(1 - k)[0] || 0), f = !P.length ? 1 : P[0] === "p" ? 0 : .5, none = !this.sc[0].length && !this.sc[1].length, l = L[0] || 0, need = !f ? b : f === 1 ? b - l : l + l / 2 >= b ? 2 * (b - l) : b - l / 2, nd = P.length > 1 ? "Out" : none ? "" : ahead ? "+" + (a - b).toFixed(2) : need > 10 ? "Combo" : Math.max(.01, need + .01).toFixed(2);
    return `<tr class="${ahead && !none ? "ld" : ""}"><td><i style="background:${c.h}">${this.pri === k + 1 ? "P" : ""}</i></td><td class="nm">${this.name(k)}${P.length ? `<u>${"!".repeat(P.length)}</u>` : ""}</td><td class="tt">${P.length > 1 ? "DQ" : a.toFixed(2)}</td><td class="b2">${[0, 1].map(i => L[i] === undefined ? "<span>–</span>" : `<span${i && f < 1 ? ' class="x"' : ""}>${L[i].toFixed(2)}</span>`).join("")}</td><td class="nd">${nd}</td></tr>`;
  },
  draw() {
    const on = this.on && isPlay(); $("ht").hidden = !on; $("hud").classList.toggle("hh", on); if (!on) return; const o = this.pen[1].length < 2 && (this.pen[0].length > 1 || this.total(1) > this.total(0)) ? [1, 0] : [0, 1], c = Math.ceil(G.clock), b = this.battle ? { t: this.battle.t < 0 ? "Wait for the horn" : "Paddle battle: first one out has priority" } : this.stop ? { t: "Heat stopped · head in", hot: 1 } : this.bar && this.bar.e > this.t && this.bar.hot ? this.bar : this.pend.length ? { t: "Waiting for scores" } : this.bar && this.bar.e > this.t ? this.bar : { t: this.pri ? this.col(this.pri - 1).n + " has priority" : this.used ? "Nobody has priority" : "No priority yet", dim: 1 };
    const mini = () => { const mine = this.total(0), its = this.total(1), n = this.row(0).match(/class="nd">([^<]*)</)[1], ch = k => `<span class="${this.pri === k + 1 ? "pr" : ""}"><i style="background:${this.col(k).h}">${this.pri === k + 1 ? "P" : ""}</i>${k ? this.name(1) + " " : ""}<b>${this.pen[k].length > 1 ? "DQ" : (k ? its : mine).toFixed(2)}</b></span>`; return `<div class="mini1">${ch(0)}${ch(1)}<time class="${G.clock < 60 ? "lo" : ""}">${Math.floor(c / 60)}:${String(c % 60).padStart(2, "0")}</time></div>${b.dim || !b.hot && /priority/.test(b.t) && !this.battle ? n && !n.startsWith("+") && this.sc[0].length + this.sc[1].length ? `<p class="dim">${n === "Combo" || n === "Out" ? n : "You need " + n}</p>` : "" : `<p class="${b.hot ? "hot" : ""}">${b.t}</p>`}`; }; // a phone: one line
    const h = TOUCH ? mini() : `<div class="hd"><b>${this.solo ? "Round " + this.round : "Heat"}</b><span>Best 2 waves</span><time class="${G.clock < 60 ? "lo" : ""}${this.stop ? " st" : ""}">${Math.floor(c / 60)}:${String(c % 60).padStart(2, "0")}</time></div><table><thead><tr><th></th><th></th><th>Total</th><th class="b2">Best two</th><th>Needs</th></tr></thead>${o.map(k => this.row(k)).join("")}</table><p class="${b.hot ? "hot" : b.dim ? "dim" : ""}">${b.t}</p>`; if (h !== this.h) { this.h = h; $("ht").innerHTML = h; }
  },
  /* somebody comes in while a heat is on */
  sync() { this.tell({ pri: this.pri, p: this.pen, s: this.sc }); },
  /* end of the heat */
  finish() { if (MP.on) for (; this.n1 < FR.sc.length; this.n1++) this.sc[1].push(FR.sc[this.n1]); for (const q of this.pend) this.sc[q.k].push(q.s); this.pend = []; this.result(); },
  result() {
    const a = this.total(0), b = this.total(1), A = this.best(0)[0] || 0, B = this.best(1)[0] || 0, nm = this.name(1), dq = this.pen[0].length > 1, dq2 = this.pen[1].length > 1, w = dq2 ? 0 : dq || a < b || a === b && A < B ? 1 : a === b && A === B ? -1 : 0; this.won = !w; if (!w) ARENA.cheer(4); $("endT").textContent = w < 0 ? "A draw" : w ? nm + " wins" : "You win"; $("endS").textContent = dq ? "DQ" : a.toFixed(2); const c = this.best(0); $("endL").innerHTML = this.sc[0].length ? this.sc[0].map(v => `<span class="${c.includes(v) ? "cnt" : ""}">${v.toFixed(2)}</span>`).join("") : "No waves ridden";
    const o = this.best(1); $("endN").textContent = `${nm} ${b.toFixed(2)}${o.length ? " (" + o.map(v => v.toFixed(2)).join(" + ") + ")" : ""}${a === b && a > 0 && w >= 0 && !dq && !dq2 ? ". Same total, the best single wave decides" : ""}${this.pen[0].length ? dq ? ". You were disqualified" : ". Interference against you" : ""}${this.pen[1].length ? dq2 ? ". " + nm + " was disqualified" : ". Interference against " + nm : ""}`; $("eAgain").textContent = !this.solo ? "Surf again" : w ? "Round " + this.round + " again" : "Next: round " + (this.round + 1);
  }
};
