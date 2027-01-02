"use strict";
/* map.js - the live map from above (button in the upper right, key O) and the look at the closest surfer (hold the button, key U) */
const MAP = {
  on: false, X0: -650, X1: 985, Z0: -425, Z1: 70, N: 4, t: 0, bg: null,
  toggle(on) { this.on = on === undefined ? !this.on : !!on; $("map").hidden = !this.on; $("mapB").classList.toggle("on", this.on); this.t = 9; if (this.on) this.tick(0); },
  /* the land and the depth, drawn once */
  land() {
    const w = Math.round((this.X1 - this.X0) / this.N), h = Math.round((this.Z1 - this.Z0) / this.N), c = document.createElement("canvas"), I = new ImageData(w, h), H = this.H = new Float32Array(w * h); c.width = this.W = w; c.height = h;
    const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const y = H[j * w + i] = landH(this.X0 + (i + .5) * this.N, this.Z0 + (j + .5) * this.N); const q = y < 0 ? mix([96, 190, 190], [14, 78, 104], ss(0, 7, -y)) : y < 2.4 ? [226, 205, 158] : mix([112, 138, 84], [70, 88, 62], ss(3, 40, y)), o = (j * w + i) * 4, l = y > 2.4 && i ? clamp(1 + (y - H[j * w + i - 1]) * .03, .75, 1.25) : 1; I.data[o] = q[0] * l; I.data[o + 1] = q[1] * l; I.data[o + 2] = q[2] * l; I.data[o + 3] = 255; }
    c.getContext("2d").putImageData(I, 0, 0); this.bg = c;
  },
  /* which break is under the pointer: the dot or its name */
  at(x, y) { const r = $("map").getBoundingClientRect(); let b = -1, m = TOUCH ? 34 : 26; for (const S of SPOTS) { const dx = x - r.left - (S.x - this.X0) / (this.X1 - this.X0) * r.width, dy = y - r.top - (S.lu - this.Z0) / (this.Z1 - this.Z0) * r.height - (S.i === D.si || S.i === 2 || S.i === 5 ? 8 : -5), d = Math.hypot(dx * .6, dy); if (d < m) { m = d; b = S.i; } } return b; },
  /* a click on a break: there at once, sitting in the line-up. Not in a heat */
  go(i) {
    if (HT.on) { UI.toast("Not during a heat"); return; } endTalks(); SCENE = CRASH = null; UI.card(null); card = null; R = W = K = B = null; trail = []; parts.length = 0; G.slow = 1; P.next = P.foam = P.thr = P.pk = P.ld = null; P.lineup = 0; if (i !== D.si) enter(i); P.x = SPOTS[i].x; toLineup(); if (!SPOTS[i].run && !G.ww) UI.say(SPOTS[i].name, "Turn to the beach and sprint when the wave comes"); this.toggle(false);
  },
  sea(x, z) { const i = Math.floor((x - this.X0) / this.N), j = Math.floor((z - this.Z0) / this.N); return i >= 0 && i < this.W && j >= 0 && j < this.bg.height && this.H[j * this.W + i] < 0; },
  tick(dt) {
    $("mapB").hidden = $("luB").hidden = !isPlay() || TUT.on || TRN.on; if (!this.on) return; if (!isPlay() || TUT.on) { this.toggle(false); return; } this.t += dt; if (this.t < .09) return; this.t = 0; if (!this.bg) this.land();
    const c = $("map"), r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width * d), h = Math.round(r.height * d); if (!w || !h) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext("2d"), k = w / (this.X1 - this.X0), kz = h / (this.Z1 - this.Z0), X = x => (x - this.X0) * k, Z = z => (z - this.Z0) * kz, u = d * clamp(r.width / 560, .9, 1.5);
    g.globalAlpha = 1; g.imageSmoothingEnabled = true; g.drawImage(this.bg, 0, 0, w, h); g.lineCap = "round";
    /* the swell as it is right now: thin = a line that still runs, thick = white water */
    for (const S of SPOTS) for (const v of S.i === D.si ? waves : S.waves) { const a = Math.max(S.a, this.X0), b = Math.min(S.b, this.X1); for (const wh of [0, 1]) { if (wh && !v.broken) continue; g.strokeStyle = "#fff"; g.globalAlpha = wh ? .95 : clamp(v.amp * v.dec * v.m, 0, 1) * .5; g.lineWidth = (wh ? 2.6 : 1.2) * u; g.beginPath(); let pen = 0; for (let x = a; x <= b; x += 8) { const z = crestZ(v, x), ok = this.sea(x, z) && (!wh || x > v.xb_R && x < v.xb_L); if (ok) pen ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)); pen = ok; } g.stroke(); } }
    g.globalAlpha = 1; g.textAlign = "center"; g.lineJoin = "round"; const txt = (t, x, y, s, col) => { g.font = "800 " + s * u + "px system-ui,sans-serif"; const q = g.measureText(t).width / 2 + 4 * u; x = clamp(x, q, w - q); y = clamp(y, s * u + 2, h - 4); g.lineWidth = 3 * u; g.strokeStyle = "rgba(3,32,40,.85)"; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
    /* the breaks */
    for (const S of SPOTS) { const x = X(S.x), y = Z(S.lu), me = S.i === D.si; if (S.i === this.hv) { g.beginPath(); g.arc(x, y, 9 * u, 0, 7); g.lineWidth = 2 * u; g.strokeStyle = "#ffb23e"; g.stroke(); } g.beginPath(); g.arc(x, y, (me ? 5 : 4) * u, 0, 7); g.fillStyle = me ? "#ffb23e" : "#fff"; g.fill(); g.lineWidth = 1.5 * u; g.strokeStyle = "#06262c"; g.stroke(); txt(S.name, x, y + (me || S.i === 2 || S.i === 5 ? 19 : -10) * u, 10.5, me || S.i === this.hv ? "#ffb23e" : "#fff"); } if (!HT.on) txt((TOUCH ? "Tap" : "Click") + " a spot to go there", w * .85, h - 9 * u, 10, "rgba(255,255,255,.85)");
    for (const n of allCrowd()) if (n.pos && n.M) { g.beginPath(); g.arc(X(n.pos[0]), Z(n.pos[2]), 1.7 * u, 0, 7); g.fillStyle = "rgba(6,38,44,.8)"; g.fill(); }
    const who = (p, a, col, t, up, nx) => { const x = clamp(X(p[0]), 7 * u, w - 7 * u), y = clamp(Z(p[2]), 7 * u, h - 7 * u); g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -8 * u); g.lineTo(5.5 * u, 6 * u); g.lineTo(0, 3 * u); g.lineTo(-5.5 * u, 6 * u); g.closePath(); g.lineWidth = 2.5 * u; g.strokeStyle = "#06262c"; g.stroke(); g.fillStyle = col; g.fill(); g.restore(); if (!t) return; let k = 0; if (nx) { k = nx.filter(q => Math.abs(q[0] - x) < 52 * u && Math.abs(q[1] - y) < 30 * u).length; nx.push([x, y]); } txt(t, x, y + (up ? -12 - 12 * k : 20) * u, 11, col); };
    const nx = []; if (MP.live()) for (const f of F4) if (f.in && f.pos && f.Z) who(f.pos, Math.atan2(f.Z[0], -f.Z[2]), ["#ffe066", "#7df0c8", "#8fc7ff", "#ff9ed2"][f.slot], f.name, 1, nx); const A = actor.Z; who(actor.pos, G.state === "RIDE" && A ? Math.atan2(A[0], -A[2]) : P.psi, "#ff7a45", Math.hypot(actor.pos[0] - SPOTS[D.si].x, actor.pos[2] - SPOTS[D.si].lu) > 75 ? "You" : "", 0);
  }
};
/* ---------------- the look at the closest surfer ----------------
   With a friend: the friend. Alone: whoever is closest. As long as the button is held the view stays behind her, turned to the other one and two to four times closer, and her head turns too. Steering goes on as before, LOOK.b is the camera that it counts from */
const BUD = {
  on: 0, w: 0, n: null,
  find() { if (MP.live() && MP.up) return nearFr(); let b = null, m = 400; for (const n of allCrowd()) { if (!n.pos || !n.M) continue; const d = Math.hypot(n.pos[0] - actor.pos[0], n.pos[2] - actor.pos[2]); if (d < m) { m = d; b = n; } } return b; },
  can: () => isPlay() && !G.auto && !TUT.on && !!actor.pos && !P.wm && !P.under && !cam.under,
  press(v) { if (v && this.can()) { this.n = this.find(); this.on = this.n ? 1 : 0; if (!this.n) UI.toast("Nobody around"); } else this.on = 0; },
  step(dt) {
    const n = this.n, ok = this.on && n && n.pos && this.can(); this.w = damp(this.w, ok ? 1 : 0, 8, dt); if (this.w < .004 || !n || !n.pos || cam.under) { if (!this.on) this.n = null; this.w = ok ? this.w : 0; return; }
    const w = ss(0, 1, this.w), p = actor.pos; this.z = damp(this.z || 2, lerp(2, 4, ss(12, 60, Math.hypot(n.pos[0] - p[0], n.pos[2] - p[2]))), 4, dt); const e = cam.eye, a = cam.at, h = n.st === "RIDE" || n.st === "WALK" ? 1 : .45; if (!LOOK.b) { const L = M4.look(e, a, cam.roll); LOOK.b = [e, a]; LOOK.C = { eye: e, X: L.x, Y: L.y, Z: L.z }; }
    const y0 = Math.atan2(a[0] - e[0], e[2] - a[2]), y1 = Math.atan2(n.pos[0] - p[0], p[2] - n.pos[2]), y = y0 + wrapPi(y1 - y0) * w, F = [Math.sin(y), 0, -Math.cos(y)], tb = R && G.state === "RIDE" ? ss(.2, .5, R.tube) : 0;
    let E = V.add(V.mad(p, F, -4.2), [-F[2] * -1.1, 1.75, F[0] * -1.1]); E = V.lerp(V.lerp(e, E, w), e, tb); E[1] = Math.max(E[1], seaY(E[0], E[2]) + .7, landH(E[0], E[2]) + .7);
    const t = V.sub(V.add(n.pos, [0, h, 0]), E), pt = Math.atan2(t[1], Math.hypot(t[0], t[2])), p0 = Math.atan2(a[1] - e[1], Math.hypot(a[0] - e[0], a[2] - e[2])), q = lerp(p0, pt, w), yt = y0 + wrapPi(Math.atan2(t[0], -t[2]) - y0) * w, c = Math.cos(q); cam.eye = E; cam.at = V.add(E, [Math.sin(yt) * c * 6, Math.sin(q) * 6, -Math.cos(yt) * c * 6]);
  },
  zoom(f) { return this.w > .004 ? 2 * Math.atan(Math.tan(f / 2) / lerp(1, this.z || 2, ss(0, 1, this.w))) : f; }, // 2 times closer, up to 4 times when he is far away
  pose(o) { return this.w > .01 && this.n && this.n.pos && o && o.look && actor.X && !busy() && !(R && R.air) ? glance({ pos: actor.pos, X: actor.X, Y: actor.Y, Z: actor.Z }, o, this.w, V.add(this.n.pos, [0, .5, 0])) : o; }
};
/* ---------------- the wheel ---------------- hold the finger on your own surfer, see WORDS and GR in multi.js */
const WHL = {
  on: 0, stay: 0, sel: -1, x: 0, y: 0, tm: 0,
  /* where she is on the screen, and how big a metre is there */
  me() { const st = G.state === "WALK" || G.state === "KICK" || G.state === "RIDE" && R && !R.prone, p = V.add(actor.pos, [0, st ? .85 : .4, 0]), w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return w < .2 ? null : { x: ((VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w * .5 + .5) * innerWidth, y: (.5 - (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w * .5) * innerHeight, m: innerHeight / (2 * Math.tan(cam.fov / 2) * w) }; },
  hit(x, y) { if (!GR.can()) return 0; const q = this.me(); return q && Math.hypot(x - q.x, y - q.y) < clamp(q.m * .95, 46, 110) ? 1 : 0; },
  arm(x, y) { clearTimeout(this.tm); if (!this.hit(x, y)) return; this.x0 = x; this.y0 = y; this.tm = setTimeout(() => this.open(), 300); },
  open() {
    if (!GR.can()) return; const q = this.me(), e = $("whl"), r = 122; if (!q) return; if (!e.firstChild) { e.addEventListener("pointerdown", v => { v.preventDefault(); v.stopPropagation(); if (WHL.stay) WHL.tap(v.clientX, v.clientY); }); const N = WORDS.length, at = (a, d) => [(r + Math.sin(a) * d).toFixed(1), (r - Math.cos(a) * d).toFixed(1)], h = Math.PI / N - .025; e.innerHTML = `<svg viewBox="0 0 ${2 * r} ${2 * r}" width="${2 * r}" height="${2 * r}">` + WORDS.map(([t], i) => { const a = i * 2 * Math.PI / N, [x, y] = at(a, 82), L = t.length > 8 ? t.replace(" ", "|").split("|") : [t]; return `<g><path d="M${at(a - h, 46)}L${at(a - h, 118)}A118 118 0 0 1 ${at(a + h, 118)}L${at(a + h, 46)}A46 46 0 0 0 ${at(a - h, 46)}Z"/><text x="${x}" y="${y}">${L.map((s, j) => `<tspan x="${x}" dy="${j ? 15 : L.length > 1 ? -3 : 5}">${s}</tspan>`).join("")}</text></g>`; }).join("") + "</svg>"; }
    this.x = clamp(q.x, r + 4, innerWidth - r - 4); this.y = innerHeight > 2 * r + 8 ? clamp(q.y, r + 4, innerHeight - r - 4) : innerHeight / 2; e.style.left = this.x + "px"; e.style.top = this.y + "px"; e.hidden = false; this.on = 1; this.stay = 0; this.mv = 0; this.pick(-1); LOOK.on = 0; if (navigator.vibrate) navigator.vibrate(12);
  },
  at(x, y) { const dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy), N = WORDS.length; return d < 40 || d > 190 ? -1 : (Math.round(Math.atan2(dx, -dy) / (2 * Math.PI / N)) + N) % N; },
  pick(i) { this.sel = i; $("whl").querySelectorAll("g").forEach((g, j) => g.classList.toggle("on", i === j)); },
  move(x, y) { if (!this.on) { if (Math.hypot(x - this.x0, y - this.y0) > 12) clearTimeout(this.tm); return; } if (Math.hypot(x - this.x0, y - this.y0) > 14) this.mv = 1; if (this.mv) this.pick(this.at(x, y)); },
  /* let go: on a word = say it. Without having moved the wheel stays open for a tap */
  up() { clearTimeout(this.tm); if (!this.on) return; if (this.sel >= 0) { const g = this.sel; this.close(); GR.go(g); } else if (!this.mv) { this.stay = 1; $("whl").style.pointerEvents = "auto"; this.tm = setTimeout(() => this.close(), 4000); } else this.close(); },
  tap(x, y) { const g = this.at(x, y); this.close(); if (g >= 0) GR.go(g); },
  close() { clearTimeout(this.tm); this.on = this.stay = 0; this.sel = -1; $("whl").hidden = true; $("whl").style.pointerEvents = ""; }
};
