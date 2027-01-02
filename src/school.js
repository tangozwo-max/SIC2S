"use strict";
/* school.js - Surf school, Training (menu: Single, Surf school). Short exercises that start again and again at the same moment.
   The picture stands still until the dial (or a key) is touched, then everything runs. When the exercise is over, or she falls, she is back at the start.
   take = the wave comes, which way does it go, sprint, push up, stand. combo = bottom turn and top turn, snap, cut, tube (at The Wedge), pump (at The Wall, only to the right). side: 1 = a left, -1 = a right (as the surfer sees it)
   The board is always the hybrid (everybody starts the same). Another one: Settings during the training (MENU.OPTS board), until the training is over */
const TRN = {
  on: false, hold: false, k: "pop", side: -1, keep: null, t: 0, hT: 0, n: 0, ok: 0, w: null, note: "", over: 0, arm: false, dr: 0,
  X: { /* spot, ft = where, at = where she is on the wave when the picture stands still */
    take: { name: "Take-off", text: () => "Left or right? Turn and sprint. Hold " + TRN.btn("PUSH UP") + ", let go to stand" },
    combo: { name: "Bottom + top turn", at: { m: .60, th: -1.42, v: 9.5, p: 8 }, text: () => "Hold " + TRN.btn("COMPRESS") + ", turn up, let go. At the top: again, and down" },
    snap: { name: "Snap", at: { m: 0, th: .85, v: 10.5, p: 8 }, text: () => "Up to the lip, then " + TRN.btn("SNAP", "Q") + " together with a turn down the line" + ". Only in the upper third" },
    cut: { name: "Cutback", at: { m: .60, th: -1.2, v: 9.5, p: 10 }, text: () => "Bottom turn, up, then keep turning: all the way back to the foam, and round again" },
    tube: { name: "Tube", spot: 1, ft: 8, at: { m: .40, th: .05, v: 8.5, p: 3 }, text: () => TRN.btn("STALL", "E") + " lets the curl come over you. Inside: let go and point ahead to get out" },
    pump: { name: "Pump", spot: 4, ft: 6, side: -1, at: { m: .5, th: 0, v: 8, p: 7 }, text: () => "The Wall is fast. Tap " + TRN.btn("PUMP", "W") + " again and again and stay ahead of it" }
  },
  btn: (t, k) => "<k>" + (TOUCH ? t : k || "Space") + "</k>",
  boards() { return this.k === "snap" ? ["fish", "real", "expert"] : MENU.BOARDS; }, // a long board does not snap
  board(k) { if (!this.on || k === G.bd || !this.boards().includes(k)) return; G.bd = k; settings(); this.note = ""; this.set(); },
  start(k) {
    if (!this.X[k]) return; const x = this.X[k]; this.k = k; MP.leave(); this.keep = { s: MP.settings(), cn: G.cnR }; this.on = true; this.n = this.ok = 0; this.note = ""; G.cnR = 0; MP.use(Object.assign({}, this.keep.s, { real: true, bd: "real", ft: x.ft || 5, per: 13, wind: -.5, spot: x.spot === undefined ? 3 : x.spot, ww: 0 })); MENU.on = 0; UI.start("free"); clearTimeout(UI.mt); $("msg").className = ""; $("trn").hidden = false; this.set();
  },
  stop() { if (!this.on) return; this.on = this.hold = false; $("trn").hidden = true; document.body.classList.remove("trnh"); const k = this.keep; this.keep = null; if (k) { G.cnR = k.cn; MP.use(Object.assign(k.s, { xp: G.xp })); } },
  exit() { UI.title(); MENU.open("train"); },
  flip() { if (this.on && this.X[this.k].side) return; this.side *= -1; try { localStorage.setItem("surfgame.side", this.side); } catch (e) { } this.note = ""; if (this.on) this.set(); },
  // ---- the start of an exercise: everything back to the same moment
  set() {
    UI.card(null); card = null; W = K = B = null; R = null; parts.length = 0; trail = []; newBoard(); G.state = "PADDLE"; G.slow = 1; G.scores = []; G.cardT = 0; inp.l = inp.r = inp.u = inp.d = inp.q = inp.act = 0; TAP.s = 0; dial.on = dial.was = dial.spin = 0; dial.lk = null; dial.as = undefined; dial.hd = 0;
    waves = []; for (const S of SPOTS) S.waves = []; SET.q = []; SET.end = 1e6; crowd = []; const S = SPOTS[D.si], k = this.k, x = this.X[k], d = x.side ? x.side : k === "take" ? Math.random() < .5 ? -1 : 1 : this.side; this.d = d; setDir(d); this.up = this.cm = this.end = this.top = this.pn = this.pq = this.tb = this.cx = this.st = 0; this.sm = undefined; this.t = this.hT = 0; this.arm = false; this.over = 0; this.dr = 4;
    if (k === "take") { resetP({ x: S.x, z: LINEUP_IDEAL + 1, sit: 1, idle: 9, psi: 0, grace: .3 }); actor.pos = [P.x, 0, P.z]; const w = this.w = addWave(P.z - wrapZ(P.x) - 6.6 * D.c, 1.05); w.z0 = LINEUP_0 - D.spawn; w.amp = ss(0, 105, w.z - w.z0); w.H = w.base * w.amp; w.px = P.x - d * 8.5; cam.cut = true; for (let i = 0; i < 60; i++) { step(STEP); waves = waves.filter(q => q === w); } P.cw = P.cf = undefined; } // it breaks 8 m beside her: the open wave is on her side
    else {
      resetP({ x: S.x, z: LINEUP_Z + 2, psi: Math.PI - d * .55, v: 4 }); actor.pos = [P.x, 1, P.z]; const w = this.w = addWave(LINEUP_Z - 2 - wrapZ(P.x), 1.05, P.x - d * 7.5); w.grow = w.amp = 1; w.H = w.base; takeWave(w, .74); if (D.dir !== d) setDir(d); R.load = 0; R.held = 0;
      R.t = .6; R.load = 1; popUp(); R.pop = 9; R.t = 2; R.drop = null; R.prone = false;
      const a = x.at, put = () => { if (!R) return; R.x = w.xb + d * a.p; R.m = a.m; R.th = a.th; R.v = a.v; R.om = 0; }; for (let i = 0; i < 40 && R; i++) { put(); inp.act = 0; updateWaves(STEP); updateRide(STEP); } put(); parts.length = 0; trail = []; if (R) { R.tube = R.tubeT = R.bestTube = 0; R.lines = []; R.pts = 0; R.cf = undefined; }
    }
    P.stam = 1; cam.blend = 1; for (let i = 0; i < 3; i++) { cam.cut = true; updateCamera(STEP); } if (R) { dial.wa = undefined; waveA(STEP); } this.hold = true; document.body.classList.add("trnh"); $("tricks").textContent = ""; $("msg").className = ""; this.show();
  },
  any: () => !!(dial.on && dial.m > .1 || inp.l || inp.r || inp.u || inp.d || inp.q || inp.act || inp.st || R && (R.pu || R.snB > 0)),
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
    const km = v => Math.round(v * 3.6) + " km/h", sec = v => v.toFixed(1) + " s", T = TOUCH;
    if (s !== "RIDE" || !R) {
      if (s === "WIPE" || s === "KICK" || s === "PADDLE" || s === "CARD") this.done(0, k === "snap" ? this.sm !== undefined ? this.sm < .56 ? "Too low, no speed left. Snap in the upper third" : "So close. Again" : "Out over the back. " + (T ? "SNAP" : "Q") + " and turn earlier" : k === "cut" ? s === "WIPE" ? "The foam got her. Round again a bit earlier" : "Turn back before the lip" : k === "tube" ? this.tb > .4 ? sec(this.tb) + " inside, but not out. Point ahead earlier" : "Again" : k === "pump" ? "The wall was faster. Keep the rhythm" : "Again"); return;
    }
    this.top = Math.max(this.top, k === "combo" ? 0 : R.v);
    if (k === "combo") { if (R.th > .45 && R.m > .30) { this.up = 1; this.top = Math.max(this.top, R.v); } if (this.up && R.th < -.30 && !(R.sn > 0) && !(R.post > 0)) this.done(1, "Speed at the top " + km(this.top) + (this.cm ? "" : ". Now with " + (T ? "COMPRESS" : "Space"))); else if (this.t > 9) this.done(0, "Bottom turn, then up and round at the top"); }
    else if (k === "snap") { if (R.sn > 0 && this.sm === undefined) this.sm = R.m; if (this.sm !== undefined && !(R.sn > 0) && !(R.post > 0)) this.done(this.sm >= .56, this.sm >= .56 ? "Snap! In with " + km(this.top) : "Too low, all the speed is gone. Snap in the upper third"); else if (this.t > 8) this.done(0, "On the way up: " + (T ? "SNAP" : "Q") + " and turn"); }
    else if (k === "cut") { if (R.cu) { this.st = 1; this.cx = Math.min(this.cx, R.cuM || 0); } if (this.st && !R.cu && R.th > -1) this.done(this.cx < -2.1, this.cx < -2.7 ? "Roundhouse cutback" : this.cx < -2.1 ? "Cutback. Further back makes it a roundhouse" : "Further round, back to the foam"); else if (this.t > 12) this.done(0, "Up the face, then turn back to where you came from"); }
    else if (k === "tube") { this.tb = Math.max(this.tb, R.tubeT, R.bestTube); if (R.bestTube > 0 && !(R.tubeT > 0)) this.done(1, "In and out: " + sec(R.bestTube)); else if (!this.tb && R.p > 10) this.done(0, "Too far ahead. " + (T ? "STALL" : "E") + " and wait for the curl"); else if (this.t > 14) this.done(0, "Again"); }
    else if (k === "pump") { const u = R.pu ? R.pu.u : 0; if (R.pu && (!this.pq || u < this.pq)) this.pn++; this.pq = u; if (R.run || R.p < -2) this.done(0, "The wall was faster. " + (this.pn < 3 ? "Tap " + (T ? "PUMP" : "W") + " again and again" : "Keep the rhythm")); else if (this.t > 7) this.done(this.pn > 3, this.pn > 3 ? this.pn + " pumps, top speed " + km(this.top) : km(this.top) + " without pumping. Tap " + (T ? "PUMP" : "W") + " again and again"); }
  },
  show() {
    const x = this.X[this.k], h = this.hold; $("trn").className = h ? "hold" : this.end ? "end" : ""; $("trnT").textContent = x.name + (this.n ? " · " + this.ok + " of " + this.n : ""); $("trnB").innerHTML = h ? x.text() : ""; $("trnN").textContent = h || this.end ? this.note : ""; $("trnG").textContent = h ? TOUCH ? CTL === 1 ? "Touch an arrow to start" : "Touch the dial to start" : "Press an arrow key to start" : "";
    $("trnS").hidden = this.k === "take" || !!x.side; $("trnS").textContent = this.side > 0 ? "◀ Left" : "Right ▶"; $("trnS").setAttribute("aria-label", "Direction: " + (this.side > 0 ? "left" : "right") + ", change it");
  },
  page() { $("trD").textContent = "Direction: " + (this.side > 0 ? "left" : "right"); },
  init() {
    try { this.side = +localStorage.getItem("surfgame.side") > 0 ? 1 : -1; } catch (e) { }
    $("bSchool").onclick = () => MENU.first(() => MENU.open("school")); $("scT").onclick = () => TUT.start(); $("scR").onclick = () => MENU.open("train"); $("scB").onclick = () => MENU.open("single"); $("trB").onclick = () => MENU.open("school");
    for (const [id, k] of [["trTake", "take"], ["trCombo", "combo"], ["trSnap", "snap"], ["trCut", "cut"], ["trTube", "tube"], ["trPump", "pump"]]) $(id).onclick = () => { audioInit(); this.start(k); }; $("trD").onclick = () => { this.flip(); this.page(); }; $("trnS").onclick = e => { this.flip(); e.currentTarget.blur(); }; $("trnX").onclick = () => this.exit(); this.page();
  }
};
