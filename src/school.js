"use strict";
/* school.js - Surf school, Training (menu: Surf school). Short exercises that start again and again at the same moment.
   The picture stands still until the dial (or a key) is touched, then everything runs. When the exercise is over, or she falls, she is back at the start.
   pop = take-off with the wave already under her, take = the wave comes, which way does it go, combo = bottom turn and top turn. side: 1 = a left, -1 = a right (as the surfer sees it) */
const TRN = {
  on: false, hold: false, k: "pop", side: -1, keep: null, t: 0, hT: 0, n: 0, ok: 0, w: null, note: "", over: 0, arm: false, dr: 0,
  X: {
    take: { name: "Take-off", text: () => "Left or right? Turn, sprint, straight or diagonal" },
    pop: { name: "Pop-up", text: () => "Hold " + TRN.btn("PUSH UP") + ", let go to stand, then ride on" },
    combo: { name: "Bottom turn + top turn", text: () => "Hold " + TRN.btn("COMPRESS") + ", turn up, let go. At the top: again, and down" }
  },
  btn: t => "<k>" + (TOUCH ? t : "Space") + "</k>",
  start(k) {
    this.k = k; MP.leave(); this.keep = { s: MP.settings(), cn: G.cnR }; this.on = true; this.n = this.ok = 0; this.note = ""; G.cnR = 0; MP.use(Object.assign({}, this.keep.s, { ft: 5, per: 13, wind: -.5, spot: 3, ww: 0 })); MENU.on = 0; UI.start("free"); clearTimeout(UI.mt); $("msg").className = ""; $("trn").hidden = false; this.set();
  },
  stop() { if (!this.on) return; this.on = this.hold = false; $("trn").hidden = true; document.body.classList.remove("trnh"); const k = this.keep; this.keep = null; if (k) { G.cnR = k.cn; MP.use(k.s); } },
  exit() { UI.title(); MENU.open("train"); },
  flip() { this.side *= -1; try { localStorage.setItem("surfgame.side", this.side); } catch (e) { } this.note = ""; if (this.on) this.set(); },
  // ---- the start of an exercise: everything back to the same moment
  set() {
    UI.card(null); card = null; W = K = B = null; R = null; parts.length = 0; trail = []; newBoard(); G.state = "PADDLE"; G.slow = 1; G.scores = []; G.cardT = 0; inp.l = inp.r = inp.u = inp.d = inp.q = inp.act = 0; TAP.s = 0; dial.on = dial.was = dial.spin = 0; dial.lk = null; dial.as = undefined; dial.hd = 0;
    waves = []; for (const S of SPOTS) S.waves = []; SET.q = []; SET.end = 1e6; crowd = []; const S = SPOTS[D.si], k = this.k, d = k === "take" ? Math.random() < .5 ? -1 : 1 : this.side; this.d = d; setDir(d); this.up = this.cm = this.end = this.top = 0; this.t = this.hT = 0; this.arm = false; this.over = 0; this.dr = 4;
    if (k === "take") { resetP({ x: S.x, z: LINEUP_IDEAL + 1, sit: 1, idle: 9, psi: 0, grace: .3 }); actor.pos = [P.x, 0, P.z]; const w = this.w = addWave(P.z - wrapZ(P.x) - 6.6 * D.c, 1.05); w.z0 = LINEUP_0 - D.spawn; w.amp = ss(0, 105, w.z - w.z0); w.H = w.base * w.amp; w.px = P.x - d * 8.5; cam.cut = true; for (let i = 0; i < 60; i++) { step(STEP); waves = waves.filter(q => q === w); } P.cw = P.cf = undefined; } // it breaks 8 m beside her: the open wave is on her side
    else {
      resetP({ x: S.x, z: LINEUP_Z + 2, psi: Math.PI - d * .55, v: 4 }); actor.pos = [P.x, 1, P.z]; const w = this.w = addWave(LINEUP_Z - 2 - wrapZ(P.x), 1.05, P.x - d * 7.5); w.grow = w.amp = 1; w.H = w.base; takeWave(w, .74); if (D.dir !== d) setDir(d); R.load = 0; R.held = 0;
      if (k === "combo") { R.t = .6; R.load = 1; popUp(); R.pop = 9; R.t = 2; R.drop = null; R.prone = false; }
      const put = () => { if (!R) return; R.x = w.xb + d * 8; if (k === "combo") { R.m = .60; R.th = -1.42; R.v = 9.5; } else { R.m = .74; R.th = -1.0; R.v = 5.5; R.t = .2; R.vz = D.c; } R.om = 0; }; for (let i = 0; i < 40 && R; i++) { put(); inp.act = 0; updateWaves(STEP); updateRide(STEP); } put(); parts.length = 0; trail = []; if (R) { R.lines = []; R.pts = 0; R.cf = undefined; }
    }
    P.stam = 1; cam.blend = 1; for (let i = 0; i < 3; i++) { cam.cut = true; updateCamera(STEP); } if (R) { dial.wa = undefined; waveA(STEP); } this.hold = true; document.body.classList.add("trnh"); $("tricks").textContent = ""; $("msg").className = ""; this.show();
  },
  any: () => !!(dial.on && dial.m > .1 || inp.l || inp.r || inp.u || inp.d || inp.q || inp.act),
  done(good, note) { if (this.end) return; this.end = 1; this.n++; if (good) this.ok++; this.note = note; this.over = good ? .55 : 1.1; this.show(); },
  tick(raw) { // runs before every picture
    if (!this.on || G.paused) return;
    if (this.hold) { this.hT += raw; const a = this.any() || dial.on; if (!a) this.arm = true; else if (this.arm && this.hT > .15) { this.hold = false; document.body.classList.remove("trnh"); last = performance.now(); this.show(); } return; }
    this.t += raw; if (this.end) { this.over -= raw; if (this.over <= 0) this.set(); return; }
    const s = G.state, k = this.k; if (R && R.cm > .5) this.cm = 1;
    if (k === "take") {
      const w = this.w; if (s === "RIDE" && R) { if (R.prone) return; this.st = (this.st || 0) + raw; if (R.pop > .6 && (Math.sin(R.th) > -.45 && R.om > .3 || R.th > -.2 || this.st > 3.5)) { const way = D.dir > 0 ? "left" : "right", was = this.d > 0 ? "left" : "right"; this.done(way === was, way === was ? "Good. It was a " + was : "It was a " + was + ", you went " + way); this.st = 0; } return; }
      this.st = 0; if (s === "PADDLE" && !busy() && (!waves.includes(w) || crestZ(w, P.x) > P.z + 7)) this.done(0, "It went without you. Turn earlier and sprint"); else if (s === "WIPE") this.done(0, "Too late or too steep. Again"); else if (this.t > 22) this.done(0, "Again"); return;
    }
    if (s !== "RIDE" || !R) { if (s === "WIPE") this.done(0, "Again"); else if (s === "KICK" || s === "PADDLE" || s === "CARD") this.done(k === "pop" && this.stood, k === "pop" && this.stood ? "Good ride" : "Again"); this.stood = 0; return; }
    if (!R.prone) this.stood = 1;
    if (k === "combo") { if (R.th > .45 && R.m > .30) { this.up = 1; this.top = Math.max(this.top, R.v); } if (this.up && R.th < -.30 && !(R.sn > 0) && !(R.post > 0)) this.done(1, "Speed at the top " + Math.round(this.top * 3.6) + " km/h" + (this.cm ? "" : ". Now with " + (TOUCH ? "COMPRESS" : "Space"))); else if (this.t > 9) this.done(0, "Bottom turn, then up and round at the top"); }
  },
  show() {
    const x = this.X[this.k], h = this.hold; $("trn").className = h ? "hold" : this.end ? "end" : ""; $("trnT").textContent = x.name + (this.n ? " · " + this.ok + " of " + this.n : ""); $("trnB").innerHTML = h ? x.text() : ""; $("trnN").textContent = h || this.end ? this.note : ""; $("trnG").textContent = h ? TOUCH ? CTL === 1 ? "Touch an arrow to start" : "Touch the dial to start" : "Press an arrow key to start" : "";
    $("trnS").hidden = this.k === "take"; $("trnS").textContent = this.side > 0 ? "◀ Left" : "Right ▶"; $("trnS").setAttribute("aria-label", "Direction: " + (this.side > 0 ? "left" : "right") + ", change it");
  },
  page() { $("trD").textContent = "Direction: " + (this.side > 0 ? "left" : "right"); },
  init() {
    try { this.side = +localStorage.getItem("surfgame.side") > 0 ? 1 : -1; } catch (e) { }
    $("bSchool").onclick = () => MENU.first(() => MENU.open("school")); $("scT").onclick = () => TUT.start(); $("scR").onclick = () => MENU.open("train"); $("scB").onclick = () => MENU.open("main"); $("trB").onclick = () => MENU.open("school");
    for (const [id, k] of [["trTake", "take"], ["trPop", "pop"], ["trCombo", "combo"]]) $(id).onclick = () => { audioInit(); this.start(k); }; $("trD").onclick = () => { this.flip(); this.page(); }; $("trnS").onclick = e => { this.flip(); e.currentTarget.blur(); }; $("trnX").onclick = () => this.exit(); this.page();
  }
};
