"use strict";
/* menu.js - arcade start: the bay seen from the cliff, main menu, then step by step: break (with a surf guide), conditions (ready-made, random or your own), board (in the showroom), and the kiosk mode. At the first start it asks once for name, surfer and Arcade or Simulation (setup) (the game plays itself when nobody touches anything).
   G.menu = the cliff scene is running, G.title = no game is running (menu or kiosk). */
const BIG = { easy: 6, mid: 8, real: 14, expert: 19, gun: 99 }; // up to this height a board still makes sense
const WAIKI = { name: "Waikiki White", ww: 1, lv: [1, 0, 0, 0], haz: ["Hold on to your board near others", "Fall flat, the water is shallow"], info: [["Break", "White water"], ["Goes", "Straight"], ["Take-off", "None, the foam pushes you"], ["Then", "Slow and even"], ["Ride", "Short"]], text: "The inside of the Shorebreak on a small day. The waves have broken further out, and soft white water rolls to the beach. Lie down, let it push you, then stand up. Everybody starts here" };
const MENU = {
  /* the places to choose from: Waikiki White first, then the breaks */
  PL: 7, plAt: () => G.ww ? 0 : SW.spot + 1, plc: (i = MENU.plAt()) => i ? SPOTS[i - 1] : WAIKI,
  toPl(i) { G.ww = i ? 0 : 1; SW.spot = i ? i - 1 : 2; if (G.ww) { if (!this.bd0) { this.bd0 = G.bd; G.bd = "easy"; } } else if (this.bd0) { if (G.bd === "easy") G.bd = this.bd0; this.bd0 = null; } },
  page: "main", mode: "free", sel: 0, idle: 0, wait: 25, spin: 0, slide: 1, kiosk: false, dirty: 0,
  STEPS: ["spot", "cond", "board"], // the pages before a session, in this order. set = the sliders behind "Customize", it belongs to cond
  ROWS: ["ft", "per", "wind", "crowd", "look", "go"], BOARDS: ["easy", "mid", "real", "expert", "gun"], LV: ["Beginner", "Intermediate", "Advanced", "Expert"], TIMES: ["morning", "midday", "sunset"],
  multi: false, // setting up a session with a friend, see multi.js
  locked(k) { return k === "crowd" && (this.multi || this.mode === "heat"); },
  level: () => !G.real ? 0 : G.xp ? 3 : G.mid ? 1 : 2,
  /* ready-made conditions: height in ft, period in s, wind -1 strong offshore .. 1 strong onshore, surfers, light */
  PRE: [
    { name: "Good day", ft: 6, per: 12, wind: -.5, n: 4, look: "morning", text: "Clean lines and a light wind from the land. What everybody hopes for" },
    { name: "Random", rnd: 1, text: "Whatever the ocean sends. Mostly a fair day, sometimes a great one, rarely huge" },
    { name: "North Sea", ft: 3, per: 7, wind: 1, n: 14, look: "morning", text: "Short bumpy wind swell, white caps and a full line-up" },
    { name: "Weekday", ft: 3, per: 9, wind: 0, n: 6, look: "sunset", text: "Small and glassy after work" },
    { name: "Expert paradise", ft: 12, per: 14, wind: -1, n: 4, look: "midday", text: "Big, clean and hollow" },
    { name: "Nazaré", ft: 20, per: 15, wind: .5, n: 3, look: "morning", text: "As big as it gets. The gun is on the rack" }],
  cs: 0, small: i => SW.spot === 0 && MENU.PRE[i].ft < 6 || !!G.ww && MENU.PRE[i].ft > 6, // Rocks needs 6 ft
  usePre(i) { // random: bell curves around a good day
    const q = this.PRE[i], bell = (m, s, a, b) => clamp(m + s * (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.73, a, b), p = G.ww && !q.rnd ? Object.assign({}, q, { ft: 3, wind: Math.min(q.wind, .5) }) : q.rnd ? { ft: G.ww ? Math.round(bell(3, .7, 2, 4)) : Math.round(bell(SW.spot === 0 ? 8 : 6, 2.4, SW.spot === 0 ? 6 : 2, 16)), per: Math.round(bell(11.5, 2, 7, 17)), wind: Math.round(bell(-.3, .5, -1, 1) * 2) / 2, n: Math.round(bell(6, 4, 0, 20)), look: this.TIMES[Math.floor(Math.random() * 3)] } : q;
    this.cs = i; $("sFt").value = p.ft; $("sPer").value = p.per; G.wnd = p.wind; if (!this.multi) G.cnR = p.n; look = LOOKS[p.look]; settings(); this.changed();
  },
  own() { this.cs = -1; }, // changed by hand
  condName() { return this.cs < 0 ? "Custom" : this.PRE[this.cs].name; },
  // ---- pages
  open(page, mode) {
    if (mode) this.mode = mode; if (page === "main" || page === "single" || page === "keys") this.multi = false; if (page === "multi" || page === "join") this.multi = true; $("mName").value = $("mName").value || MP.name; const fresh = !G.menu; this.page = page;
    if (page === "cond" && !this.chosen) { this.chosen = 1; if (!/[?&](ft|per|wind|crowd)=/.test(location.search)) this.usePre(0); else this.own(); } if ((page === "cond" || page === "board") && SW.spot === 0 && SW.ft < 6) this.usePre(0); // Rocks: too small
    if (page === "board" && SW.ft >= 20 && G.bd !== "gun" && !this.gunT) { this.gunT = 1; this.setBoard("gun"); } if (page === "board" && G.bd === "gun" && SW.ft < GUN_FT) this.setBoard("expert");
    if (page === "spot" && this.mode === "heat" && G.ww) { this.toPl(3); settings(); } if (page === "cond" && G.ww && (this.cs < 0 ? false : this.small(this.cs) || SW.ft > 3)) this.usePre(0); if (this.wasK) { this.wasK = 0; settings(); } this.sel = page === "spot" ? this.plAt() : page === "cond" ? Math.max(0, this.cs) : page === "board" ? this.BOARDS.indexOf(myBoard()) : page === "setup" ? G.xp ? 1 : 0 : 0; this.idle = 0; this.kiosk = false; endTalks(); Object.assign(G, { title: true, menu: true, auto: false, paused: false, slow: 1, state: "TITLE", camMode: 0 }); UI.card(null); if (page !== "keys") this.back = page;
    document.body.className = "title " + page + (page === "spot" || page === "cond" ? " guide" : "") + (page === "board" || page === "setup" ? " room" : ""); this.lobby(); if (fresh) this.scene(true); this.show();
  },
  /* the first time: name, surfer, Arcade or Simulation. Later all of it is in the settings */
  ready() { try { return localStorage.getItem("surfgame.setup") === "1"; } catch (e) { return !!this.rdy; } },
  first(fn) { if (this.ready()) { fn(); return; } this.then = fn; this.open("setup"); $("sName").value = MP.name; },
  setupDone() { audioInit(); this.saveName($("sName").value); this.rdy = 1; try { localStorage.setItem("surfgame.setup", "1"); } catch (e) { } const f = this.then; this.then = null; f ? f() : this.open("main"); },
  setMode(x) { if (x !== G.xp) { G.xp = x; settings(); if (isPlay()) document.body.classList.toggle("xp", x); } this.show(); this.optShow(); },
  setBoard(k) { if (k === G.bd) return; this.slide = this.BOARDS.indexOf(k) > this.BOARDS.indexOf(G.bd) ? 1 : -1; G.bd = k; settings(); MP.ev({ k: "bd", b: myBoard() }); },
  /* waves, birds and surfers for the view from the cliff */
  scene(sea) {
    R = W = K = B = null; trail = []; parts.length = 0; P.wm = P.under = P.swim = P.tr = P.pv = P.foam = P.next = null; enter(SW.spot, SPOTS[SW.spot].dirs[0]); P.x = SPOTS[D.si].x; P.z = 40; actor.board = actor.pose = actor.leash = null; actor.shA = 0; actor.pos = [P.x, 0, -30];
    if (sea) seedSea(9); seedCrowd(); talkT = 1e9; for (const n of crowd) if (n.st === "OUT" && !n.stu) n.z = n.home.z; this.key0 = this.keyNow(); this.cr0 = this.crNow();
  },
  keyNow: () => [SW.ft, SW.per, SW.wind, G.ww ? 1 : 0].join(), crNow() { return [crowdN(), SW.spot].join(); }, changed() { this.dirty = .45; },
  RATE: .36, // the sea in the menu: from up on the cliff real speed looks much too fast
  view(dt) { dt /= this.RATE; // standing on the headland at the end of the bay
    const S = SPOTS[SW.spot], s0 = S.dirs.length > 1 ? S.x > 0 ? -1 : 1 : S.dirs[0], s = (S.x - s0 * 172 > 500 || S.x - s0 * 172 < -620) ? -s0 : s0, t = G.t, a = Math.min(RW / RH, 1.9), n = ss(1.5, .7, a), first = !this.on; this.on = 1; if (first) { this.vx = S.x; this.vs = s; } this.vx = damp(this.vx, S.x, 1.6, dt); this.vs = damp(this.vs, s, 1.6, dt); // glides along the beach to the chosen break
    /* above the beach, looking along it and turned a little out to sea */
    const q = Math.abs(this.vs), ex = this.vx - this.vs * lerp(138 + 3 * Math.sin(t * .07), 158, n); cam.eye = [ex, lerp(27, 36, n) + .4 * Math.sin(t * .11) + 14 * (1 - q), lerp(-16, -6, n) + 30 * (1 - q)]; cam.at = [this.vx + this.vs * (22 + 4 * Math.sin(t * .05)), lerp(1, -36, n) - 14 * (1 - q), lerp(-86, -118, n) - 40 * (1 - q)]; cam.fov = lerp(.74, .72, n);
    this.vw = first ? S.run ? 1 : 0 : damp(this.vw || 0, S.run ? 1 : 0, 1.6, dt); if (this.vw > .001) { const w = this.vw, m = Math.sin(t * .06); cam.eye = V.lerp(cam.eye, [lerp(520, 535, n) + 4 * m, lerp(33, 44, n), lerp(26, 44, n)], w); cam.at = V.lerp(cam.at, [lerp(618, 660, n) + 5 * m, lerp(-2, -12, n), -205], w); cam.fov = lerp(cam.fov, lerp(.68, .76, n), w); } /* The Point: from the hill, so that you see the whole set peel down the headland */
    /* choosing the break: close to it, from the beach side, so that one sees the wave itself */
    const near = ["spot", "cond", "set"].includes(this.page) ? 1 : 0; this.zm = first ? near : damp(this.zm || 0, near, 1.8, dt); if (this.zm > .001) {
      const T = G.ww ? 17 : S.v > 2 || S.i === 2 && !SOFT() ? 26 : 34, tx = S.run ? S.x - 62 : S.x + s * 6, tz = (S.run ? coast(S.x - 62) - 62 : G.ww ? LINEUP_Z * .55 : breakZ(1, S)) + 6; this.zx = first || this.zx === undefined ? tx : damp(this.zx, tx, 1.8, dt); this.zz = first || this.zz === undefined ? tz : damp(this.zz, tz, 1.8, dt); const far = Math.min(1, Math.abs(this.zx - tx) / 160), side = S.run ? 1 : this.vs, H = 1 + ss(6, 18, D.ft || SW.ft) * .5;
      const e = [this.zx - side * lerp(46, 40, n) * H, lerp(11, 17, n) * H + 34 * far + .3 * Math.sin(t * .11), this.zz + T * H + 20 * far + (1 - Math.abs(this.vs)) * 14]; e[1] = Math.max(e[1], landH(e[0], e[2]) + 5); const a = [this.zx + side * 7 + 1.2 * Math.sin(t * .05), lerp(-2.5, -9, n), this.zz - 4];
      cam.eye = V.lerp(cam.eye, e, this.zm); cam.at = V.lerp(cam.at, a, this.zm); cam.fov = lerp(cam.fov, lerp(.74, .86, n), this.zm); } else this.zx = undefined;
    if ((this.page === "spot" || this.page === "cond") && n >= .5) cam.at = [cam.at[0], cam.at[1] - 12, cam.at[2]]; if (["spot", "cond", "set"].includes(this.page) && n < .5) { const e = cam.eye, a = cam.at, dx = a[0] - e[0], dz = a[2] - e[2], k = -.16 * cam.fov / .74; cam.at = [e[0] + dx - dz * k, a[1], e[2] + dz + dx * k]; } // the text is on the left: the wave to the right of it
    cam.roll = 0; cam.shake = 0; cam.last = null;
    this.spin += dt; this.slide = damp(this.slide, 0, 7, dt); if (this.dirty > 0 && (this.dirty -= dt) <= 0) { if (this.keyNow() !== this.key0) this.scene(true); else if (this.crNow() !== this.cr0) this.scene(false); }
  },
  tick() { const t = performance.now() / 1000, d = Math.min(t - (this.lt || t), 2); this.lt = t; if (!G.title) return; if (!this.kiosk && !this.multi && (this.idle += d) > this.wait) this.attract(); },
  attract() { this.kiosk = true; G.menu = false; this.on = 0; document.body.className = "title kiosk"; this.wasK = 1; SHOW.i = -1; showNext(); },
  go() { if (this.multi) { this.open("lobby"); MP.create(this.mode); return; } this.on = 0; UI.start(this.mode); if (G.ww) toLineup(); },
  /* the pages of a session with a friend and the line in the pause menu */
  lobby() {
    $("lCode").textContent = MP.on && MP.host && MP.code ? MP.code : "· · · · ·"; $("lSay").textContent = $("jSay").textContent = MP.at; const no = !(MP.on && MP.host && MP.code); $("lInv").disabled = $("lGo").disabled = no; $("lInv").textContent = navigator.share && TOUCH ? "Send the link" : "Copy the link"; $("jGo").textContent = MP.on && !MP.host ? "Cancel" : "Join";
    $("pRoom").hidden = $("pInv").hidden = !MP.on; $("pInv").hidden = !MP.on || !MP.host || MP.up; $("pRoom").textContent = !MP.on ? "" : MP.up ? "Surfing with " + FR.name + ". The sea does not stop" : MP.host ? "Your friend can come in with the code " + MP.code : MP.at;
  },
  async invite(b) { const u = MP.link(), t = b.textContent; try { if (navigator.share && TOUCH) { await navigator.share({ title: "Sorry I came 2 surf!", text: "Come surfing with me. Code " + MP.code, url: u }); return; } await navigator.clipboard.writeText(u); b.textContent = "Copied"; } catch (e) { if (e.name === "AbortError") return; b.textContent = u; } setTimeout(() => { b.textContent = t; }, 2500); },
  knock() { if (MP.on && !MP.host) { MP.leave(); this.lobby(); return; } audioInit(); this.saveName(); $("jCode").blur(); MP.join($("jCode").value); this.lobby(); },
  saveName(v) { MP.name = MP.clean(v === undefined ? $("mName").value : v); $("mName").value = $("sName").value = $("oName").value = MP.name; try { localStorage.setItem("surfgame.name", MP.name); } catch (e) { } },
  // ---- setup rows
  val(k) { return k === "crowd" ? this.mode === "heat" && !this.multi ? "1 opponent" : this.multi ? "You two" : String(crowdN() || "Nobody") : k === "look" ? look.name : k === "ft" ? $("vFt").textContent : k === "wind" ? $("vWi").textContent : $("vPer").textContent; },
  part(k) { return k === "ft" ? (SW.ft - 1) / 19 : k === "per" ? (SW.per - 6) / 12 : k === "wind" ? (SW.wind * 2 + 3) / 5 : k === "crowd" ? crowdN() / 24 : (this.TIMES.findIndex(q => LOOKS[q] === look) + 1) / 3; },
  set(k, v) { if (this.locked(k)) return; // v = position 0..1 on the bar
    this.own(); if (k === "wind") { G.wnd = clamp(Math.floor(v * 5), 0, 4) / 2 - 1; settings(); } else if (k === "look") look = LOOKS[this.TIMES[clamp(Math.floor(v * 3), 0, 2)]]; else { const [id, a, b] = { ft: ["sFt", 1, 20], per: ["sPer", 6, 18], crowd: ["sCr", 0, 24] }[k]; let q = Math.round(lerp(a, b, clamp(v, 0, 1))); $(id).value = k === "ft" ? Math.min(q, MAXFT()) : q; this.apply(k); } this.changed(); this.show();
  },
  apply(k) { if (k === "crowd") G.cnR = +$("sCr").value; settings(); },
  who(i) { i = (i + AVATARS.length) % AVATARS.length; if (AVATARS[i] !== AV) { setAvatar(i); this.tw = 1; this.hop = this.spin; } this.show(); this.optShow(); }, // the surfer: Sarah or Alex
  step(k, d) {
    if (k === "go" || this.locked(k)) return; this.own(); if (k === "wind") { G.wnd = clamp(G.wnd + d * .5, -1, 1); settings(); } else if (k === "look") look = LOOKS[this.TIMES[(this.TIMES.findIndex(q => LOOKS[q] === look) + d + 3) % 3]];
    else { const e = $({ ft: "sFt", per: "sPer", crowd: "sCr" }[k]); e.value = k === "ft" ? clamp(SW.ft + d, 1, MAXFT()) : +e.value + d; this.apply(k); } this.changed(); this.show();
  },
  where() { if (G.ww) return "White water from " + Math.round(-LINEUP_Z / 5) * 5 + " m out all the way to the beach"; if (SPOTS[SW.spot].crash) return "Under 6 ft Rocks cannot be surfed, the waves only crash into the boulders"; const S = SPOTS[SW.spot], d = S.run ? 34 * D.k : (S.i ? 0 : -60) - S.lu, h = S.run ? bedAt(168 * D.k) : bedAt(d * bedN(S.x)); return "Breaks about " + Math.round(d / 5) * 5 + " m " + (S.run ? "off the rocks" : "from the beach") + " in " + h.toFixed(1) + " m of water"; },
  WHAT: { easy: "Catches everything early and is steady, but turns slowly. White water drags it along like a sail. Turtle roll instead of duck dive", mid: "Catches waves early and glides, long smooth turns. Turtle roll instead of duck dive", real: "Turns well, still has volume to paddle. Duck dives", expert: "Narrow with lots of rocker: the fastest turns, dives easily, but hard work to paddle", gun: "Long and narrow with a pin tail. Paddles into the biggest waves and holds the line at full speed. No duck dive" },
  fits(k) { const S = this.plc(), ft = SW.ft; return k === "gun" ? ft >= 18 ? "Made for today" : "A lot of board for " + ft + " ft" : BIG[k] < ft ? "Too much wave for this board today" : (k === "easy" || k === "mid") && !S.lv[k === "easy" ? 0 : 1] ? "Hard to handle at " + S.name : k === "expert" && ft < 4 ? "Little push for this board today" : "Good for today"; },
  guide(lv, text, info, haz) { // levels, facts, hazards
    const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, out = []; if (lv) { const d = mk("span", "lv"), n = lv.reduce((a, b) => a + b, 0); d.setAttribute("aria-label", "Level: " + this.LV.filter((q, i) => lv[i]).join(", ")); if (n === 1 && lv[0]) d.append(mk("i", "on easy", "For beginners")); else if (n === 1) d.append(mk("i", "on only", this.LV[lv.indexOf(1)] + " only")); else if (n === 4) d.append(mk("i", "on all", "All levels")); else this.LV.forEach((q, i) => d.append(mk("i", lv[i] ? "on" : "", q))); out.push(d); }
    const d = mk("span", "tags"); for (const [n, v] of info) { const e = mk("span", "", n); e.append(mk("b", "", v)); d.append(e); } out.push(mk("span", "txt", text), d); if (haz) { const h = mk("span", "haz"), u = mk("span", "hl"); u.append(...haz.map(q => mk("i", "", q))); h.append(mk("b", "", "Hazards"), u); out.push(h); } $("mInfo").replaceChildren(...out);
  },
  info() { // the text under the list: about what is selected
    const p = this.page, k = this.ROWS[this.sel], e = $("mInfo"); if (p === "spot") { const q = this.plc(); this.guide(q.lv, q.text, q.info, q.haz); }
    else if (p === "cond") this.guide(null, this.cs < 0 ? "Your own mix" : this.PRE[this.cs].text, [["Waves", this.val("ft")], ["Period", this.val("per")], ["Wind", this.val("wind")], ["Surfers", this.val("crowd")], ["Light", this.val("look")]]);
    else if (p === "board") { e.textContent = this.WHAT[myBoard()] + ". "; const b = document.createElement("b"); b.textContent = this.fits(myBoard()); e.append(b); }
    else if (p === "set") e.textContent = k === "crowd" ? $("cDesc").textContent : k === "wind" ? WINDS[Math.round(SW.wind * 2) + 2][1] : k === "look" ? "Where the sun stands" : SW.ft >= GUN_FT && k === "ft" ? "The big wave gun is on the rack" : this.where() + ". " + $("sDesc").textContent;
    else e.textContent = "";
  },
  lists: { main: "#mMain button", single: "#mOne button", multi: "#mTwo button", join: "#mJoin button", lobby: "#mLobby button", keys: "#mKeys button", setup: "#mMode .pick", board: "#mBoard .pick", spot: "#mSpot .pick", cond: "#mCond .pick", set: "#mSet [data-row]" },
  show() {
    const p = this.page, L = [...document.querySelectorAll(this.lists[p])], step = this.STEPS.indexOf(p === "set" ? "cond" : p); this.sel = clamp(this.sel, 0, Math.max(L.length - 1, 0));
    document.querySelectorAll("#mSpot .pick").forEach((e, i) => { e.setAttribute("aria-label", this.plc(i).name); e.setAttribute("aria-pressed", i === this.plAt()); e.hidden = !i && this.mode === "heat"; }); if (p === "spot") this.tops();
    document.querySelectorAll("#mCond .pick").forEach((e, i) => { e.hidden = this.small(i); e.setAttribute("aria-label", this.PRE[i].name); e.setAttribute("aria-pressed", i === this.cs); });
    document.querySelectorAll("#mBoard .pick").forEach((e, i) => { e.hidden = this.BOARDS[i] === "gun" && SW.ft < GUN_FT; e.setAttribute("aria-pressed", this.BOARDS[i] === myBoard()); });
    if (p === "setup") { this.sel = G.xp ? 1 : 0; L.forEach((e, i) => e.setAttribute("aria-pressed", i === this.sel)); }
    L.forEach((e, i) => e.classList.toggle("sel", i === this.sel && !(p === "cond" && this.cs < 0)));
    for (const e of document.querySelectorAll("#mSet [data-row]")) { const k = e.dataset.row; e.classList.toggle("lock", this.locked(k)); e.querySelectorAll("button").forEach(q => q.disabled = this.locked(k)); e.querySelector("b").textContent = this.val(k); e.querySelector("i").style.width = this.part(k) * 100 + "%"; }
    if (step >= 0) {
      const m = [this.mode === "heat" ? "Heat" : "Free surf"], S = this.plc(); if (this.multi) m.unshift("With a friend"); if (p === "spot") m.push(this.mode === "heat" ? "Spot " + this.plAt() + " of 6" : "Spot " + (this.plAt() + 1) + " of 7"); else m.push(S.name); if (p === "board") m.push(this.val("ft"), this.condName()); $("mPath").textContent = m.join(" · "); $("mHead").textContent = p === "spot" ? S.name : p === "cond" ? this.condName() : p === "set" ? "Customize" : "Choose your board";
      $("bGo").textContent = p === "board" ? this.multi ? "Open the room" : "Let's go!" : "Next"; $("bGo").classList.toggle("sel", p === "set" && this.ROWS[this.sel] === "go"); $("bOwn").hidden = p !== "cond"; this.info(); const s = p === "set" && this.ROWS[this.sel] === "go" ? $("bGo") : L[this.sel]; if (s && s.scrollIntoView && p !== "spot" && p !== "cond") s.scrollIntoView({ block: "nearest" });
    }
    this.card(); document.querySelectorAll("#mWho button").forEach((e, i) => { e.setAttribute("aria-pressed", AVATARS[i] === AV); });
    const k = myBoard(), b = MYBOARDS[k], i = this.BOARDS.indexOf(k); $("bName").textContent = b.name; $("bDim").textContent = b.dim; [["stT", b.turn / 1.65], ["stS", [.50, .58, .72, .84, 1][i]], ["stP", [.78, .72, .50, .42, 1][i]], ["stD", b.duck / 1.15], ["stG", b.sail / 1.7]].forEach(([i, v]) => $(i).style.width = Math.max(v, .06) * 100 + "%");
  },
  tops() { // the five best waves of this break
    const L = G.ww ? G.wwB ? [{ w1: G.wwB }] : [] : G.tops[SW.spot], o = $("mTop"); o.replaceChildren(...[0, 1, 2, 3, 4].map(i => { const q = L[i], e = document.createElement("li"); e.className = q ? "" : "no"; for (const [k, v] of [["n", i + 1], ["s", q ? q.w1 ? q.w1.toFixed(1) + " s" : q.s.toFixed(2) : "–"], ["c", q ? q.w1 ? "on your feet" : q.ft ? q.ft + " ft · " + q.per + " s" : "older wave" : ""], ["w", q && q.ft ? WINDS[clamp(Math.round(q.w * 2) + 2, 0, 4)][0] : ""]]) { const b = document.createElement("span"); b.className = k; b.textContent = v; e.append(b); } return e; })); $("mBest").classList.toggle("none", !L.length);
  },
  flip(d) { this.idle = 0; if (this.page === "cond") { const n = this.PRE.length; let i = this.cs < 0 ? d > 0 ? -1 : 0 : this.cs; do i = (i + n + d) % n; while (this.small(i) && !this.PRE[i].rnd); this.pick(i); } else { let i = this.plAt(); do i = (i + d + this.PL) % this.PL; while (!i && this.mode === "heat"); this.pick(i); } const h = $("mid"); h.classList.remove("fl", "fr"); void h.offsetWidth; h.classList.add(d > 0 ? "fr" : "fl"); }, // one break per screen
  // ---- input. Returns true when the key was used here
  nav(c) {
    this.idle = 0; if (this.optOn) return this.optNav(c); if (this.kiosk) { this.open("main"); return; } const p = this.page, d = c === "up" || c === "left" ? -1 : 1;
    if (c === "ok") { if (this.FLAT.includes(p)) document.querySelectorAll(this.lists[p])[this.sel].click(); else if (p === "keys") this.open("main"); else this.next(); return; }
    if (c === "back") { this.back1(); return; }
    if (p === "set") { if (c === "left" || c === "right") this.step(this.ROWS[this.sel], d); else { const n = this.ROWS.length; do this.sel = (this.sel + n + d) % n; while (this.locked(this.ROWS[this.sel])); this.show(); } return; }
    if (this.FLAT.includes(p)) { if (c === "up" || c === "down") { const n = document.querySelectorAll(this.lists[p]).length; this.sel = (this.sel + n + d) % n; this.show(); } return; }
    if (p === "setup") { if (c === "left" || c === "right") this.who(AVATARS.indexOf(AV) + d); else this.setMode(!G.xp); }
    else if (p === "board") { const n = this.BOARDS.length; let i = this.sel; do i = (i + n + d) % n; while (this.BOARDS[i] === "gun" && SW.ft < GUN_FT); this.pick(i); }
    else if (p === "spot" || p === "cond") { if (c === "left" || c === "right") this.flip(d); else if (p === "cond" && c === "down") this.open("set"); else if (c === "down") this.more(1); else this.more(0); }
  },
  more(on) { document.body.classList.toggle("more", on === undefined ? undefined : !!on); $("bMore").textContent = document.body.classList.contains("more") ? "Less" : "Surf guide"; }, // on small screens the whole text only on demand
  pick(i) { // select in a list: the sea and the board change at once
    const p = this.page; this.sel = i; if (p === "spot") { this.toPl(i); settings(); this.changed(); } else if (p === "cond") this.usePre(i); else if (p === "board") this.setBoard(this.BOARDS[i]); else if (p === "setup") this.setMode(i === 1); this.show(); return true;
  },
  next() { const p = this.page; if (p === "setup") this.setupDone(); else if (p === "spot") this.open("cond"); else if (p === "cond" || p === "set") this.open("board"); else this.go(); },
  FLAT: ["main", "single", "multi", "join", "lobby"], // pages that are only a list of buttons
  /* Surf now: no questions. 6 ft, light offshore, your mode and board, any break at any time of the day, already sitting in the line-up. The own settings come back with the menu (MP.leave) */
  now() { const L = SPOTS.map((s, i) => i).filter(i => i !== this.last), i = this.last = L[Math.floor(Math.random() * L.length)], l = Math.floor(Math.random() * 3); MP.leave(); this.multi = false; this.mode = "free"; MP.keep = MP.settings(); MP.use({ ft: 6, per: 12, wind: -.5, spot: i, look: l }); this.on = 0; UI.start("free"); toLineup(); UI.say(SPOTS[i].name, "6 ft · light offshore · " + this.TIMES[l]); },
  back1() { const i = this.STEPS.indexOf(this.page), p = this.page; if (p === "lobby" || p === "join") { MP.leave(); this.open("multi"); } else if (p === "set") this.open("cond"); else if (i === 0) this.open(this.multi ? "multi" : "single"); else if (i > 0) this.open(this.STEPS[i - 1]); else if (this.page !== "main") this.open("main"); },
  // ---- settings, top right: music, sound, graphics. In the game too, then it pauses
  MODES: [["Arcade", "The board turns at once. More energy, weak currents, hints on the screen. Boards do not break"], ["Simulation", "Realistic turning and heavy duck dives. Strong currents and rips. Boards get damaged and snap. No hints"]],
  optOn: false, optSel: 0, OPTS: ["who", "mode", "music", "sound", "gfx"], CTLS: ["Dial, with the wave", "Arrows", "Dial, fixed"],
  optOpen(on) { if (on === this.optOn) return; if (on) { this.optRun = isPlay() && !G.paused; if (this.optRun) UI.pause(true); } else if (this.optRun) UI.pause(false); this.optOn = on; this.optSel = 0; document.body.parentNode.classList.toggle("opts", on); this.optShow(); },
  optVal: k => k === "who" ? AV.name : k === "mode" ? G.xp ? "Simulation" : "Arcade" : k === "ctl" ? MENU.CTLS[CTL] : k === "voc" ? (HT.on ? PA.mute : HUSH) ? "Off" : "On" : k === "music" ? MU.on ? "On" : "Off" : k === "sound" ? soundOn ? "On" : "Off" : GFX[G.gfx], optPart: k => k === "who" ? (AVATARS.indexOf(AV) + 1) / AVATARS.length : k === "mode" ? G.xp ? 1 : .5 : k === "ctl" ? (CTL + 1) / 3 : k === "voc" ? (HT.on ? PA.mute : HUSH) ? 0 : 1 : k === "music" ? MU.on : k === "sound" ? soundOn ? 1 : 0 : (G.gfx + 1) / 3,
  ctl(n) { CTL = n; try { localStorage.setItem("surfgame.ctl", n); } catch (e) { } UI.controls(); },
  optStep(k, d) { if (k === "who") this.who(AVATARS.indexOf(AV) + d); else if (k === "mode") this.setMode(!G.xp); else if (k === "ctl") this.ctl((CTL + d + 3) % 3); else if (k === "voc") UI.voices(); else if (k === "music") musicSet(MU.on ? 0 : 1); else if (k === "sound") UI.sound(); else setGfx(clamp(G.gfx + d, 0, 2)); this.optShow(); },
  optSet(k, v) { if (k === "who") { const n = clamp(Math.floor(v * AVATARS.length), 0, AVATARS.length - 1); if (AVATARS[n] !== AV) this.who(n); } else if (k === "mode") this.setMode(v > .5); else if (k === "ctl") { const n = clamp(Math.floor(v * 3), 0, 2); if (n !== CTL) this.ctl(n); } else if (k === "voc") { if (v > .5 === (HT.on ? PA.mute : HUSH)) UI.voices(); } else if (k === "music") { if ((v > .5 ? 1 : 0) !== MU.on) musicSet(v > .5 ? 1 : 0); } else if (k === "sound") { if (v > .5 !== soundOn) UI.sound(); } else { const n = clamp(Math.floor(v * 3), 0, 2); if (n !== G.gfx) setGfx(n); } this.optShow(); },
  optShow() { document.querySelectorAll("#opts [data-row]").forEach((e, i) => { const k = e.dataset.row; e.classList.toggle("sel", i === this.optSel); e.querySelector("b").textContent = this.optVal(k); e.querySelector("i").style.width = this.optPart(k) * 100 + "%"; }); const vl = document.querySelector("#opts [data-row=voc] span"); if (vl) vl.textContent = HT.on ? "Announcer" : "Voices"; if (document.activeElement !== $("oName")) $("oName").value = MP.name; this.card();
    $("oInfo").textContent = { who: "Who goes surfing", music: "In the menu only", sound: "Waves, voices and birds, and the music too", gfx: ["Fewer pixels and drops, for slow devices", "Sharp picture, a few stones under water", "Everything: rocks, sea grass and fish under water"][G.gfx], voc: HT.on ? "The announcer on the beach" : "What the other surfers say",
      mode: MENU.MODES[G.xp ? 1 : 0][1],
      ctl: ["Point where you want to go, as you see it. On the wave the small arrow on the dial is always along the wave", "Like the keys on a computer: left and right turn, up is speed, down slows. SPRINT and SNAP are buttons", "On the wave left and right are along it, up is up the face, down is to the beach, wherever the camera is"][CTL] }[this.OPTS[this.optSel]] || ""; },
  optNav(c) { if (c === "back" || c === "ok") this.optOpen(false); else if (c === "up" || c === "down") { this.optSel = this.optSel < 0 ? 0 : (this.optSel + (c === "up" ? this.OPTS.length - 1 : 1)) % this.OPTS.length; this.optShow(); } else if (this.optSel >= 0) this.optStep(this.OPTS[this.optSel], c === "left" ? -1 : 1); },
  key(e) {
    if (e.target && e.target.classList && e.target.classList.contains("inp")) { if (e.key === "Enter") { if (e.target.id === "jCode") this.knock(); else e.target.blur(); } else if (e.key === "Escape") e.target.blur(); return true; } // typing a name or a code
    if (!G.title && !this.optOn || UI.studyOpen()) return false; const k = e.key.toLowerCase(), c = { arrowup: "up", w: "up", arrowdown: "down", s: "down", arrowleft: "left", a: "left", arrowright: "right", d: "right", escape: "back", backspace: "back", enter: "ok", " ": "ok" }[k]; if (["shift", "control", "alt", "meta"].includes(k)) return true;
    if (this.kiosk && !this.optOn) { e.preventDefault(); this.nav("ok"); return true; } if (!c) return this.optOn && k !== "m" && k !== "n"; if (e.repeat && (c === "ok" || c === "back")) return true; e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); this.nav(c); return true;
  },
  pad(x, y, ok, back) { const c = ok ? "ok" : back ? "back" : y < -.5 ? "up" : y > .5 ? "down" : x < -.5 ? "left" : x > .5 ? "right" : ""; const t = performance.now(); if (c && (c !== this.pc || t > this.pt && c !== "ok" && c !== "back")) { this.pt = t + (c === this.pc ? 130 : 380); this.pc = c; this.nav(c); } else if (!c) this.pc = ""; },
  init() {
    this.OPTS = TOUCH ? ["who", "mode", "ctl", "music", "sound", "gfx", "voc"] : ["who", "mode", "music", "sound", "gfx"];
    addEventListener("pointermove", () => { if (!this.kiosk) this.idle = 0; }); addEventListener("pointerdown", () => { if (!this.kiosk) this.idle = 0; }, true); $("kio").onclick = () => { audioInit(); this.nav("ok"); };
    $("bHeat").onclick = () => this.open("spot", "heat"); $("bFree").onclick = () => this.open("spot", "free"); $("bSet").onclick = () => this.setupDone(); $("bMore").onclick = e => { e.currentTarget.blur(); this.more(); }; $("oName").onchange = e => this.saveName(e.target.value); $("oName").onfocus = () => { this.optSel = -1; document.querySelectorAll("#opts [data-row]").forEach(e => e.classList.remove("sel")); }; $("bKeys").onclick = () => TUT.start(); $("bNow").onclick = () => this.first(() => this.now()); $("bOne").onclick = () => this.first(() => this.open("single")); $("bTwo").onclick = () => this.first(() => this.open("multi"));
    $("tFree").onclick = () => { this.saveName(); this.multi = true; this.open("spot", "free"); }; $("tHeat").onclick = () => { this.saveName(); this.multi = true; this.open("spot", "heat"); }; $("tJoin").onclick = () => { this.saveName(); MP.at = ""; this.open("join"); if (!TOUCH) $("jCode").focus(); };
    $("jGo").onclick = () => this.knock(); $("jCode").oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5); }; $("mName").onchange = () => this.saveName(); $("lInv").onclick = $("pInv").onclick = e => this.invite(e.currentTarget); $("lGo").onclick = () => MP.begin(); for (const i of ["oBack", "tBack", "jBack", "lBack"]) $(i).onclick = () => this.back1(); $("kBack").onclick = $("sBack").onclick = () => this.back1(); $("bGo").onclick = () => this.next(); $("bOwn").onclick = () => this.open("set");
    /* the lists: first click selects, a click on the selected one goes on */
    const mk = (box, L) => { for (const [i, [a, b]] of L.entries()) { const e = document.createElement("button"), x = document.createElement("b"), y = document.createElement("span"); e.className = "pick"; x.textContent = a; y.textContent = b; e.append(x, y); e.addEventListener("click", v => { v.currentTarget.blur(); this.idle = 0; if (this.sel === i && this.page !== "setup" && this.page !== "cond") this.next(); else this.pick(i); }); $(box).append(e); } };
    for (const [i, a] of AVATARS.entries()) { const b = document.createElement("button"); b.innerHTML = `<b>${a.name}</b> <span>${a.h.toFixed(2)} m</span>`; b.onclick = () => { this.idle = 0; this.who(i); b.blur(); }; $("mWho").append(b); } mk("mMode", this.MODES); mk("mBoard", this.BOARDS.map(k => [MYBOARDS[k].name, MYBOARDS[k].dim])); mk("mSpot", Array(this.PL).fill(["", ""])); document.querySelectorAll("#mSpot .pick").forEach((e, i) => e.addEventListener("click", v => { v.stopImmediatePropagation(); v.currentTarget.blur(); if (i !== this.plAt()) this.flip(i - this.plAt()); }, true));
    for (const [id, d] of [["sL", -1], ["sR", 1]]) $(id).onclick = e => { e.currentTarget.blur(); this.flip(d); };
    { let x0 = null, y0 = 0; const T = $("title"); T.addEventListener("pointerdown", e => { x0 = this.page === "spot" || this.page === "cond" ? e.clientX : null; y0 = e.clientY; }); addEventListener("pointerup", e => { if (x0 === null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if ((this.page === "spot" || this.page === "cond") && G.menu && Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(dy)) this.flip(dx < 0 ? 1 : -1); }); addEventListener("pointercancel", () => { x0 = null; }); } /* swipe */ mk("mCond", this.PRE.map(p => ["", ""]));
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
  /* the card of the surfer, at the first start and in the settings: name, height, stance, board, and the level on a line from Beginner to Pro */
  card() { document.querySelectorAll(".who").forEach(e => { if (e.dataset.a === AV.id + myBoard()) return; e.dataset.a = AV.id + myBoard(); e.innerHTML = `<h3><b>${AV.name}</b><span>${AV.h.toFixed(2)} m</span></h3><p>Regular foot · ${MYBOARDS[myBoard()].name}</p><div class="sk" role="img" aria-label="Level: ${SKILL[AV.lv]}">${SKILL.map((q, i) => `<i class="${i < AV.lv ? "on" : i === AV.lv ? "on me" : ""}" title="${q}"></i>`).join("")}</div><p class="ab"><span>Beginner</span><span>Pro</span></p><strong>${SKILL[AV.lv]}</strong>`; }); },
  draw() {
    const box = $(this.optOn ? "oShow" : "show"), r = box.getBoundingClientRect(); if (r.width < 40 || r.height < 60 || !box.offsetParent) return; const k = RW / innerWidth, S = V.norm([-.45, .62, .70]), vp = VP, eye = cam.eye, un = cam.under, b = MYBOARDS[myBoard()], asp = r.width / r.height;
    const h = 2.62 + .34 * ss(2.35, 2.75, b.len), d = Math.max(h / 2, 1.06 / asp) / Math.tan(.19), E = [0, 1.45, d], L = M4.look(E, [0, 1.13 + .17 * ss(2.35, 2.75, b.len), 0], 0); VP = M4.mul(M4.persp(.38, asp, .5, 60), L.m); cam.eye = E; cam.under = false; gl.viewport(Math.round(r.left * k), Math.round(RH - r.bottom * k), Math.round(r.width * k), Math.round(r.height * k)); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(pObj); common(pObj); gl.uniform3fv(pObj.u("uSun"), S); gl.uniform3fv(pObj.u("uSunC"), [1.55, 1.42, 1.22]); gl.uniform1f(pObj.u("uSee"), 0);
    const sl = this.slide, t0 = this.spin, a = this.spin * .75 + sl * 3.2, bx = .42 + sl * .9, s = Math.sin(a), c = Math.cos(a), o = -b.tail + .015 /* both stand on the same floor */, m = clamp(1 - Math.abs(sl) * 1.1, .02, 1);
    drawObj(b.mesh, b.mesh.n, M4.basis([-c * m, 0, s * m], [s * m, 0, c * m], [0, m, 0], [bx, o * m, 0]), 0, 1);
    /* She listens to the menu music (120 bpm). On every beat a small nod and a tap of the front foot; over two beats the hips go from side to side, the shoulders a little against them, and the loose arms follow late. All of it only a few centimetres */
    const p = (() => { const t = this.spin, mb = menuBeat(), fb = t * 1.75, fn = Math.floor(fb), B = mb.a > .05 ? mb : { b: fb, p: fb - fn, k: fn & 1 ? 1 : .75, k1: fn & 1 ? .75 : 1, a: .9 }, /* without music she keeps the beat in her head */ A = B.a, n = A * Math.pow(.5 + .5 * Math.cos(B.p * 6.2832), 1.6) * lerp(B.k, B.k1, ss(.4, .6, B.p)), tap = A * ss(.25, .62, B.p) * (1 - ss(.80, .99, B.p)), sw = q => A * Math.sin((B.b - q) * Math.PI), h = sw(0), l = sw(.32), l2 = sw(.55), br = .010 * Math.sin(t * 1.7), y = br - .004 * n;
    return Object.assign(poseWalk(0, 0), { pel: [.012 + .017 * h, .932 - .004 * n, 0], hipAx: V.norm([1, -.045 - .05 * h, .05 * h]), che: [.006 + .003 * h, 1.402 + y, .015 + .003 * n], shAx: V.norm([1, .02 + .035 * h, -.10 - .045 * l]), sp: [-.006 * h, 0, .008],
      head: [.012 - .006 * h, 1.60 + y - .008 * n, .052 + .013 * n], look: V.norm([.50 + .32 * Math.sin(t * .37) + .03 * h, -.01 + .07 * Math.sin(t * .53) - .15 * n, 1]),
      haL: [.262 + .012 * l, .872 + y + .014 * Math.abs(l), .115 + .042 * l], elL: [.22, 0, -1], haR: [-.250 + .012 * l, .848 + y + .012 * Math.abs(l), .065 - .036 * l], elR: [-.25, 0, -1],
      back: [[[1, .1, .30 + .10 * l2], [-.04, .02, .16 + .10 * l2]], [[-1, .1, .34 - .10 * l2], [.05, .02, .13 - .10 * l2]]], // back of the hand, and how much the hand bends at the wrist: it trails behind the arm
      ftL: [.15, .02, .06], ftR: [-.11, .02, -.02], knL: [.10 + .05 * h, 0, 1], knR: [-.08 + .05 * h, 0, 1], toL: V.norm([.45, .30 * tap, 1]), toR: V.norm([-.25, 0, 1]) }); })();
    this.tw = damp(this.tw || 0, 0, 5.5, 1 / 60); const w = .273 + this.tw * 6.2832, hp = this.hop === undefined ? 0 : Math.sin(Math.PI * clamp((t0 - this.hop) / .38, 0, 1)) * .10; /* the new one comes in with a turn and a little hop */
    drawSurfer(M4.basis([Math.cos(w), 0, -Math.sin(w)], [0, 1, 0], [Math.sin(w), 0, Math.cos(w)], [-.50, hp, .05]), p, 1); VP = vp; cam.eye = eye; cam.under = un; gl.viewport(0, 0, RW, RH);
  }
};
