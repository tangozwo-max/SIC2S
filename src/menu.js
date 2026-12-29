"use strict";
/* menu.js - arcade start: the bay seen from the cliff, main menu, then step by step: level (with the board in the showroom), break, conditions (ready-made or your own), and the kiosk mode (the game plays itself when nobody touches anything).
   G.menu = the cliff scene is running, G.title = no game is running (menu or kiosk). */
const MENU = {
  page: "main", mode: "free", sel: 0, idle: 0, wait: 25, spin: 0, slide: 1, kiosk: false, dirty: 0,
  STEPS: ["level", "spot", "cond", "set"], // the pages of the setup, in this order. set = the sliders behind "Change it yourself"
  ROWS: ["ft", "per", "wind", "crowd", "look", "go"], LEVELS: ["easy", "mid", "real", "expert"], TIMES: ["morning", "midday", "sunset"],
  multi: false, // setting up a session with a friend, see multi.js
  LOCK: ["ft", "per", "wind", "crowd"], locked(k) { return !G.real && this.LOCK.includes(k) || k === "crowd" && this.multi; }, // beginner: the sea is given
  level: () => !G.real ? 0 : G.xp ? 3 : G.mid ? 1 : 2,
  /* ready-made conditions: height in ft, period in s, wind -1 strong offshore .. 1 strong onshore, surfers, light */
  PRE: [
    { name: "North Sea", ft: 3, per: 7, wind: 1, n: 14, look: "morning" },
    { name: "Weekday", ft: 3, per: 9, wind: 0, n: 6, look: "sunset" },
    { name: "Good surf", ft: 6, per: 12, wind: -.5, n: 4, look: "morning" },
    { name: "Expert paradise", ft: 12, per: 14, wind: -1, n: 4, look: "midday" },
    { name: "Nazaré", ft: 20, per: 15, wind: .5, n: 3, look: "morning" }],
  preNow() { return this.PRE.findIndex(p => p.ft === SW.ft && p.per === SW.per && p.wind === SW.wind && (this.multi || p.n === crowdN()) && LOOKS[p.look] === look); },
  preLocked: p => !G.real || p.ft > MAXFT(),
  usePre(i) { const p = this.PRE[i]; if (this.preLocked(p)) return; $("sFt").value = p.ft; $("sPer").value = p.per; G.wnd = p.wind; if (!this.multi) G.cnR = p.n; look = LOOKS[p.look]; settings(); this.changed(); },
  NEED: [3, 2, 0, 1, 3, 1], spotLocked(i) { return this.NEED[i] > this.level(); }, needT: n => n > 2 ? "Only for experts" : "From " + ["Beginner", "Intermediate", "Advanced"][n], // the level from which a break is open: Shorebreak for everybody, The Reef and The Point from Intermediate, The Wedge from Advanced, Rocks and The Wall for experts
  // ---- pages
  open(page, mode) {
    if (mode) this.mode = mode; if (page === "main" || page === "single" || page === "keys") this.multi = false; if (page === "multi" || page === "join") this.multi = true; $("mName").value = $("mName").value || MP.name; const fresh = !G.menu; this.page = page; if (page === "spot" && this.spotLocked(SW.spot)) { SW.spot = this.level() ? 3 : 2; settings(); this.changed(); }
    if (page === "cond" && G.real && !this.chosen) { this.chosen = 1; if (!/[?&](ft|per|wind|crowd)=/.test(location.search)) this.usePre(2); } // the first time: good surf
    this.sel = page === "level" ? this.level() : page === "spot" ? SW.spot : page === "cond" ? G.real ? (this.preNow() + 6) % 6 : 5 : 0; this.idle = 0; this.kiosk = false; endTalks(); Object.assign(G, { title: true, menu: true, auto: false, paused: false, slow: 1, state: "TITLE", camMode: 0 }); UI.card(null); if (page !== "keys") this.back = page;
    document.body.className = "title " + page; this.lobby(); $("best").textContent = G.best ? "Best wave " + G.best.toFixed(2) : ""; if (fresh) this.scene(true); this.show();
  },
  /* waves, birds and surfers for the view from the cliff */
  scene(sea) {
    R = W = K = B = null; trail = []; parts.length = 0; P.wm = P.under = P.swim = P.tr = P.pv = P.foam = P.next = null; enter(SW.spot, SPOTS[SW.spot].dirs[0]); P.x = SPOTS[D.si].x; P.z = 40; actor.board = actor.pose = actor.leash = null; actor.shA = 0; actor.pos = [P.x, 0, -30];
    if (sea) seedSea(9); seedCrowd(); talkT = 1e9; for (const n of crowd) if (n.st === "OUT" && !n.stu) n.z = n.home.z; this.key0 = this.keyNow(); this.cr0 = this.crNow();
  },
  keyNow: () => [SW.ft, SW.per, SW.wind].join(), crNow() { return [crowdN(), this.level(), SW.spot].join(); }, changed() { this.dirty = .45; },
  view(dt) { // standing on the headland at the end of the bay
    const S = SPOTS[SW.spot], s0 = S.dirs.length > 1 ? S.x > 0 ? -1 : 1 : S.dirs[0], s = (S.x - s0 * 172 > 500 || S.x - s0 * 172 < -620) ? -s0 : s0, t = G.t, a = Math.min(RW / RH, 1.9), n = ss(1.5, .7, a), first = !this.on; this.on = 1; if (first) { this.vx = S.x; this.vs = s; } this.vx = damp(this.vx, S.x, 1.6, dt); this.vs = damp(this.vs, s, 1.6, dt); // glides along the beach to the chosen break
    const q = Math.abs(this.vs), ex = this.vx - this.vs * lerp(172 + 3 * Math.sin(t * .07), 200, n); cam.eye = [ex, lerp(36, 46, n) + .5 * Math.sin(t * .11) + 14 * (1 - q), lerp(-84, -70, n) + 95 * (1 - q)]; cam.at = [this.vx + this.vs * (28 + 4 * Math.sin(t * .05)), lerp(6, -46, n) - 22 * (1 - q), lerp(-72, -150, n) - 60 * (1 - q)]; cam.fov = lerp(.85, .80, n);
    this.vw = first ? S.run ? 1 : 0 : damp(this.vw || 0, S.run ? 1 : 0, 1.6, dt); if (this.vw > .001) { const w = this.vw, m = Math.sin(t * .06); cam.eye = V.lerp(cam.eye, [lerp(520, 535, n) + 4 * m, lerp(36, 48, n), lerp(26, 44, n)], w); cam.at = V.lerp(cam.at, [lerp(632, 676, n) + 5 * m, lerp(-3, -14, n), -205], w); cam.fov = lerp(cam.fov, lerp(.78, .86, n), w); } /* The Point: from the hill, so that you see the whole set peel down the headland */
    cam.roll = 0; cam.shake = 0; cam.last = null;
    this.spin += dt; this.slide = damp(this.slide, 0, 7, dt); if (this.dirty > 0 && (this.dirty -= dt) <= 0) { if (this.keyNow() !== this.key0) this.scene(true); else if (this.crNow() !== this.cr0) this.scene(false); }
  },
  tick() { const t = performance.now() / 1000, d = Math.min(t - (this.lt || t), 2); this.lt = t; if (!G.title) return; if (!this.kiosk && !this.multi && (this.idle += d) > this.wait) this.attract(); },
  attract() { this.kiosk = true; G.menu = false; this.on = 0; document.body.className = "title kiosk"; startAuto(); },
  go() { if (this.multi) { this.open("lobby"); MP.create(this.mode); return; } this.on = 0; UI.start(this.mode); },
  /* the pages of a session with a friend and the line in the pause menu */
  lobby() {
    $("lCode").textContent = MP.on && MP.host && MP.code ? MP.code : "· · · · ·"; $("lSay").textContent = $("jSay").textContent = MP.at; const no = !(MP.on && MP.host && MP.code); $("lInv").disabled = $("lGo").disabled = no; $("lInv").textContent = navigator.share && TOUCH ? "Send the link" : "Copy the link"; $("jGo").textContent = MP.on && !MP.host ? "Cancel" : "Join";
    $("pRoom").hidden = $("pInv").hidden = !MP.on; $("pInv").hidden = !MP.on || !MP.host || MP.up; $("pRoom").textContent = !MP.on ? "" : MP.up ? "Surfing with " + FR.name + ". The sea does not stop" : MP.host ? "Your friend can come in with the code " + MP.code : MP.at;
  },
  async invite(b) { const u = MP.link(), t = b.textContent; try { if (navigator.share && TOUCH) { await navigator.share({ title: "Sorry I came 2 surf!", text: "Come surfing with me. Code " + MP.code, url: u }); return; } await navigator.clipboard.writeText(u); b.textContent = "Copied"; } catch (e) { if (e.name === "AbortError") return; b.textContent = u; } setTimeout(() => { b.textContent = t; }, 2500); },
  knock() { if (MP.on && !MP.host) { MP.leave(); this.lobby(); return; } audioInit(); this.saveName(); $("jCode").blur(); MP.join($("jCode").value); this.lobby(); },
  saveName() { MP.name = MP.clean($("mName").value); try { localStorage.setItem("surfgame.name", MP.name); } catch (e) { } },
  // ---- setup rows
  val(k) { return k === "level" ? ["Beginner", "Intermediate", "Advanced", "Expert"][this.level()] : k === "crowd" ? this.multi ? "You two" : G.real ? String(crowdN() || "Nobody") : BEG.n + " + coach" : k === "look" ? look.name : k === "gfx" ? GFX[G.gfx] : k === "ft" ? $("vFt").textContent : k === "wind" ? $("vWi").textContent : k === "spot" ? SPOTS[SW.spot].name : $("vPer").textContent; },
  part(k) { return k === "level" ? (this.level() + 1) / 4 : k === "ft" ? (SW.ft - 1) / 19 : k === "per" ? (SW.per - 6) / 12 : k === "wind" ? (SW.wind * 2 + 3) / 5 : k === "spot" ? (SW.spot + 1) / SPOTS.length : k === "crowd" ? crowdN() / 24 : k === "gfx" ? (G.gfx + 1) / 3 : (this.TIMES.findIndex(q => LOOKS[q] === look) + 1) / 3; },
  set(k, v) { if (this.locked(k)) return; // v = position 0..1 on the bar
    if (k === "level") this.setLevel(clamp(Math.floor(v * 4), 0, 3)); else if (k === "wind") { G.wnd = clamp(Math.floor(v * 5), 0, 4) / 2 - 1; settings(); } else if (k === "spot") { SW.spot = clamp(Math.floor(v * SPOTS.length), 0, SPOTS.length - 1); settings(); } else if (k === "gfx") setGfx(clamp(Math.floor(v * 3), 0, 2)); else if (k === "look") look = LOOKS[this.TIMES[clamp(Math.floor(v * 3), 0, 2)]]; else { const [id, a, b] = { ft: ["sFt", 1, 20], per: ["sPer", 6, 18], crowd: ["sCr", 0, 24] }[k]; let q = Math.round(lerp(a, b, clamp(v, 0, 1))); $(id).value = k === "ft" ? Math.min(q, MAXFT()) : q; this.apply(k); } this.changed(); this.show();
  },
  apply(k) { if (k === "crowd") G[G.real ? "cnR" : "cnE"] = +$("sCr").value; settings(); },
  setLevel(i) { if (i === this.level()) return; this.slide = i > this.level() ? 1 : -1; G.real = i > 0; G.mid = i === 1; G.xp = i === 3; settings(); },
  step(k, d) {
    if (k === "go" || this.locked(k)) return; if (k === "level") this.setLevel((this.level() + d + 4) % 4); else if (k === "wind") { G.wnd = clamp(G.wnd + d * .5, -1, 1); settings(); } else if (k === "spot") { SW.spot = (SW.spot + d + SPOTS.length) % SPOTS.length; settings(); } else if (k === "gfx") setGfx(clamp(G.gfx + d, 0, 2)); else if (k === "look") look = LOOKS[this.TIMES[(this.TIMES.findIndex(q => LOOKS[q] === look) + d + 3) % 3]];
    else { const e = $({ ft: "sFt", per: "sPer", crowd: "sCr" }[k]); e.value = k === "ft" ? clamp(SW.ft + d, 1, MAXFT()) : +e.value + d; this.apply(k); } this.changed(); this.show();
  },
  where() { const S = SPOTS[SW.spot], d = S.run ? 34 * D.k : (S.i ? 0 : -60) - S.lu, h = S.run ? bedAt(168 * D.k) : bedAt(d * bedN(S.x)); return "Breaks about " + Math.round(d / 5) * 5 + " m " + (S.run ? "off the rocks" : "from the beach") + " in " + h.toFixed(1) + " m of water"; },
  info() { // the text under the list: about what is selected
    const p = this.page, k = this.ROWS[this.sel], e = $("mInfo"); if (p === "level") e.textContent = $("mDesc").textContent;
    else if (p === "spot") { const q = SPOTS[SW.spot], d = document.createElement("span"); d.className = "tags"; for (const [n, v] of q.info) { const e = document.createElement("span"), b = document.createElement("b"); e.textContent = n; b.textContent = v; e.append(b); d.append(e); } e.textContent = q.text; e.prepend(d); }
    else if (p === "cond") e.textContent = !G.real ? "Beginners always get the same friendly sea" : SW.ft >= 20 ? "20 ft: you get the 9'0 gun" : this.where() + ". " + WINDS[Math.round(SW.wind * 2) + 2][1];
    else if (p === "set") e.textContent = k === "crowd" ? $("cDesc").textContent : k === "wind" ? WINDS[Math.round(SW.wind * 2) + 2][1] : k === "ft" && G.mid && SW.ft >= 8 ? "Bigger waves only in Advanced and Expert" : k === "ft" && !G.xp && SW.ft >= 15 ? "Bigger waves only in Expert" : k === "ft" && SW.ft >= 20 ? "20 ft: you get the 9'0 gun" : k === "look" ? "Where the sun stands" : this.where() + ". " + $("sDesc").textContent;
    else e.textContent = "";
  },
  sum: (ft, per, w, n, l) => MENU.multi ? ft + " ft · " + per + " s · " + WINDS[Math.round(w * 2) + 2][0].toLowerCase() + " · " + l : ft + " ft · " + per + " s · " + WINDS[Math.round(w * 2) + 2][0].toLowerCase() + " · " + (n ? n + (n === 1 ? " surfer" : " surfers") : "nobody") + " · " + l,
  lists: { main: "#mMain button", single: "#mOne button", multi: "#mTwo button", join: "#mJoin button", lobby: "#mLobby button", keys: "#mKeys button", level: "#mLevel .pick", spot: "#mSpot .pick", cond: "#mCond .pick", set: "#mSet [data-row]" },
  show() {
    const p = this.page, L = [...document.querySelectorAll(this.lists[p])], step = this.STEPS.indexOf(p); this.sel = clamp(this.sel, 0, Math.max(L.length - 1, 0));
    const cond = [...document.querySelectorAll("#mCond .pick")], own = cond[5]; cond.forEach((e, i) => { if (e === own) return; const q = this.PRE[i], no = G.real && this.preLocked(q); e.hidden = !G.real; e.classList.toggle("lock", no); e.setAttribute("aria-disabled", no); e.lastChild.textContent = no ? (q.ft > 15 ? "Only for experts" : "From Advanced") : this.sum(q.ft, q.per, q.wind, q.n, q.look); });
    own.firstChild.textContent = G.real ? "Custom" : "Beginner sea"; own.lastChild.textContent = G.real && this.preNow() >= 0 ? "Set all parameters yourself" : this.sum(SW.ft, SW.per, SW.wind, crowdN(), look.name.toLowerCase());
    document.querySelectorAll("#mSpot .pick").forEach((e, i) => { const no = this.spotLocked(i); e.classList.toggle("lock", no); e.setAttribute("aria-disabled", no); e.lastChild.textContent = no ? this.needT(this.NEED[i]) : SPOTS[i].tag; });
    L.forEach((e, i) => e.classList.toggle("sel", i === this.sel));
    for (const e of document.querySelectorAll("#mSet [data-row]")) { const k = e.dataset.row; e.classList.toggle("lock", this.locked(k)); e.querySelectorAll("button").forEach(q => q.disabled = this.locked(k)); e.querySelector("b").textContent = this.val(k); e.querySelector("i").style.width = this.part(k) * 100 + "%"; }
    if (step >= 0) { const m = [this.mode === "heat" ? "Heat" : "Free surf"]; if (this.multi) m.unshift("With a friend"); if (step > 0) m.push(this.val("level")); if (step > 1) m.push(SPOTS[SW.spot].name); $("mPath").textContent = m.join(" · "); $("mHead").textContent = ["Choose your level", "Choose your break", "Choose the conditions", "Custom conditions"][step]; const go = step > 1; $("bGo").textContent = go ? this.multi ? "Open the room" : "Let's go!" : "Next"; $("bGo").classList.toggle("sel", p === "set" && this.ROWS[this.sel] === "go"); $("bOwn").hidden = p !== "cond" || G.real; this.info(); const s = p === "set" && this.ROWS[this.sel] === "go" ? $("bGo") : L[this.sel]; if (s && s.scrollIntoView) s.scrollIntoView({ block: "nearest" }); }
    const b = MYBOARDS[myBoard()], gun = myBoard() === "gun"; if (this.bk && this.bk !== b.name && Math.abs(this.slide) < .1) this.slide = 1; this.bk = b.name; $("bName").textContent = b.name; $("bDim").textContent = b.dim; $("bLev").textContent = this.val("level"); [["stT", b.turn / 1.65], ["stS", gun ? 1 : [.50, .58, .72, .84][this.level()]], ["stP", gun ? 1 : [.78, .72, .50, .42][this.level()]], ["stD", b.duck / 1.15], ["stG", b.sail / 1.7]].forEach(([i, v]) => $(i).style.width = Math.max(v, .06) * 100 + "%");
  },
  // ---- input. Returns true when the key was used here
  nav(c) {
    this.idle = 0; if (this.optOn) return this.optNav(c); if (this.kiosk) { this.open("main"); return; } const p = this.page, d = c === "up" || c === "left" ? -1 : 1;
    if (c === "ok") { if (this.FLAT.includes(p)) document.querySelectorAll(this.lists[p])[this.sel].click(); else if (p === "keys") this.open("main"); else this.next(); return; }
    if (c === "back") { this.back1(); return; }
    if (p === "set") { if (c === "left" || c === "right") this.step(this.ROWS[this.sel], d); else { const n = this.ROWS.length; do this.sel = (this.sel + n + d) % n; while (this.locked(this.ROWS[this.sel])); this.show(); } return; }
    if (this.FLAT.includes(p)) { if (c === "up" || c === "down") { const n = document.querySelectorAll(this.lists[p]).length; this.sel = (this.sel + n + d) % n; this.show(); } return; }
    if (p === "cond" && c === "right") { this.open("set"); return; } if (p === "cond" && c === "left") return; if (p === "level") this.pick((this.sel + 4 + d) % 4);
    else if (p === "spot") { const n = SPOTS.length, two = getComputedStyle($("mSpot")).gridTemplateColumns.split(" ").length > 1, q = two && (c === "up" || c === "down") ? 2 : 1; let i = this.sel; for (let k = 0; k < n; k++) { i = (i + d * q + n) % n; if (!this.spotLocked(i)) break; if (q > 1 && k === 2) i = (i + 1) % n; } if (!this.spotLocked(i)) this.pick(i); }
    else if (p === "cond" && G.real) { let i = this.sel; do i = (i + 6 + d) % 6; while (i < 5 && this.preLocked(this.PRE[i])); this.pick(i); }
  },
  pick(i) { // select in a list: the sea and the board change at once
    const p = this.page; if (p === "spot" && this.spotLocked(i) || p === "cond" && i < 5 && this.preLocked(this.PRE[i])) { $("mInfo").textContent = p === "spot" ? SPOTS[i].name + ": " + this.needT(this.NEED[i]).toLowerCase().replace("from ", "open from ") + ". Go back to change your level" : this.PRE[i].name + ": " + this.PRE[i].ft + " ft is too big for " + this.val("level"); return false; }
    this.sel = i; if (p === "level") { this.setLevel(i); this.changed(); } else if (p === "spot") { SW.spot = i; settings(); this.changed(); } else if (p === "cond" && i < 5) this.usePre(i); this.show(); return true;
  },
  next() { const p = this.page; if (p === "level") this.open("spot"); else if (p === "spot") this.open("cond"); else if (p === "cond" && this.sel === 5 && G.real) this.open("set"); else this.go(); },
  FLAT: ["main", "single", "multi", "join", "lobby"], // pages that are only a list of buttons
  back1() { const i = this.STEPS.indexOf(this.page), p = this.page; if (p === "lobby" || p === "join") { MP.leave(); this.open("multi"); } else if (i === 0) this.open(this.multi ? "multi" : "single"); else if (i > 0) this.open(this.STEPS[i - 1]); else if (this.page !== "main") this.open("main"); },
  // ---- settings, top right: music, sound, graphics. In the game too, then it pauses
  optOn: false, optSel: 0, OPTS: ["music", "sound", "gfx"],
  optOpen(on) { if (on === this.optOn) return; if (on) { this.optRun = isPlay() && !G.paused; if (this.optRun) UI.pause(true); } else if (this.optRun) UI.pause(false); this.optOn = on; this.optSel = 0; document.body.parentNode.classList.toggle("opts", on); this.optShow(); },
  optVal: k => k === "music" ? MU.n < 0 ? "Off" : "Track " + (MU.n + 1) : k === "sound" ? soundOn ? "On" : "Off" : GFX[G.gfx], optPart: k => k === "music" ? (MU.n + 1) / TRACKS.length : k === "sound" ? soundOn ? 1 : 0 : (G.gfx + 1) / 3,
  optStep(k, d) { if (k === "music") musicSet((MU.n + 1 + d + TRACKS.length + 1) % (TRACKS.length + 1) - 1); else if (k === "sound") UI.sound(); else setGfx(clamp(G.gfx + d, 0, 2)); this.optShow(); },
  optSet(k, v) { if (k === "music") { const n = clamp(Math.floor(v * (TRACKS.length + 1)), 0, TRACKS.length) - 1; if (n !== MU.n) musicSet(n); } else if (k === "sound") { if (v > .5 !== soundOn) UI.sound(); } else { const n = clamp(Math.floor(v * 3), 0, 2); if (n !== G.gfx) setGfx(n); } this.optShow(); },
  optShow() { document.querySelectorAll("#opts [data-row]").forEach((e, i) => { const k = e.dataset.row; e.classList.toggle("sel", i === this.optSel); e.querySelector("b").textContent = this.optVal(k); e.querySelector("i").style.width = this.optPart(k) * 100 + "%"; }); $("oInfo").textContent = ["Goes on to the next track at the end", "Waves, voices and birds, and the music too", ["Fewer pixels and drops, for slow devices", "Sharp picture, a few stones under water", "Everything: rocks, sea grass and fish under water"][G.gfx]][this.optSel]; },
  optNav(c) { if (c === "back" || c === "ok") this.optOpen(false); else if (c === "up" || c === "down") { this.optSel = (this.optSel + (c === "up" ? 2 : 1)) % 3; this.optShow(); } else this.optStep(this.OPTS[this.optSel], c === "left" ? -1 : 1); },
  key(e) {
    if (e.target && e.target.classList && e.target.classList.contains("inp")) { if (e.key === "Enter") { if (e.target.id === "jCode") this.knock(); else e.target.blur(); } else if (e.key === "Escape") e.target.blur(); return true; } // typing a name or a code
    if (!G.title && !this.optOn || UI.studyOpen()) return false; const k = e.key.toLowerCase(), c = { arrowup: "up", w: "up", arrowdown: "down", s: "down", arrowleft: "left", a: "left", arrowright: "right", d: "right", escape: "back", backspace: "back", enter: "ok", " ": "ok" }[k]; if (["shift", "control", "alt", "meta"].includes(k)) return true;
    if (this.kiosk && !this.optOn) { e.preventDefault(); this.nav("ok"); return true; } if (!c) return this.optOn && k !== "m" && k !== "n"; if (e.repeat && (c === "ok" || c === "back")) return true; e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); this.nav(c); return true;
  },
  pad(x, y, ok, back) { const c = ok ? "ok" : back ? "back" : y < -.5 ? "up" : y > .5 ? "down" : x < -.5 ? "left" : x > .5 ? "right" : ""; const t = performance.now(); if (c && (c !== this.pc || t > this.pt && c !== "ok" && c !== "back")) { this.pt = t + (c === this.pc ? 130 : 380); this.pc = c; this.nav(c); } else if (!c) this.pc = ""; },
  init() {
    addEventListener("pointermove", () => { if (!this.kiosk) this.idle = 0; }); addEventListener("pointerdown", () => { if (!this.kiosk) this.idle = 0; }, true); $("kio").onclick = () => { audioInit(); this.nav("ok"); };
    $("bHeat").onclick = () => this.open("level", "heat"); $("bFree").onclick = () => this.open("level", "free"); $("bKeys").onclick = () => this.open("keys"); $("bOne").onclick = () => this.open("single"); $("bTwo").onclick = () => this.open("multi");
    $("tFree").onclick = () => { this.saveName(); this.multi = true; this.open("level", "free"); }; $("tHeat").onclick = () => { this.saveName(); this.multi = true; this.open("level", "heat"); }; $("tJoin").onclick = () => { this.saveName(); MP.at = ""; this.open("join"); if (!TOUCH) $("jCode").focus(); };
    $("jGo").onclick = () => this.knock(); $("jCode").oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5); }; $("mName").onchange = () => this.saveName(); $("lInv").onclick = $("pInv").onclick = e => this.invite(e.currentTarget); $("lGo").onclick = () => MP.begin(); for (const i of ["oBack", "tBack", "jBack", "lBack"]) $(i).onclick = () => this.back1(); $("kBack").onclick = $("sBack").onclick = () => this.back1(); $("bGo").onclick = () => { if (this.page === "cond") this.go(); else this.next(); }; $("bOwn").onclick = () => this.open("set");
    /* the lists: first click selects, a click on the selected one goes on */
    const mk = (box, L) => { for (const [i, [a, b]] of L.entries()) { const e = document.createElement("button"), x = document.createElement("b"), y = document.createElement("span"); e.className = "pick"; x.textContent = a; y.textContent = b; e.append(x, y); e.addEventListener("click", v => { v.currentTarget.blur(); this.idle = 0; if (this.sel === i) this.next(); else if (this.pick(i) && this.page === "cond" && i === 5) this.open("set"); }); $(box).append(e); } };
    mk("mLevel", [["Beginner", "8'0 softboard · Shorebreak, 2 ft, with a coach"], ["Intermediate", "7'6 funboard · The Reef, The Point, up to 8 ft"], ["Advanced", "5'8 hybrid · also The Wedge, up to 15 ft"], ["Expert", "5'8 shortboard · all breaks, up to 20 ft, no help"]]); mk("mSpot", SPOTS.map(s => [s.name, s.tag])); mk("mCond", [...this.PRE.map(p => [p.name, ""]), ["Custom", ""]]);
    $("setB").onclick = e => { e.currentTarget.blur(); audioInit(); this.optOpen(!this.optOn); }; $("oX").onclick = () => this.optOpen(false); $("pOpt").onclick = () => this.optOpen(true); $("opts").addEventListener("pointerdown", e => { if (e.target === $("opts")) this.optOpen(false); });
    this.bars("#opts [data-row]", (k, v) => this.optSet(k, v), (k, d) => this.optStep(k, d), i => { this.optSel = i; this.optShow(); }); this.optShow();
    for (const pg of this.FLAT) document.querySelectorAll(this.lists[pg]).forEach((e, i) => e.addEventListener("pointermove", v => { if (this.sel !== i && (v.movementX || v.movementY)) { this.sel = i; this.show(); } }));
    this.bars("#mSet [data-row]", (k, v) => this.set(k, v), (k, d) => this.step(k, d), i => { this.sel = i; this.show(); });
  },
  bars(q, set, step, sel) { // rows with arrows and a bar to drag
    document.querySelectorAll(q).forEach((e, i) => {
      const k = e.dataset.row, bar = e.querySelector("u"), at = v => { const r = bar.getBoundingClientRect(); set(k, (v.clientX - r.left) / r.width); }; let dn = false; e.addEventListener("pointerdown", () => { if (!this.locked(k)) sel(i); });
      bar.addEventListener("pointerdown", v => { dn = true; try { bar.setPointerCapture(v.pointerId); } catch (_) { } if (k === "sound") step(k, 1); else at(v); }); bar.addEventListener("pointermove", v => { if (dn && k !== "sound") at(v); }); for (const n of ["pointerup", "pointercancel"]) bar.addEventListener(n, () => dn = false);
      e.querySelectorAll("button").forEach((b, j) => { let t = 0; const d = j ? 1 : -1, stop = () => clearTimeout(t), rep = () => { step(k, d); t = setTimeout(rep, 90); }; b.addEventListener("pointerdown", () => { stop(); step(k, d); if (k === "ft" || k === "per" || k === "crowd") t = setTimeout(rep, 420); }); for (const n of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(n, stop); b.addEventListener("click", v => { if (!v.detail) step(k, d); }); }); // click without a pointer = screen reader or keyboard
    });
  },
  // ---- showroom: the board stands on a small podium and turns, she stands next to it
  podium: null,
  mkPodium() {
    const v = [], N = 48, q = (r, y, i) => { const a = i / N * 2 * Math.PI; return [r * Math.cos(a), y, r * Math.sin(a)]; }, put = (p, n, c, g) => v.push(...p, ...n, ...c, g), C = [.07, .22, .25], E = [1, .70, .24];
    for (let i = 0; i < N; i++) { const up = [0, 1, 0]; for (const p of [[0, 0, 0], q(.50, 0, i + 1), q(.50, 0, i)]) put(p, up, C, .5); for (const [r, y0, y1, c] of [[.50, 0, 0, E], [.54, 0, -.09, E]]) { const r0 = y0 === y1 ? .50 : .54, r1 = .54, a = q(r0, y0, i), b = q(r0, y0, i + 1), d = q(r1, y1, i), e = q(r1, y1, i + 1), n = y0 === y1 ? up : q(1, 0, i + .5); for (const p of [a, b, d, b, e, d]) put(p, n, c, .3); } }
    this.podium = makeVAO(new Float32Array(v), [3, 3, 4]); this.podium.n = v.length / 10;
  },
  draw() {
    const r = $("show").getBoundingClientRect(); if (r.width < 40 || r.height < 60 || !$("show").offsetParent) return; if (!this.podium) this.mkPodium(); const k = RW / innerWidth, S = V.norm([-.45, .62, .70]), vp = VP, eye = cam.eye, un = cam.under, b = MYBOARDS[myBoard()], asp = r.width / r.height;
    const h = 2.62 + .34 * ss(2.35, 2.75, b.len), d = Math.max(h / 2, 1.06 / asp) / Math.tan(.19), E = [0, 1.45, d], L = M4.look(E, [0, 1.13 + .17 * ss(2.35, 2.75, b.len), 0], 0); VP = M4.mul(M4.persp(.38, asp, .5, 60), L.m); cam.eye = E; cam.under = false; gl.viewport(Math.round(r.left * k), Math.round(RH - r.bottom * k), Math.round(r.width * k), Math.round(r.height * k)); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(pObj); common(pObj); gl.uniform3fv(pObj.u("uSun"), S); gl.uniform3fv(pObj.u("uSunC"), [1.55, 1.42, 1.22]); gl.uniform1f(pObj.u("uSee"), 0);
    const sl = this.slide, a = this.spin * .75 + sl * 3.2, bx = .42 + sl * .9, s = Math.sin(a), c = Math.cos(a), o = -b.tail + .05, m = clamp(1 - Math.abs(sl) * 1.1, .02, 1); drawObj(this.podium, this.podium.n, M4.basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [.42, 0, 0]), 0, 1);
    drawObj(b.mesh, b.mesh.n, M4.basis([-c * m, 0, s * m], [s * m, 0, c * m], [0, m, 0], [bx, o * m, 0]), 0, 1);
    const t = this.spin, w = poseWalk(0, 0), z = .012 * Math.sin(t * 1.7), p = Object.assign(w, { pel: [.03, .935, 0], che: [.01, 1.405 + z, .02], shAx: V.norm([1, -.05, -.10]), head: [.015, 1.60 + z, .055], look: V.norm([.55 + .35 * Math.sin(t * .37), -.02 + .1 * Math.sin(t * .53), 1]), haL: [.40, 1.12 + z, .20], elL: [.5, -1, -.4], haR: [-.27, .90, .06], elR: [-.6, 0, -1], ftL: [.15, .02, .06], ftR: [-.11, .02, -.02], toL: V.norm([.45, 0, 1]), toR: V.norm([-.25, 0, 1]) });
    { // she listens to the menu music: a small nod down on every beat, the front foot taps
      const B = menuBeat(), n = B.a * (Math.pow(.5 + .5 * Math.cos(B.p * 6.2832), 1.6) * lerp(B.k, B.k1, ss(.4, .6, B.p))), f = B.a * ss(.25, .62, B.p) * (1 - ss(.80, .99, B.p)); p.head = V.add(p.head, [0, -.010 * n, .014 * n]); p.look = V.norm(V.add(p.look, [0, -.17 * n + .03 * B.a, 0])); p.che = V.add(p.che, [0, -.005 * n, .003 * n]); p.pel = V.add(p.pel, [.004 * B.a * Math.sin(B.p * 3.1416), -.003 * n, 0]); p.toL = V.norm([.45, .30 * f, 1]);
    }
    drawSurfer(M4.basis(V.norm([1, 0, -.28]), [0, 1, 0], V.norm([.28, 0, 1]), [-.50, 0, .05]), p, 1); VP = vp; cam.eye = eye; cam.under = un; gl.viewport(0, 0, RW, RH);
  }
};
