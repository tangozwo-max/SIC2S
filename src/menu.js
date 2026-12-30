"use strict";
/* menu.js - arcade start: the bay seen from the cliff, main menu, then step by step: level (with the board in the showroom), break, conditions (ready-made or your own), and the kiosk mode (the game plays itself when nobody touches anything).
   G.menu = the cliff scene is running, G.title = no game is running (menu or kiosk). */
const MENU = {
  page: "main", mode: "free", sel: 0, idle: 0, wait: 25, spin: 0, slide: 1, kiosk: false, dirty: 0,
  STEPS: ["level", "spot", "cond", "set"], // the pages of the setup, in this order. set = the sliders behind "Change it yourself"
  ROWS: ["ft", "per", "wind", "crowd", "look", "go"], LEVELS: ["easy", "mid", "real", "expert"], TIMES: ["morning", "midday", "sunset"],
  multi: false, // setting up a session with a friend, see multi.js
  LOCK: ["ft", "per", "wind", "crowd"], locked(k) { return !G.real && this.LOCK.includes(k) || k === "crowd" && (this.multi || this.mode === "heat"); }, // beginner: the sea is given
  level: () => !G.real ? 0 : G.xp ? 3 : G.mid ? 1 : 2,
  /* ready-made conditions: height in ft, period in s, wind -1 strong offshore .. 1 strong onshore, surfers, light */
  PRE: [
    { name: "North Sea", ft: 3, per: 7, wind: 1, n: 14, look: "morning" },
    { name: "Weekday", ft: 3, per: 9, wind: 0, n: 6, look: "sunset" },
    { name: "Good surf", ft: 6, per: 12, wind: -.5, n: 4, look: "morning" },
    { name: "Expert paradise", ft: 12, per: 14, wind: -1, n: 4, look: "midday" },
    { name: "Nazaré", ft: 20, per: 15, wind: .5, n: 3, look: "morning" }],
  preNow() { return this.PRE.findIndex(p => p.ft === SW.ft && p.per === SW.per && p.wind === SW.wind && (this.multi || p.n === crowdN()) && LOOKS[p.look] === look); },
  preLocked: p => !G.real || p.ft > MAXFT() || SW.spot === 0 && p.ft < 6,
  usePre(i) { const p = this.PRE[i]; if (this.preLocked(p)) return; $("sFt").value = p.ft; $("sPer").value = p.per; G.wnd = p.wind; if (!this.multi) G.cnR = p.n; look = LOOKS[p.look]; settings(); this.changed(); },
  NEED: [3, 2, 0, 1, 3, 1], spotLocked(i) { return this.NEED[i] > this.level(); }, needT: n => n > 2 ? "Only for experts" : "From " + ["Beginner", "Intermediate", "Advanced"][n], // the level from which a break is open: Shorebreak for everybody, The Reef and The Point from Intermediate, The Wedge from Advanced, Rocks and The Wall for experts
  // ---- pages
  open(page, mode) {
    if (mode) this.mode = mode; if (page === "main" || page === "single" || page === "keys") this.multi = false; if (page === "multi" || page === "join") this.multi = true; $("mName").value = $("mName").value || MP.name; const fresh = !G.menu; this.page = page; if ((page === "spot" || page === "cond") && this.spotLocked(SW.spot)) { SW.spot = this.level() ? 3 : 2; settings(); this.changed(); }
    if (page === "cond" && G.real && SW.spot === 0 && SW.ft < 6) this.usePre(2); if (page === "cond" && G.real && !this.chosen) { this.chosen = 1; if (!/[?&](ft|per|wind|crowd)=/.test(location.search)) this.usePre(2); } // the first time: good surf
    this.sel = page === "level" ? this.level() : page === "spot" ? SW.spot : page === "cond" ? G.real ? (this.preNow() + 6) % 6 : 5 : 0; this.idle = 0; this.kiosk = false; endTalks(); Object.assign(G, { title: true, menu: true, auto: false, paused: false, slow: 1, state: "TITLE", camMode: 0 }); UI.card(null); if (page !== "keys") this.back = page;
    document.body.className = "title " + page; this.lobby();  if (fresh) this.scene(true); this.show();
  },
  /* waves, birds and surfers for the view from the cliff */
  scene(sea) {
    R = W = K = B = null; trail = []; parts.length = 0; P.wm = P.under = P.swim = P.tr = P.pv = P.foam = P.next = null; enter(SW.spot, SPOTS[SW.spot].dirs[0]); P.x = SPOTS[D.si].x; P.z = 40; actor.board = actor.pose = actor.leash = null; actor.shA = 0; actor.pos = [P.x, 0, -30];
    if (sea) seedSea(9); seedCrowd(); talkT = 1e9; for (const n of crowd) if (n.st === "OUT" && !n.stu) n.z = n.home.z; this.key0 = this.keyNow(); this.cr0 = this.crNow();
  },
  keyNow: () => [SW.ft, SW.per, SW.wind].join(), crNow() { return [crowdN(), this.level(), SW.spot].join(); }, changed() { this.dirty = .45; },
  RATE: .36, // the sea in the menu: from up on the cliff real speed looks much too fast
  view(dt) { dt /= this.RATE; // standing on the headland at the end of the bay
    const S = SPOTS[SW.spot], s0 = S.dirs.length > 1 ? S.x > 0 ? -1 : 1 : S.dirs[0], s = (S.x - s0 * 172 > 500 || S.x - s0 * 172 < -620) ? -s0 : s0, t = G.t, a = Math.min(RW / RH, 1.9), n = ss(1.5, .7, a), first = !this.on; this.on = 1; if (first) { this.vx = S.x; this.vs = s; } this.vx = damp(this.vx, S.x, 1.6, dt); this.vs = damp(this.vs, s, 1.6, dt); // glides along the beach to the chosen break
    /* above the beach, looking along it and turned a little out to sea */
    const q = Math.abs(this.vs), ex = this.vx - this.vs * lerp(138 + 3 * Math.sin(t * .07), 158, n); cam.eye = [ex, lerp(27, 36, n) + .4 * Math.sin(t * .11) + 14 * (1 - q), lerp(-16, -6, n) + 30 * (1 - q)]; cam.at = [this.vx + this.vs * (22 + 4 * Math.sin(t * .05)), lerp(1, -36, n) - 14 * (1 - q), lerp(-86, -118, n) - 40 * (1 - q)]; cam.fov = lerp(.74, .72, n);
    this.vw = first ? S.run ? 1 : 0 : damp(this.vw || 0, S.run ? 1 : 0, 1.6, dt); if (this.vw > .001) { const w = this.vw, m = Math.sin(t * .06); cam.eye = V.lerp(cam.eye, [lerp(520, 535, n) + 4 * m, lerp(33, 44, n), lerp(26, 44, n)], w); cam.at = V.lerp(cam.at, [lerp(618, 660, n) + 5 * m, lerp(-2, -12, n), -205], w); cam.fov = lerp(cam.fov, lerp(.68, .76, n), w); } /* The Point: from the hill, so that you see the whole set peel down the headland */
    /* choosing the break: close to it, from the beach side, so that one sees the wave itself */
    this.zm = first ? this.page === "spot" ? 1 : 0 : damp(this.zm || 0, this.page === "spot" ? 1 : 0, 1.8, dt); if (this.zm > .001) {
      const T = S.v > 2 || S.i === 2 && G.real ? 26 : 34, tx = S.run ? S.x - 62 : S.x + s * 6, tz = (S.run ? coast(S.x - 62) - 62 : breakZ(1, S)) + 6; this.zx = first || this.zx === undefined ? tx : damp(this.zx, tx, 1.8, dt); this.zz = first || this.zz === undefined ? tz : damp(this.zz, tz, 1.8, dt); const far = Math.min(1, Math.abs(this.zx - tx) / 160), side = S.run ? 1 : this.vs, H = 1 + ss(6, 18, D.ft || SW.ft) * .5;
      const e = [this.zx - side * lerp(46, 40, n) * H, lerp(11, 17, n) * H + 34 * far + .3 * Math.sin(t * .11), this.zz + T * H + 20 * far + (1 - Math.abs(this.vs)) * 14]; e[1] = Math.max(e[1], landH(e[0], e[2]) + 5); const a = [this.zx + side * 7 + 1.2 * Math.sin(t * .05), lerp(-2.5, -9, n), this.zz - 4];
      cam.eye = V.lerp(cam.eye, e, this.zm); cam.at = V.lerp(cam.at, a, this.zm); cam.fov = lerp(cam.fov, lerp(.74, .86, n), this.zm); } else this.zx = undefined;
    if (this.page === "spot" && n >= .5) cam.at = [cam.at[0], cam.at[1] - 12, cam.at[2]]; if (["spot", "cond", "set"].includes(this.page) && n < .5) { const e = cam.eye, a = cam.at, dx = a[0] - e[0], dz = a[2] - e[2], k = -.16 * cam.fov / .74; cam.at = [e[0] + dx - dz * k, a[1], e[2] + dz + dx * k]; } // the text is on the left: the wave to the right of it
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
  val(k) { return k === "level" ? ["Beginner", "Intermediate", "Advanced", "Expert"][this.level()] : k === "crowd" ? this.mode === "heat" && !this.multi ? "1 opponent" : this.multi ? "You two" : G.real ? String(crowdN() || "Nobody") : BEG.n + " + coach" : k === "look" ? look.name : k === "gfx" ? GFX[G.gfx] : k === "ft" ? $("vFt").textContent : k === "wind" ? $("vWi").textContent : k === "spot" ? SPOTS[SW.spot].name : $("vPer").textContent; },
  part(k) { return k === "level" ? (this.level() + 1) / 4 : k === "ft" ? (SW.ft - 1) / 19 : k === "per" ? (SW.per - 6) / 12 : k === "wind" ? (SW.wind * 2 + 3) / 5 : k === "spot" ? (SW.spot + 1) / SPOTS.length : k === "crowd" ? crowdN() / 24 : k === "gfx" ? (G.gfx + 1) / 3 : (this.TIMES.findIndex(q => LOOKS[q] === look) + 1) / 3; },
  set(k, v) { if (this.locked(k)) return; // v = position 0..1 on the bar
    if (k === "level") this.setLevel(clamp(Math.floor(v * 4), 0, 3)); else if (k === "wind") { G.wnd = clamp(Math.floor(v * 5), 0, 4) / 2 - 1; settings(); } else if (k === "spot") { SW.spot = clamp(Math.floor(v * SPOTS.length), 0, SPOTS.length - 1); settings(); } else if (k === "gfx") setGfx(clamp(Math.floor(v * 3), 0, 2)); else if (k === "look") look = LOOKS[this.TIMES[clamp(Math.floor(v * 3), 0, 2)]]; else { const [id, a, b] = { ft: ["sFt", 1, 20], per: ["sPer", 6, 18], crowd: ["sCr", 0, 24] }[k]; let q = Math.round(lerp(a, b, clamp(v, 0, 1))); $(id).value = k === "ft" ? Math.min(q, MAXFT()) : q; this.apply(k); } this.changed(); this.show();
  },
  apply(k) { if (k === "crowd") G[G.real ? "cnR" : "cnE"] = +$("sCr").value; settings(); },
  who(i) { i = (i + AVATARS.length) % AVATARS.length; if (AVATARS[i] !== AV) { setAvatar(i); this.pop = 1; } this.show(); this.optShow(); }, // the surfer: Sarah or Alex
  setLevel(i) { if (i === this.level()) return; this.slide = i > this.level() ? 1 : -1; G.real = i > 0; G.mid = i === 1; G.xp = i === 3; settings(); },
  step(k, d) {
    if (k === "go" || this.locked(k)) return; if (k === "level") this.setLevel((this.level() + d + 4) % 4); else if (k === "wind") { G.wnd = clamp(G.wnd + d * .5, -1, 1); settings(); } else if (k === "spot") { SW.spot = (SW.spot + d + SPOTS.length) % SPOTS.length; settings(); } else if (k === "gfx") setGfx(clamp(G.gfx + d, 0, 2)); else if (k === "look") look = LOOKS[this.TIMES[(this.TIMES.findIndex(q => LOOKS[q] === look) + d + 3) % 3]];
    else { const e = $({ ft: "sFt", per: "sPer", crowd: "sCr" }[k]); e.value = k === "ft" ? clamp(SW.ft + d, 1, MAXFT()) : +e.value + d; this.apply(k); } this.changed(); this.show();
  },
  where() { if (SPOTS[SW.spot].crash) return "Under 6 ft Rocks cannot be surfed, the waves only crash into the boulders"; const S = SPOTS[SW.spot], d = S.run ? 34 * D.k : (S.i ? 0 : -60) - S.lu, h = S.run ? bedAt(168 * D.k) : bedAt(d * bedN(S.x)); return "Breaks about " + Math.round(d / 5) * 5 + " m " + (S.run ? "off the rocks" : "from the beach") + " in " + h.toFixed(1) + " m of water"; },
  info() { // the text under the list: about what is selected
    const p = this.page, k = this.ROWS[this.sel], e = $("mInfo"); if (p === "level") e.textContent = $("mDesc").textContent;
    else if (p === "spot") { const q = SPOTS[SW.spot], d = document.createElement("span"); d.className = "tags"; for (const [n, v] of q.info) { const e = document.createElement("span"), b = document.createElement("b"); e.textContent = n; b.textContent = v; e.append(b); d.append(e); } const h = document.createElement("span"); h.className = "txt"; h.textContent = q.text; e.replaceChildren(h, d); }
    else if (p === "cond") e.textContent = !G.real ? "Beginners always get the same friendly sea" : SW.ft >= 20 ? "20 ft: you get the 9'0 gun" : this.where() + ". " + WINDS[Math.round(SW.wind * 2) + 2][1];
    else if (p === "set") e.textContent = k === "crowd" ? $("cDesc").textContent : k === "wind" ? WINDS[Math.round(SW.wind * 2) + 2][1] : k === "ft" && G.mid && SW.ft >= 8 ? "Bigger waves only in Advanced and Expert" : k === "ft" && !G.xp && SW.ft >= 15 ? "Bigger waves only in Expert" : k === "ft" && SW.ft >= 20 ? "20 ft: you get the 9'0 gun" : k === "look" ? "Where the sun stands" : this.where() + ". " + $("sDesc").textContent;
    else e.textContent = "";
  },
  sum: (ft, per, w, n, l) => MENU.multi || MENU.mode === "heat" ? ft + " ft · " + per + " s · " + WINDS[Math.round(w * 2) + 2][0].toLowerCase() + " · " + l : ft + " ft · " + per + " s · " + WINDS[Math.round(w * 2) + 2][0].toLowerCase() + " · " + (n ? n + (n === 1 ? " surfer" : " surfers") : "nobody") + " · " + l,
  lists: { main: "#mMain button", single: "#mOne button", multi: "#mTwo button", join: "#mJoin button", lobby: "#mLobby button", keys: "#mKeys button", level: "#mLevel .pick", spot: "#mSpot .pick", cond: "#mCond .pick", set: "#mSet [data-row]" },
  show() {
    const p = this.page, L = [...document.querySelectorAll(this.lists[p])], step = this.STEPS.indexOf(p); this.sel = clamp(this.sel, 0, Math.max(L.length - 1, 0));
    const cond = [...document.querySelectorAll("#mCond .pick")], own = cond[5]; cond.forEach((e, i) => { if (e === own) return; const q = this.PRE[i], no = G.real && this.preLocked(q); e.hidden = !G.real; e.classList.toggle("lock", no); e.setAttribute("aria-disabled", no); e.lastChild.textContent = no ? (q.ft < 6 && SW.spot === 0 ? "Too small for Rocks" : q.ft > 15 ? "Only for experts" : "From Advanced") : this.sum(q.ft, q.per, q.wind, q.n, q.look); });
    own.firstChild.textContent = G.real ? "Custom" : "Beginner sea"; own.lastChild.textContent = G.real && this.preNow() >= 0 ? "Set all parameters yourself" : this.sum(SW.ft, SW.per, SW.wind, crowdN(), look.name.toLowerCase());
    document.querySelectorAll("#mSpot .pick").forEach((e, i) => { e.classList.toggle("lock", this.spotLocked(i)); e.setAttribute("aria-label", SPOTS[i].name + (this.spotLocked(i) ? ", " + this.needT(this.NEED[i]).toLowerCase() : "")); e.setAttribute("aria-pressed", i === SW.spot); }); if (p === "spot") this.tops();
    L.forEach((e, i) => e.classList.toggle("sel", i === this.sel));
    for (const e of document.querySelectorAll("#mSet [data-row]")) { const k = e.dataset.row; e.classList.toggle("lock", this.locked(k)); e.querySelectorAll("button").forEach(q => q.disabled = this.locked(k)); e.querySelector("b").textContent = this.val(k); e.querySelector("i").style.width = this.part(k) * 100 + "%"; }
    if (step >= 0) { const m = [this.mode === "heat" ? "Heat" : "Free surf"]; if (this.multi) m.unshift("With a friend"); if (step > 0) m.push(this.val("level")); if (step > 1) m.push(SPOTS[SW.spot].name); $("mPath").textContent = m.join(" · "); $("mHead").textContent = ["Choose your level", SPOTS[SW.spot].name, "Choose the conditions", "Custom conditions"][step]; const go = step > 1; $("bGo").textContent = go ? this.multi ? "Open the room" : "Let's go!" : "Next"; if (step === 1) $("mPath").textContent = m.concat("Break " + (SW.spot + 1) + " of " + SPOTS.length).join(" · "); const no = step === 1 && this.spotLocked(SW.spot); $("bGo").disabled = no; if (no) $("bGo").textContent = this.needT(this.NEED[SW.spot]); $("bGo").classList.toggle("sel", p === "set" && this.ROWS[this.sel] === "go"); $("bOwn").hidden = p !== "cond" || G.real; this.info(); const s = p === "set" && this.ROWS[this.sel] === "go" ? $("bGo") : L[this.sel]; if (s && s.scrollIntoView) s.scrollIntoView({ block: "nearest" }); }
    document.querySelectorAll("#mWho button").forEach((e, i) => { e.setAttribute("aria-pressed", AVATARS[i] === AV); });
    const b = MYBOARDS[myBoard()], gun = myBoard() === "gun"; if (this.bk && this.bk !== b.name && Math.abs(this.slide) < .1) this.slide = 1; this.bk = b.name; $("bName").textContent = b.name; $("bDim").textContent = b.dim; $("bLev").textContent = this.val("level"); [["stT", b.turn / 1.65], ["stS", gun ? 1 : [.50, .58, .72, .84][this.level()]], ["stP", gun ? 1 : [.78, .72, .50, .42][this.level()]], ["stD", b.duck / 1.15], ["stG", b.sail / 1.7]].forEach(([i, v]) => $(i).style.width = Math.max(v, .06) * 100 + "%");
  },
  tops() { // the five best waves of this break
    const L = G.tops[SW.spot], o = $("mTop"); o.replaceChildren(...[0, 1, 2, 3, 4].map(i => { const q = L[i], e = document.createElement("li"); e.className = q ? "" : "no"; for (const [k, v] of [["n", i + 1], ["s", q ? q.s.toFixed(2) : "–"], ["c", q ? q.ft ? q.ft + " ft · " + q.per + " s" : "older wave" : ""], ["w", q && q.ft ? WINDS[clamp(Math.round(q.w * 2) + 2, 0, 4)][0] : ""]]) { const b = document.createElement("span"); b.className = k; b.textContent = v; e.append(b); } return e; })); $("mBest").classList.toggle("none", !L.length);
  },
  flip(d) { this.idle = 0; this.pick((SW.spot + d + SPOTS.length) % SPOTS.length); const h = $("mid"); h.classList.remove("fl", "fr"); void h.offsetWidth; h.classList.add(d > 0 ? "fr" : "fl"); }, // one break per screen
  // ---- input. Returns true when the key was used here
  nav(c) {
    this.idle = 0; if (this.optOn) return this.optNav(c); if (this.kiosk) { this.open("main"); return; } const p = this.page, d = c === "up" || c === "left" ? -1 : 1;
    if (c === "ok") { if (this.FLAT.includes(p)) document.querySelectorAll(this.lists[p])[this.sel].click(); else if (p === "keys") this.open("main"); else this.next(); return; }
    if (c === "back") { this.back1(); return; }
    if (p === "set") { if (c === "left" || c === "right") this.step(this.ROWS[this.sel], d); else { const n = this.ROWS.length; do this.sel = (this.sel + n + d) % n; while (this.locked(this.ROWS[this.sel])); this.show(); } return; }
    if (this.FLAT.includes(p)) { if (c === "up" || c === "down") { const n = document.querySelectorAll(this.lists[p]).length; this.sel = (this.sel + n + d) % n; this.show(); } return; }
    if (p === "cond" && c === "right") { this.open("set"); return; } if (p === "cond" && c === "left") return; if (p === "level") { if (c === "left" || c === "right") this.who(AVATARS.indexOf(AV) + d); else this.pick((this.sel + 4 + d) % 4); }
    else if (p === "spot") { if (c === "left" || c === "right") this.flip(d); }
    else if (p === "cond" && G.real) { let i = this.sel; do i = (i + 6 + d) % 6; while (i < 5 && this.preLocked(this.PRE[i])); this.pick(i); }
  },
  pick(i) { // select in a list: the sea and the board change at once
    const p = this.page; if (p === "cond" && i < 5 && this.preLocked(this.PRE[i])) { $("mInfo").textContent = this.PRE[i].name + ": " + this.PRE[i].ft + " ft is too big for " + this.val("level"); return false; }
    this.sel = i; if (p === "level") { this.setLevel(i); this.changed(); } else if (p === "spot") { SW.spot = i; settings(); this.changed(); } else if (p === "cond" && i < 5) this.usePre(i); this.show(); return true;
  },
  next() { const p = this.page; if (p === "level") this.open("spot"); else if (p === "spot") { if (!this.spotLocked(SW.spot)) this.open("cond"); } else if (p === "cond" && this.sel === 5 && G.real) this.open("set"); else this.go(); },
  FLAT: ["main", "single", "multi", "join", "lobby"], // pages that are only a list of buttons
  /* Surf now: no questions. 6 ft, light offshore, Advanced, any break at any time of the day, already sitting in the line-up. The own settings come back with the menu (MP.leave) */
  now() { const L = SPOTS.map((s, i) => i).filter(i => i !== this.last), i = this.last = L[Math.floor(Math.random() * L.length)], l = Math.floor(Math.random() * 3); MP.leave(); this.multi = false; this.mode = "free"; MP.keep = MP.settings(); MP.use({ lv: 2, ft: 6, per: 12, wind: -.5, spot: i, look: l }); this.on = 0; UI.start("free"); toLineup(); UI.say(SPOTS[i].name, "6 ft · light offshore · " + this.TIMES[l]); },
  back1() { const i = this.STEPS.indexOf(this.page), p = this.page; if (p === "lobby" || p === "join") { MP.leave(); this.open("multi"); } else if (i === 0) this.open(this.multi ? "multi" : "single"); else if (i > 0) this.open(this.STEPS[i - 1]); else if (this.page !== "main") this.open("main"); },
  // ---- settings, top right: music, sound, graphics. In the game too, then it pauses
  optOn: false, optSel: 0, OPTS: ["who", "music", "sound", "gfx", "feel"], CTLS: ["Dial, with the wave", "Arrows", "Dial, fixed"],
  optOpen(on) { if (on === this.optOn) return; if (on) { this.optRun = isPlay() && !G.paused; if (this.optRun) UI.pause(true); } else if (this.optRun) UI.pause(false); this.optOn = on; this.optSel = 0; document.body.parentNode.classList.toggle("opts", on); this.optShow(); },
  optVal: k => k === "who" ? AV.name : k === "feel" ? BF.real() ? "Realistic" : "Direct" : k === "ctl" ? MENU.CTLS[CTL] : k === "voc" ? (HT.on ? PA.mute : HUSH) ? "Off" : "On" : k === "music" ? MU.on ? "On" : "Off" : k === "sound" ? soundOn ? "On" : "Off" : GFX[G.gfx], optPart: k => k === "who" ? (AVATARS.indexOf(AV) + 1) / AVATARS.length : k === "feel" ? BF.real() ? 1 : .5 : k === "ctl" ? (CTL + 1) / 3 : k === "voc" ? (HT.on ? PA.mute : HUSH) ? 0 : 1 : k === "music" ? MU.on : k === "sound" ? soundOn ? 1 : 0 : (G.gfx + 1) / 3,
  ctl(n) { CTL = n; try { localStorage.setItem("surfgame.ctl", n); } catch (e) { } UI.controls(); },
  optStep(k, d) { if (k === "who") this.who(AVATARS.indexOf(AV) + d); else if (k === "feel") BF.set(!BF.real()); else if (k === "ctl") this.ctl((CTL + d + 3) % 3); else if (k === "voc") UI.voices(); else if (k === "music") musicSet(MU.on ? 0 : 1); else if (k === "sound") UI.sound(); else setGfx(clamp(G.gfx + d, 0, 2)); this.optShow(); },
  optSet(k, v) { if (k === "who") { const n = clamp(Math.floor(v * AVATARS.length), 0, AVATARS.length - 1); if (AVATARS[n] !== AV) this.who(n); } else if (k === "feel") { if (v > .5 !== BF.real()) BF.set(v > .5); } else if (k === "ctl") { const n = clamp(Math.floor(v * 3), 0, 2); if (n !== CTL) this.ctl(n); } else if (k === "voc") { if (v > .5 === (HT.on ? PA.mute : HUSH)) UI.voices(); } else if (k === "music") { if ((v > .5 ? 1 : 0) !== MU.on) musicSet(v > .5 ? 1 : 0); } else if (k === "sound") { if (v > .5 !== soundOn) UI.sound(); } else { const n = clamp(Math.floor(v * 3), 0, 2); if (n !== G.gfx) setGfx(n); } this.optShow(); },
  optShow() { document.querySelectorAll("#opts [data-row]").forEach((e, i) => { const k = e.dataset.row; e.classList.toggle("sel", i === this.optSel); e.querySelector("b").textContent = this.optVal(k); e.querySelector("i").style.width = this.optPart(k) * 100 + "%"; }); const vl = document.querySelector("#opts [data-row=voc] span"); if (vl) vl.textContent = HT.on ? "Announcer" : "Voices"; const row = document.querySelector("#opts [data-row=feel]"); if (row) row.classList.toggle("lock", !BF.can());
    $("oInfo").textContent = { who: AV.name + ", " + AV.h.toFixed(2) + " m", music: "In the menu only", sound: "Waves, voices and birds, and the music too", gfx: ["Fewer pixels and drops, for slow devices", "Sharp picture, a few stones under water", "Everything: rocks, sea grass and fish under water"][G.gfx], voc: HT.on ? "The announcer on the beach" : "What the other surfers say",
      feel: !BF.can() ? "Realistic can be switched on in Advanced and Expert" : BF.real() ? avText("The rail has to bite first: she compresses and leans in, then the board turns, and the longer you hold the faster") : "The board turns as soon as you steer",
      ctl: ["Point where you want to go, as you see it. On the wave the small arrow on the dial is always along the wave", "Like the keys on a computer: left and right turn, up is speed, down slows. SPRINT and SNAP are buttons", "On the wave left and right are along it, up is up the face, down is to the beach, wherever the camera is"][CTL] }[this.OPTS[this.optSel]] || ""; },
  optNav(c) { if (c === "back" || c === "ok") this.optOpen(false); else if (c === "up" || c === "down") { this.optSel = (this.optSel + (c === "up" ? this.OPTS.length - 1 : 1)) % this.OPTS.length; this.optShow(); } else this.optStep(this.OPTS[this.optSel], c === "left" ? -1 : 1); },
  key(e) {
    if (e.target && e.target.classList && e.target.classList.contains("inp")) { if (e.key === "Enter") { if (e.target.id === "jCode") this.knock(); else e.target.blur(); } else if (e.key === "Escape") e.target.blur(); return true; } // typing a name or a code
    if (!G.title && !this.optOn || UI.studyOpen()) return false; const k = e.key.toLowerCase(), c = { arrowup: "up", w: "up", arrowdown: "down", s: "down", arrowleft: "left", a: "left", arrowright: "right", d: "right", escape: "back", backspace: "back", enter: "ok", " ": "ok" }[k]; if (["shift", "control", "alt", "meta"].includes(k)) return true;
    if (this.kiosk && !this.optOn) { e.preventDefault(); this.nav("ok"); return true; } if (!c) return this.optOn && k !== "m" && k !== "n"; if (e.repeat && (c === "ok" || c === "back")) return true; e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); this.nav(c); return true;
  },
  pad(x, y, ok, back) { const c = ok ? "ok" : back ? "back" : y < -.5 ? "up" : y > .5 ? "down" : x < -.5 ? "left" : x > .5 ? "right" : ""; const t = performance.now(); if (c && (c !== this.pc || t > this.pt && c !== "ok" && c !== "back")) { this.pt = t + (c === this.pc ? 130 : 380); this.pc = c; this.nav(c); } else if (!c) this.pc = ""; },
  init() {
    this.OPTS = TOUCH ? ["who", "ctl", "feel", "music", "sound", "gfx", "voc"] : ["who", "feel", "music", "sound", "gfx"];
    addEventListener("pointermove", () => { if (!this.kiosk) this.idle = 0; }); addEventListener("pointerdown", () => { if (!this.kiosk) this.idle = 0; }, true); $("kio").onclick = () => { audioInit(); this.nav("ok"); };
    $("bHeat").onclick = () => this.open("level", "heat"); $("bFree").onclick = () => this.open("level", "free"); $("bKeys").onclick = () => TUT.start(); $("bNow").onclick = () => this.now(); $("bOne").onclick = () => this.open("single"); $("bTwo").onclick = () => this.open("multi");
    $("tFree").onclick = () => { this.saveName(); this.multi = true; this.open("level", "free"); }; $("tHeat").onclick = () => { this.saveName(); this.multi = true; this.open("level", "heat"); }; $("tJoin").onclick = () => { this.saveName(); MP.at = ""; this.open("join"); if (!TOUCH) $("jCode").focus(); };
    $("jGo").onclick = () => this.knock(); $("jCode").oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5); }; $("mName").onchange = () => this.saveName(); $("lInv").onclick = $("pInv").onclick = e => this.invite(e.currentTarget); $("lGo").onclick = () => MP.begin(); for (const i of ["oBack", "tBack", "jBack", "lBack"]) $(i).onclick = () => this.back1(); $("kBack").onclick = $("sBack").onclick = () => this.back1(); $("bGo").onclick = () => { if (this.page === "cond") this.go(); else this.next(); }; $("bOwn").onclick = () => this.open("set");
    /* the lists: first click selects, a click on the selected one goes on */
    const mk = (box, L) => { for (const [i, [a, b]] of L.entries()) { const e = document.createElement("button"), x = document.createElement("b"), y = document.createElement("span"); e.className = "pick"; x.textContent = a; y.textContent = b; e.append(x, y); e.addEventListener("click", v => { v.currentTarget.blur(); this.idle = 0; if (this.sel === i) this.next(); else if (this.pick(i) && this.page === "cond" && i === 5) this.open("set"); }); $(box).append(e); } };
    for (const [i, a] of AVATARS.entries()) { const b = document.createElement("button"); b.innerHTML = `<b>${a.name}</b> <span>${a.h.toFixed(2)} m</span>`; b.onclick = () => { this.idle = 0; this.who(i); b.blur(); }; $("mWho").append(b); } mk("mLevel", [["Beginner", "8'0 softboard · Shorebreak, 2 ft, with a coach"], ["Intermediate", "7'6 funboard · The Reef, The Point, up to 8 ft"], ["Advanced", "5'8 hybrid · also The Wedge, up to 15 ft"], ["Expert", "5'8 shortboard · all breaks, up to 20 ft, no help"]]); mk("mSpot", SPOTS.map(s => ["", ""])); document.querySelectorAll("#mSpot .pick").forEach((e, i) => e.addEventListener("click", v => { v.stopImmediatePropagation(); v.currentTarget.blur(); if (i !== SW.spot) this.flip(i - SW.spot); }, true));
    for (const [id, d] of [["sL", -1], ["sR", 1]]) $(id).onclick = e => { e.currentTarget.blur(); this.flip(d); };
    { let x0 = null, y0 = 0; const T = $("title"); T.addEventListener("pointerdown", e => { x0 = this.page === "spot" ? e.clientX : null; y0 = e.clientY; }); addEventListener("pointerup", e => { if (x0 === null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (this.page === "spot" && G.menu && Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(dy)) this.flip(dx < 0 ? 1 : -1); }); addEventListener("pointercancel", () => { x0 = null; }); } /* swipe */ mk("mCond", [...this.PRE.map(p => [p.name, ""]), ["Custom", ""]]);
    $("oX").onclick = () => this.optOpen(false); $("pOpt").onclick = () => this.optOpen(true); $("opts").addEventListener("pointerdown", e => { if (e.target === $("opts")) this.optOpen(false); });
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
  // ---- showroom: the board turns, she stands next to it and moves a little to the music
  draw() {
    const r = $("show").getBoundingClientRect(); if (r.width < 40 || r.height < 60 || !$("show").offsetParent) return; const k = RW / innerWidth, S = V.norm([-.45, .62, .70]), vp = VP, eye = cam.eye, un = cam.under, b = MYBOARDS[myBoard()], asp = r.width / r.height;
    const h = 2.62 + .34 * ss(2.35, 2.75, b.len), d = Math.max(h / 2, 1.06 / asp) / Math.tan(.19), E = [0, 1.45, d], L = M4.look(E, [0, 1.13 + .17 * ss(2.35, 2.75, b.len), 0], 0); VP = M4.mul(M4.persp(.38, asp, .5, 60), L.m); cam.eye = E; cam.under = false; gl.viewport(Math.round(r.left * k), Math.round(RH - r.bottom * k), Math.round(r.width * k), Math.round(r.height * k)); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(pObj); common(pObj); gl.uniform3fv(pObj.u("uSun"), S); gl.uniform3fv(pObj.u("uSunC"), [1.55, 1.42, 1.22]); gl.uniform1f(pObj.u("uSee"), 0);
    const sl = this.slide, a = this.spin * .75 + sl * 3.2, bx = .42 + sl * .9, s = Math.sin(a), c = Math.cos(a), o = -b.tail + .015 /* both stand on the same floor */, m = clamp(1 - Math.abs(sl) * 1.1, .02, 1);
    drawObj(b.mesh, b.mesh.n, M4.basis([-c * m, 0, s * m], [s * m, 0, c * m], [0, m, 0], [bx, o * m, 0]), 0, 1);
    /* She listens to the menu music (120 bpm). On every beat a small nod and a tap of the front foot; over two beats the hips go from side to side, the shoulders a little against them, and the loose arms follow late. All of it only a few centimetres */
    const p = (() => { const t = this.spin, B = menuBeat(), A = B.a, n = A * Math.pow(.5 + .5 * Math.cos(B.p * 6.2832), 1.6) * lerp(B.k, B.k1, ss(.4, .6, B.p)), tap = A * ss(.25, .62, B.p) * (1 - ss(.80, .99, B.p)), sw = q => A * Math.sin((B.b - q) * Math.PI), h = sw(0), l = sw(.32), l2 = sw(.55), br = .010 * Math.sin(t * 1.7), y = br - .004 * n;
    return Object.assign(poseWalk(0, 0), { pel: [.012 + .017 * h, .932 - .004 * n, 0], hipAx: V.norm([1, -.045 - .05 * h, .05 * h]), che: [.006 + .003 * h, 1.402 + y, .015 + .003 * n], shAx: V.norm([1, .02 + .035 * h, -.10 - .045 * l]), sp: [-.006 * h, 0, .008],
      head: [.012 - .006 * h, 1.60 + y - .008 * n, .052 + .013 * n], look: V.norm([.50 + .32 * Math.sin(t * .37) + .03 * h, -.01 + .07 * Math.sin(t * .53) - .15 * n, 1]),
      haL: [.262 + .012 * l, .872 + y + .014 * Math.abs(l), .115 + .042 * l], elL: [.22, 0, -1], haR: [-.250 + .012 * l, .848 + y + .012 * Math.abs(l), .065 - .036 * l], elR: [-.25, 0, -1],
      back: [[[1, .1, .30 + .10 * l2], [-.04, .02, .16 + .10 * l2]], [[-1, .1, .34 - .10 * l2], [.05, .02, .13 - .10 * l2]]], // back of the hand, and how much the hand bends at the wrist: it trails behind the arm
      ftL: [.15, .02, .06], ftR: [-.11, .02, -.02], knL: [.10 + .05 * h, 0, 1], knR: [-.08 + .05 * h, 0, 1], toL: V.norm([.45, .30 * tap, 1]), toR: V.norm([-.25, 0, 1]) }); })();
    drawSurfer(M4.basis(V.norm([1, 0, -.28]), [0, 1, 0], V.norm([.28, 0, 1]), [-.50, 0, .05]), p, 1); VP = vp; cam.eye = eye; cam.under = un; gl.viewport(0, 0, RW, RH);
  }
};
