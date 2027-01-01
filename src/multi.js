"use strict";
/* multi.js - surfing with friends, up to four in the water (a heat: two).
   The browsers are connected directly (WebRTC). api/room.mjs only introduces them: the host opens a room, a friend types its five letters or opens the link.
   Everybody is connected to the host, and the host passes on to the others what one of them sends (["r", slot, message] and { k: "r", f: slot, m: message }). slot = the place in the room, 0 = the host.
   What is shared: one clock (G.t), one ocean, and the surfers. Every browser runs the whole game for its own surfer.
   - Swell lines are born with an id, everything random about them comes from the id and the seed of the session (MP.rng), so all browsers make the same waves.
   - One browser is in charge of the sea (MP.auth, the host, or somebody else while the host is away) and sends it 6 times a second; the others are pulled gently to it.
   - Whoever rides a wave is in charge of his side of the curl: it depends on how he surfs. If two ride the same side, the one who was first.
   - The surfer is sent 20 times a second as the finished pose. On a wave the place is given relative to curl and crest, otherwise relative to the water, so he always sits right on the water of the other screen.
   There are no other surfers in the water, they would have to be shared as well. */
const MP = {
  on: false, host: false, up: false, auth: false, epoch: 0, code: "", key: "", seed: 0, seeded: false, name: "", rtt: .06, err: 0, at: "", gone: false, tries: 0, ver: 12, slot: 0, links: [], uid: Math.random().toString(36).slice(2, 12),
  BASE: location.protocol === "file:" || location.hostname.endsWith("usercontent.com") ? "https://sic2s.vercel.app" : location.origin + location.pathname.replace(/\/(admin|index\.html)?$/, ""), // also under a path, e.g. riosieira.de/surf/
  ICE: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun.cloudflare.com:3478" }],
  max: () => (MP.live() ? G.mode : MP.mode) === "heat" ? 2 : 4, full4() { return this.links.length >= this.max() - 1; },
  live() { return this.on && !G.title; }, clean: s => String(s || "").replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 12),
  rng(id) { let a = (this.seed ^ Math.imul(id, 0x9E3779B1)) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
  link() { return this.BASE + "/?room=" + this.code; },
  // ================= the room =================
  async api(o) { const r = await fetch(this.BASE + "/api/room", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o) }), j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || "error " + r.status); e.status = r.status; throw e; } return j; },
  say(t) { this.at = t; MENU.lobby(); },
  /* host, still on land: everybody sees every choice at once */
  share() { const s = this.settings(); delete s.real; delete s.xp; delete s.bd; const m = { k: "set", set: s, mode: MENU.mode, cn: MENU.condName(), pg: MENU.page }, j = JSON.stringify(m); if (j === this.shd) return; this.shd = j; this.mode = MENU.mode; this.ev(m); },
  /* host: open a room, then look every second and a half whether somebody knocks, as long as there is a free place. Also while he surfs, so friends can come later or come back */
  async create(mode) {
    this.leave(); const run = this.run = {}; Object.assign(this, { on: true, host: true, auth: true, epoch: 1, mode, code: "", gone: false, slot: 0, seed: Math.random() * 4294967296 >>> 0, seeded: false }); this.say("Opening the room…");
    try { const r = await this.api({ op: "open" }); if (run !== this.run) return; this.code = r.code; this.key = r.key; this.say(""); this.listen(run); } catch (e) { if (run === this.run) { this.on = false; this.say("No connection to the server. Try again"); } }
  },
  async listen(run) {
    const done = new Set(); let n = 0; while (run === this.run) {
      await new Promise(f => setTimeout(f, n++ < 400 ? this.live() && this.up ? 3000 : 1500 : this.up ? 8000 : 4000)); if (run !== this.run || this.full4()) continue;
      try { const o = await this.api({ op: "poll", code: this.code, key: this.key }); if (run !== this.run || !o.id || done.has(o.id)) continue; done.add(o.id); n = 0; this.say("Somebody is coming in…"); await this.answer(run, o); }
      catch (e) { if (e.status === 404 && run === this.run) await this.api({ op: "open", code: this.code, key: this.key }).catch(() => { }); }
      if (run === this.run) this.say("");
    }
  },
  async answer(run, o) {
    const L = this.peer(run), pc = L.pc; pc.ondatachannel = e => this.wire(run, L, e.channel); await pc.setRemoteDescription({ type: "offer", sdp: o.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await this.gather(pc);
    await this.api({ op: "answer", code: this.code, key: this.key, id: o.id, sdp: pc.localDescription.sdp }); for (let i = 0; i < 48 && run === this.run && !L.up; i++) await new Promise(f => setTimeout(f, 250)); if (!L.up) pc.close();
  },
  /* guest: knock with an offer and wait for the answer. He knocks again every few seconds, somebody else may have stood at the door */
  async join(code, again) {
    code = String(code || "").toUpperCase().replace(/[^A-Z]/g, ""); if (code.length !== 5) { this.say("The code has five letters"); return; } if (!again) { this.leave(); this.tries = 0; } const run = this.run = {}; Object.assign(this, { on: true, host: false, code, gone: false }); if (!again) this.auth = this.seeded = false; this.say("Looking for the room…"); let L = null;
    try {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join(""); L = this.peer(run); const pc = L.pc; this.wire(run, L, pc.createDataChannel("s", { ordered: false, maxRetransmits: 0 })); this.wire(run, L, pc.createDataChannel("e")); await pc.setLocalDescription(await pc.createOffer()); await this.gather(pc); if (run !== this.run) return;
      const knock = () => this.api({ op: "offer", code, id, sdp: pc.localDescription.sdp }); await knock(); if (run !== this.run) return; this.say("Knocking…"); let a = null;
      for (let i = 0; i < 60 && !a; i++) { await new Promise(f => setTimeout(f, 1000)); if (run !== this.run) return; const r = await this.api({ op: "wait", code, id }); if (r.sdp) a = r.sdp; else if (i % 5 === 4) await knock(); if (i === 12) this.say("The host must have the game open. Or the room is full"); }
      if (run !== this.run) return; if (!a) throw new Error("no answer"); await pc.setRemoteDescription({ type: "answer", sdp: a }); this.say("Connecting…"); for (let i = 0; i < 60 && run === this.run && !this.up; i++) await new Promise(f => setTimeout(f, 250)); if (run === this.run && !this.up) throw new Error("no way");
    } catch (e) { if (run !== this.run) return; if (L) L.pc.close(); if (this.live()) { this.retry(run); return; } this.on = false; this.say(e.status === 404 ? "No room with this code" : e.message === "no answer" ? "Nobody answered. Is the game of the host open, and is there a free place?" : e.message === "no way" ? "The two networks do not let you through. Try another Wi-Fi or mobile data" : "No connection. Try again"); }
  },
  retry(run) { if (this.host || this.gone || run !== this.run || this.tries++ > 7) return; setTimeout(() => { if (run === this.run && !this.up && this.on && !this.gone) this.join(this.code, 1); }, 2500); },
  /* L = one connection: pc, the two channels s (fast, may get lost) and e (safe), slot = who is at the other end */
  peer(run) { const pc = new RTCPeerConnection({ iceServers: this.ICE }), L = { pc, s: null, e: null, up: false, slot: 0, heard: 0, rtt: .06 }; pc.onconnectionstatechange = () => { if (pc.connectionState === "failed" || pc.connectionState === "closed") this.down(run, L); }; return L; },
  gather: pc => new Promise(f => { if (pc.iceGatheringState === "complete") return f(); const t = setTimeout(f, 2500); pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); f(); } }); }),
  wire(run, L, ch) {
    if (ch.label !== "s" && ch.label !== "e") return; L[ch.label] = ch; ch.onopen = () => { if (run === this.run && !L.up && L.s && L.e && L.s.readyState === "open" && L.e.readyState === "open") this.open(L); }; ch.onclose = () => this.down(run, L);
    ch.onmessage = m => { if (run !== this.run || !L.up || typeof m.data !== "string" || m.data.length > 60000) return; L.heard = performance.now(); let d; try { d = JSON.parse(m.data); } catch (e) { return; } if (!d || !okNum(d)) return; try { ch.label === "s" ? this.fast(L, d) : this.safe(L, d); } catch (e) { console.warn("multi: " + e.message); } };
  },
  hello() { return { k: "hi", v: this.ver, uid: this.uid, av: AVATARS.indexOf(AV), bd: myBoard(), name: this.name, seed: this.live() ? this.seed : 0, ep: this.epoch }; },
  open(L) { L.up = true; L.heard = performance.now(); this.tries = 0; this.lastW = performance.now(); if (!this.host) { this.links = [L]; this.up = true; this.put(L, this.hello()); } }, // the guest says hello first
  /* a connection is gone. bye = he said so */
  down(run, L, bye) {
    if (!L.up) return; L.up = false; try { L.pc.close(); } catch (e) { } if (!this.on || run !== this.run) return; this.links = this.links.filter(q => q !== L);
    if (this.host) { const f = F4[L.slot]; if (!L.hi) return; if (!G.title) UI.toast(f.name + (bye ? " has left" : ": connection lost")); f.out(); this.up = this.links.some(q => q.hi); this.auth = true; this.epoch++; this.ev({ k: "r", f: L.slot, m: { k: "gone" } }); this.say(""); return; }
    this.up = false; this.auth = true; this.epoch++; for (const f of F4) f.out(); if (this.live() && !this.gone) UI.toast(bye ? "The host has left" : "Connection lost"); this.say(this.gone ? "The host has left" : "Connection lost"); this.retry(run);
  },
  leave() { const L = this.links; if (this.up) this.ev({ k: "bye" }); if (this.host && this.code) this.api({ op: "close", code: this.code, key: this.key }).catch(() => { }); this.run = null; setTimeout(() => L.forEach(q => q.pc.close()), 150); Object.assign(this, { on: false, up: false, host: false, links: [], auth: false, seeded: false, code: "", at: "", slot: 0 }); for (const f of F4) f.out(); if (this.keep) { const k = this.keep; this.keep = null; this.use(k); } },
  put(L, o) { if (L.e && L.e.readyState === "open") L.e.send(JSON.stringify(o)); }, // safe, to one
  ev(o, not) { const t = JSON.stringify(o); for (const L of this.links) if (L !== not && (L.hi || !this.host) && L.e.readyState === "open") L.e.send(t); }, // safe, to all
  st(o, not) { const t = JSON.stringify(o); for (const L of this.links) if (L !== not && (L.hi || !this.host) && L.s.readyState === "open" && L.s.bufferedAmount < 30000) L.s.send(t); }, // fast, to all
  PASS: ["bd", "av", "nm", "gr", "say", "score", "away", "back"],
  safe(L, d) {
    if (this.host) { if (d.k === "hi") { this.hi(L, d); return; } if (!L.hi) return; if (d.k === "bye") { this.down(this.run, L, 1); return; } if (this.PASS.includes(d.k)) this.ev({ k: "r", f: L.slot, m: d }, L); this.event(d, F4[L.slot], L); return; }
    if (d.k === "r") { const f = d.f | 0; if (f > 0 && f < 4 && f !== this.slot && d.m && typeof d.m === "object") this.event(d.m, F4[f], L); } else if (d.k === "hi") this.hi(L, d); else if (d.k === "bye") { this.gone = true; this.down(this.run, L, 1); } else if (d.k === "full") { this.leave(); this.say("The room is full"); MENU.open("join"); } else this.event(d, F4[0], L);
  },
  fast(L, d) {
    if (d[0] === "i") { if (L.s.readyState === "open") L.s.send(JSON.stringify(["o", d[1]])); } else if (d[0] === "o") { const r = (performance.now() - d[1]) / 1000; if (r > 0 && r < 3) { L.rtt = lerp(L.rtt, r, .3); if (!this.host) this.rtt = L.rtt; } }
    else if (this.host) { if (!L.hi) return; this.st(["r", L.slot, d], L); this.state(d, L.slot); } else if (d[0] === "r") { const f = d[1] | 0; if (f > 0 && f < 4 && f !== this.slot && Array.isArray(d[2])) this.state(d[2], f); } else this.state(d, 0);
  },
  /* hello. The host gives the new one a place and tells everybody who is there */
  hi(L, d) {
    if (d.v !== this.ver) { if (this.host) { this.put(L, { k: "hi", v: this.ver }); setTimeout(() => L.pc.close(), 400); } UI.toast("All of you must reload the page"); this.say("Different versions of the game. Reload the page, all of you"); if (!this.host) { this.gone = true; } return; }
    if (this.host) {
      const old = this.links.find(q => q.uid === d.uid); if (old) { old.up = old.hi = false; old.pc.close(); this.links = this.links.filter(q => q !== old); } if (this.full4()) { this.put(L, { k: "full" }); setTimeout(() => L.pc.close(), 400); return; }
      L.uid = d.uid; L.slot = old ? old.slot : [1, 2, 3].find(i => !this.links.some(q => q.slot === i)); L.hi = 1; const f = F4[L.slot]; f.enter(d); this.links.push(L); this.up = true; this.shd = "";
      this.put(L, Object.assign(this.hello(), { slot: L.slot, mode: this.mode, who: this.links.filter(q => q !== L).map(q => { const p = F4[q.slot]; return { f: q.slot, name: p.name, av: p.av, bd: p.bd }; }) })); this.ev({ k: "r", f: L.slot, m: { k: "new", name: f.name, av: f.av, bd: f.bd } }, L);
      this.epoch = Math.max(this.epoch, +d.ep || 0) + 1; this.auth = true; if (this.live()) { if (G.state === "END") this.begin(); else this.full(d.seed === this.seed, L); } UI.toast(f.name + " is here"); this.say(""); return;
    }
    L.hi = 1; this.slot = clamp(d.slot | 0, 1, 3); for (const f of F4) f.out(); F4[0].enter(d); for (const q of Array.isArray(d.who) ? d.who : []) { const f = q.f | 0; if (f > 0 && f < 4 && f !== this.slot) F4[f].enter(q); } this.mode = d.mode === "heat" ? "heat" : "free"; this.say(""); if (G.title) { MENU.mode = this.mode; if (MENU.page === "join") MENU.open("lobby"); }
  },
  // ================= the session =================
  settings: () => ({ real: G.real, xp: G.xp, bd: G.bd, sea: G.sea, ft: SW.ft, per: SW.per, wind: SW.wind, spot: SW.spot, ww: G.ww ? 1 : 0, look: Math.max(0, MENU.TIMES.findIndex(q => LOOKS[q] === look)) }),
  /* lv 0..3 = old easy sea | Arcade with the funboard | Arcade with the hybrid | Simulation. Without lv: xp and bd, if they are given */
  use(o) { if (o.lv !== undefined) { const lv = clamp(Math.round(o.lv), 0, 3); G.real = lv > 0; G.xp = lv === 3; G.bd = ["easy", "mid", "real", "expert"][lv]; } else { if (o.real !== undefined) G.real = !!o.real; if (o.xp !== undefined) G.xp = !!o.xp; if (MYBOARDS[o.bd]) G.bd = o.bd; } if (o.sea !== undefined) G.sea = !!o.sea; $("sFt").value = clamp(o.ft, 1, 20); $("sPer").value = clamp(o.per, 6, 18); G.wnd = clamp(Math.round(o.wind * 2) / 2, -1, 1); SW.spot = clamp(Math.round(o.spot), 0, SPOTS.length - 1); G.ww = o.ww && SW.spot === 2 ? 1 : 0; look = LOOKS[MENU.TIMES[clamp(Math.round(o.look), 0, 2)]]; settings(); },
  /* host: into the water, with or without friends */
  begin() { this.seeded = false; this.seed = Math.random() * 4294967296 >>> 0; this.auth = true; this.epoch++; waveId = 0; for (const f of F4) f.sc = []; MENU.on = 0; UI.start(this.mode); this.seeded = true; if (this.up) this.full(); },
  full(res, L) { { const set = this.settings(); delete set.real; delete set.xp; delete set.bd; /* everybody has his own board and mode */ const m = { k: "F", res: res ? 1 : 0, set, mode: G.mode, clock: G.clock, seed: this.seed, w: this.sea(SPOTS.map(s => s.i)) }; if (L) this.put(L, m); else this.ev(m); } if (HT.on) HT.sync(); },
  again() { if (this.host) this.begin(); else if (this.up) { this.ev({ k: "again" }); $("eAgain").textContent = "Asking…"; } else UI.title(); },
  event(d, f) {
    if (d.k === "new") { f.enter(d); UI.toast(f.name + " is here"); this.say(""); return; }
    if (d.k === "set" && !this.host && G.title) { if (!this.keep) this.keep = this.settings(); this.mode = MENU.mode = d.mode === "heat" ? "heat" : "free"; this.use(d.set); MENU.cn = String(d.cn || "").slice(0, 24); MENU.pg = String(d.pg); MENU.changed(); MENU.lobby(); return; }
    if (d.k === "F" && !this.host) { // everything a guest needs to know
      const res = d.res && this.live(); if (!res) { if (!this.keep) this.keep = this.settings(); this.seed = d.seed >>> 0; this.seeded = true; MENU.on = 0; for (const q of F4) q.sc = []; this.use(d.set); G.t = d.w[2]; UI.start(d.mode === "heat" ? "heat" : "free"); waves = []; for (const S of SPOTS) S.waves = []; UI.say("Surfing with " + names(), ""); }
      this.auth = false; this.epoch = 0; this.ocean(d.w, true); G.clock = clamp(d.clock, 0, 300); if (!res) { foamSeed(); } return;
    }
    if (!f.in) return;
    if (d.k === "gone") { if (!G.title) UI.toast(f.name + " has left"); f.out(); this.say(""); }
    else if (d.k === "nm") { f.name = this.clean(d.n) || "Friend"; MENU.lobby(); }
    else if (d.k === "bd") { if (MYBOARDS[d.b]) f.bd = d.b; f.spin = 1; MENU.lobby(); }
    else if (d.k === "av") { const a = AVATARS[d.i] ? d.i : 0; f.look += a - f.av; f.av = a; f.spin = 1; avLoad(AVATARS[a].id); MENU.lobby(); }
    else if (d.k === "gr") { if (f.pos && !G.title) GR.hear(d, f); }
    else if (d.k === "say") { if (VOICES[d.n] && f.pos && !G.title) { const r = Math.hypot(f.pos[0] - actor.pos[0], f.pos[2] - actor.pos[2]); if (r < 90) { UI.speak(VOICES[d.n].t, f); clip(d.n, 1 / (1 + Math.pow(r / 12, 2)), .93, 0, clamp(r / 90, 0, 1), panOf(f.pos)); } } }
    else if (d.k === "score") { f.sc.push(clamp(+d.s, 0, 10)); if (!HT.on && isPlay() && G.state !== "RIDE") UI.toast(f.name + " " + clamp(+d.s, 0, 10).toFixed(2)); this.result(); }
    else if (d.k === "heat") HT.event(d);
    else if (d.k === "again" && this.host && G.state === "END") this.begin();
    else if (d.k === "away") { f.away = 1; if (!document.hidden && (this.host || f === F4[0] && this.slot === 1 + [1, 2, 3].filter(i => i < this.slot && !F4[i].in).length)) this.take(); } else if (d.k === "back") f.away = 0;
  },
  take() { if (!this.auth) { this.auth = true; this.epoch++; } },
  result() { // end of a heat: both results
    if (G.state === "END" && this.on && HT.on) HT.finish();
  },
  // ================= clock and sea =================
  n3: v => Math.round(v * 1000) / 1000,
  sea(list) {
    const n = this.n3; return ["w", this.epoch, G.t, waveId, n(SET.end), SET.q.map(q => [n(q.t), n(q.m)]), [...new Set(list)].map(i => [i, (i === D.si ? waves : SPOTS[i].waves).map(w => [w.id, n(w.z), n(w.m), n(w.amp), n(w.dec), n(w.xb_L), n(w.xb_R), n(w.on), n(w.grow), n(w.bm), w.px === undefined ? null : n(w.px), w.broken ? 1 : 0, (w.ridden_L ? 1 : 0) + (w.ridden_R ? 2 : 0), sec(w.sc_L), sec(w.sc_R), n(w.brT || 0), n(w.age)])]), n(G.clock)];
  },
  ocean(d, full) {
    const t = d[2], lag = clamp(G.t - t, 0, 1), n = d[3]; // where the waves are now, not where they were when it was sent
    if (full) { waveId = n; for (const S of SPOTS) { S.waves = []; } waves = []; }
    for (const [i, L] of d[6]) for (const q of L) { let w = findWave(i, q[0]); if (!w) { if (q[0] > waveId && !full) continue; addWave(q[1], q[2], undefined, q[0]); w = findWave(i, q[0]); } this.pull(w, q, lag, full); }
    if (full || n === waveId) { SET.q = d[5].map(([a, m]) => ({ t: a - lag, m })); SET.end = d[4] - lag; } else if (n > waveId + 1) waveId = n;
    if (full) for (const S of SPOTS) inSpot(S.i, 0, () => waves.sort((a, b) => b.z - a.z));
  },
  pull(w, q, lag, full) {
    const me = R && R.w === w, z = q[1] + D.c * lag, dz = z - w.z, k = full || Math.abs(dz) > 4 ? 1 : .25; w.z += dz * k; w.amp = Math.max(w.amp, q[3]); w.dec = Math.min(w.dec, q[4]); if (q[10] !== null && !w.broken) w.px = q[10]; w.bm = Math.max(w.bm, q[9]);
    if (full) { w.age = q[16]; w.z0 = LINEUP_0 - D.spawn; } if (!me) { w.on = q[7]; w.grow = Math.max(w.grow, q[8]); w.broken = !!q[11]; w.brT = q[15]; }
    for (const [s, xb, sc, bit] of [["L", q[5], q[13], 1], ["R", q[6], q[14], 2]]) { const dir = s === "L" ? 1 : -1; if (q[12] & bit) w["ridden_" + s] = true; if (me && R.dir === dir || anyFr(f => f.ride && f.ride.w === w && f.ride.dir === dir) && !full) continue; const v = w.broken ? dir * w.S.Vp * w.on : 0, e = xb + v * lag - w["xb_" + s]; w["xb_" + s] += e * (full || Math.abs(e) > 25 ? 1 : .3); w["sc_" + s] = unsec(sc); }
    w.H = w.base * w.amp * w.dec;
  },
  /* am I in charge of the curl of the wave I ride? */
  mine(w) { return !(this.up && R && anyFr(f => f.ride && f.ride.w === w && f.ride.dir === R.dir && f.ride.t0 < (R.t0 || 0))); },
  /* where the peak comes up next to somebody who waits there: the waves take turns with everybody who sits at this break */
  peak(w, S, me) { if (!this.up) return me; const L = []; for (let i = 0; i < 4; i++) { const f = F4[i]; if (i === this.slot) { if (me) L.push(me); } else if (f.in && f.pos && !f.away && f.st === "PADDLE" && f.si === S.i && Math.abs(f.pos[2] - w.bz) < 28 && Math.abs(f.pos[0] - S.x) < S.wob + 16) L.push({ x: f.pos[0], d: f.dir }); } return L.length ? L[w.id % L.length] : me; },
  rate() { return this.up && !this.auth ? 1 + clamp(this.err * .5, -.06, .06) : 1; },
  /* 20 times a second the surfer, 6 times the sea, once a ping. In real time, also in the pause menu */
  tick(dt) {
    if (!this.on || !this.links.length) return; const now = performance.now(); for (const L of this.links) if (now - L.heard > 9000) this.down(this.run, L); if (!this.up) return; this.pT = (this.pT || 0) + dt; if (this.pT > 1) { this.pT = 0; this.st(["i", now]); } if (this.host && G.title) { this.hT = (this.hT || 0) + dt; if (this.hT > .12) { this.hT = 0; this.share(); } } if (!this.live()) return;
    this.aT = (this.aT || 0) + dt; if (this.aT > .048) { this.aT = 0; const m = FR.pack(); if (m) this.st(m); } this.wT = (this.wT || 0) + dt; if (this.auth && this.wT > .16) { this.wT = 0; this.st(this.sea([D.si, ...F4.filter(f => f.in && f.si !== undefined).map(f => f.si)])); } if (!this.auth && now - this.lastW > 2000 + 500 * this.slot) this.take();
  },
  state(d, from) {
    if (!this.live()) return; if (d[0] === "p") { if (F4[from].in) F4[from].take(d); }
    else if (d[0] === "w") { if (d[1] < this.epoch || d[1] === this.epoch && this.auth && this.slot < from) return; this.epoch = d[1]; this.auth = false; this.lastW = performance.now(); const e = d[2] + F4[from].lat() - G.t; if (Math.abs(e) > .35) { G.t += e; this.err = 0; } else this.err = lerp(this.err, e, .3); this.ocean(d); if (G.mode === "heat" && G.clock > 1 && Math.abs(d[7] - G.clock) > .4) G.clock = clamp(d[7], 0, 300); }
  },
  beside() { return this.on ? [0, 3, -3, 6][this.slot] : 0; }, // everybody starts next to the host, not in the same place
  step(dt) { if (!this.live()) return; for (const f of F4) { if (!f.in) continue; f.step(dt); if (f.pos && f.st === "PADDLE" && G.state === "PADDLE") { const x = P.x - f.x, z = P.z - f.z, d = Math.hypot(x, z) || 1; if (d < 1.7) { P.x += (x / d || .1) * (1.7 - d) * dt * 1.5; P.z += z / d * (1.7 - d) * dt * 1.5; } } } }, // nobody sits inside the other one
  init() {
    try { this.name = this.clean(localStorage.getItem("surfgame.name")); } catch (e) { } document.addEventListener("visibilitychange", () => { if (!this.on || !this.up) return; if (document.hidden) this.ev({ k: "away" }); else { this.ev({ k: "back" }); this.lastW = performance.now(); for (const L of this.links) L.heard = this.lastW; } }); addEventListener("pagehide", e => { if (!e.persisted && this.up) this.ev({ k: "bye" }); });
  }
};
const okNum = d => { const L = [d]; let n = 0; while (L.length) { const v = L.pop(); if (++n > 9000) return false; if (typeof v === "number") { if (!isFinite(v) || Math.abs(v) > 1e13) return false; } else if (v && typeof v === "object") for (const k in v) L.push(v[k]); } return true; };
const findWave = (i, id) => (i === D.si ? waves : SPOTS[i] ? SPOTS[i].waves : []).find(w => w.id === id), sec = s => s ? [MP.n3(s.x), MP.n3(s.hw), MP.n3(s.t), s.fade, s.small ? 1 : 0, s.done ? 1 : 0] : 0, unsec = a => a ? { x: a[0], hw: a[1], t: a[2], fade: a[3], small: a[4], done: a[5] } : null;
/* ---------------- the friends ----------------
   One for every place in the room, F4[0] = the host. Your own place stays empty. FR = the first one who is there, the opponent in a heat.
   buf = what has come in, by the shared clock; he is shown a little in the past (LAG) so that there is always a picture before and after */
const mkFr = slot => ({
  mp: 1, slot, in: 0, i: slot + 3, ag: .4, look: 10, av: 0, bd: "real", hs: -1, name: "", sc: [], buf: [], LAG: .13, fr: 0, spin: 0,
  enter(d) { this.out(); this.in = 1; this.name = MP.clean(d.name) || "Friend"; this.av = AVATARS[d.av] ? d.av : 0; this.bd = MYBOARDS[d.bd] ? d.bd : "real"; this.look = (HT.on ? HT.LOOK + 2 * HT.RB.length + (HT.side(1) ? AVATARS.length : 0) : 10) + this.av; this.spin = 1; this.sc = []; avLoad(AVATARS[this.av].id); first(); },
  out() { this.in = 0; this.off(); if (this.el) this.el.style.opacity = 0; first(); },
  lat() { if (MP.host) { const L = MP.links.find(q => q.slot === this.slot); return (L ? L.rtt : .06) * .5; } return MP.rtt * .5 + (this.slot ? .04 : 0); }, // the way through the host
  off() { Object.assign(this, { pos: null, M: null, pose: null, buf: [], ride: null, si: undefined, st: "", away: 0, shift: null }); for (const S of SPOTS) for (const w of S.i === D.si ? waves : S.waves) for (const k of ["npc_L", "npc_R"]) if (w[k] === this) w[k] = null; },
  pack() {
    if (!actor.board || !actor.bodyM || !actor.pose || !actor.pos) return null; const n = MP.n3, p = actor.pos, B = actor.bodyM, C = actor.board, off = m => [n(m[12] - p[0]), n(m[13] - p[1]), n(m[14] - p[2])], ax = (m, i) => [n(m[i]), n(m[i + 1]), n(m[i + 2])], rd = R && G.state === "RIDE" ? R : null, w = rd && rd.w, L = [];
    for (const k of P_KEYS) { const v = actor.pose[k]; if (v) for (let i = 0; i < 3; i++) L.push(Math.round(v[i] * 500)); else L.push(0, 0, 0); }
    const m = ["p", n(G.t), D.si, D.dir, G.state, (P.brk ? 1 : 0) + (P.loose || P.noB || P.noLeash || P.sd && P.sd.off ? 2 : 0), n(p[0]), n(p[2]), n(p[1] - seaY(p[0], p[2])), w ? [w.id, D.dir, n(p[0] - w.xb), n(p[2] - crestZ(w, p[0])), n(w.xb), n(w.on), n(w.grow), sec(w.sc), n(rd.t0 || 0), rd.prone ? 1 : 0, n(rd.v)] : 0, off(B), ax(B, 4), ax(B, 8), off(C), ax(C, 4), ax(C, 8), L]; return JSON.stringify(m).includes("null") ? null : m;
  },
  take(d) {
    if (d[16].length !== P_KEYS.length * 3 || !SPOTS[d[2]]) return; const pose = {}; P_KEYS.forEach((k, i) => pose[k] = [d[16][i * 3] / 500, d[16][i * 3 + 1] / 500, d[16][i * 3 + 2] / 500]);
    const s = { t: d[1], x: d[6], z: d[7], y: d[8], r: d[9] || null, si: d[2], bo: d[10], bY: d[11], bZ: d[12], co: d[13], cY: d[14], cZ: d[15], pose }, L = this.buf; let i = L.length; while (i && L[i - 1].t > s.t) i--; L.splice(i, 0, s); while (L.length > 30) L.shift(); if (i < L.length - 1) return;
    this.si = d[2]; this.dir = d[3] < 0 ? -1 : 1; this.st = String(d[4]); this.brkn = d[5]; const q = s.r, w = q && findWave(this.si, q[0]);
    if (w) { const o = this.ride, vx = o && o.w === w && s.t > o.t + .01 ? lerp(o.vx, clamp((q[4] - o.xb) / (s.t - o.t), -40, 40), .4) : q[1] * w.S.Vp * q[5]; this.ride = { w, dir: q[1] < 0 ? -1 : 1, xb: q[4], t: s.t, vx, on: q[5], grow: q[6], sc: q[7], t0: q[8], prone: q[9], v: q[10] }; } else this.ride = null;
  },
  /* place and direction in this sea */
  world(s) { const r = s.r, w = r && findWave(s.si, r[0]); let x = s.x, z = s.z; if (w) { x = (r[1] > 0 ? w.xb_L : w.xb_R) + r[2]; z = crestZ(w, x) + r[3]; } return [x, seaY(x, z) + s.y, z]; },
  curl(dt) { // his wave follows him
    const o = this.ride; for (const w of this.pw && (!o || this.pw !== o.w) ? [this.pw] : []) { for (const k of ["npc_L", "npc_R"]) if (w[k] === this) w[k] = null; } this.pw = o ? o.w : null; if (!o) return; const w = o.w, s = o.dir > 0 ? "L" : "R"; if (anyFr(f => f !== this && f.ride && f.ride.w === w && f.ride.dir === o.dir && f.ride.t0 < o.t0)) return; if (R && R.w === w && R.dir === o.dir && MP.mine(w)) { w["npc_" + s] = this; return; }
    w["npc_" + s] = this; w["ridden_" + s] = true; w.broken = true; w.amp = 1; w.on = Math.max(w.on, o.on); w.grow = Math.max(w.grow, o.grow); const to = o.xb + o.vx * clamp(G.t - o.t, 0, .5); w["xb_" + s] = Math.abs(to - w["xb_" + s]) > 25 ? to : damp(w["xb_" + s], to, 9, dt); if (o.sc) { const c = unsec(o.sc); c.t += clamp(G.t - o.t, 0, .3); w["sc_" + s] = c; }
  },
  step(dt) {
    this.curl(dt); const L = this.buf; if (!L.length) return; { const dry = G.t - this.LAG - this.lat() - L[L.length - 1].t; this.LAG = dry > 0 && dry < 1 ? Math.min(.38, this.LAG + dry * .25) : Math.max(.13, this.LAG - .012 * dt); } /* a bad connection: a little further in the past, so that he does not jump */ const t = G.t - this.LAG - this.lat(); let i = L.length - 1; while (i > 0 && L[i].t > t) i--; const a = L[i], b = L[Math.min(i + 1, L.length - 1)], k = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0; if (i > 3) L.splice(0, i - 3);
    const id = a.r ? a.r[0] : 0, p0 = this.pos, q0 = this.world(a), q1 = this.world(b); let p = V.lerp(q0, q1, k); if (p0 && this.kind !== undefined && this.kind !== id) this.shift = V.sub(p0, p); this.kind = id; if (this.shift) { if (V.len(this.shift) > 9) this.shift = null; else { this.shift = V.mul(this.shift, Math.exp(-5 * dt)); p = V.add(p, this.shift); } } // from the wave back to the water without a jump
    const fr = (o, Y, Z) => { const z = V.norm(V.lerp(a[Z], b[Z], k)), y0 = V.lerp(a[Y], b[Y], k), x = V.norm(V.cross(y0, z)); return M4.basis(x, V.cross(z, x), z, V.add(p, V.lerp(a[o], b[o], k))); }, z0 = this.Z; this.M = fr("bo", "bY", "bZ"); this.B = fr("co", "cY", "cZ"); const M = this.M; this.X = [M[0], M[1], M[2]]; this.Y = [M[4], M[5], M[6]]; this.Z = [M[8], M[9], M[10]]; this.pos = p; this.x = p[0]; this.z = p[2]; this.w = this.ride ? this.ride.w : null; this.pose = blendPose(a.pose, b.pose, k);
    // spray from the rail in his turns, drops from his strokes
    if (z0 && this.ride && !this.ride.prone) { const C = V.cross(z0, this.Z), om = V.dot(C, this.Y) / dt; this.om = damp(this.om || 0, om, 10, dt); const s = Math.min(1, Math.abs(this.om) / 3) * clamp(this.ride.v / 8, .3, 1.4); if (Math.hypot(p[0] - cam.eye[0], p[2] - cam.eye[2]) < 90) for (let i = 0; i < Math.floor(s * 90 * dt + Math.random()); i++) emit(i % 3 ? 1 : 0, V.mad(p, this.Z, -.6), V.add(V.mul(this.X, -Math.sign(this.om) * rnd(1, 4.5) * s), [0, rnd(.6, 3) * s, 0]), rnd(.015, .04), .7, .8); }
  },
  /* a small sign with his name, at the edge of the picture when he is somewhere else */
  tag() {
    if (!this.el) { if (!this.in) return; this.el = document.createElement("div"); this.el.className = "frn"; $("hud").append(this.el); } const e = this.el, on = MP.live() && this.in && this.pos && isPlay() && !(G.xp && !G.auto) && !cam.under; if (!on) { e.style.opacity = 0; return; } const p = this.pos, d = Math.hypot(p[0] - actor.pos[0], p[2] - actor.pos[2]), h = [p[0], p[1] + (this.st === "RIDE" || this.st === "WALK" ? 2 : 1.15), p[2]], w = VP[3] * h[0] + VP[7] * h[1] + VP[11] * h[2] + VP[15], sx = (VP[0] * h[0] + VP[4] * h[1] + VP[8] * h[2] + VP[12]) / w, sy = (VP[1] * h[0] + VP[5] * h[1] + VP[9] * h[2] + VP[13]) / w, out = w < .1 || Math.abs(sx) > .96;
    if (d < 4 && !out || UI.spw === this && G.t - UI.sp < 2.4) { e.style.opacity = 0; return; } const right = w < .1 ? (p[0] - cam.eye[0]) * cam.X[0] + (p[2] - cam.eye[2]) * cam.X[2] > 0 : sx > 0, tx = this.name + " " + Math.round(d) + " m" + (this.away ? " · away" : ""); e.textContent = out ? right ? tx + " ▶" : "◀ " + tx : tx; e.style.opacity = .9; const hw = e.offsetWidth / 2 + 10; e.style.left = clamp(out ? right ? innerWidth : 0 : (sx * .5 + .5) * innerWidth, hw, innerWidth - hw) + "px"; e.style.top = (out ? 46 : clamp(50 - sy * 50, 12, 88)) + "%";
  },
  /* far away the light body of the other surfers is enough, that saves the phone a lot of work with four of you. Not through the binoculars */
  far(L) { if (L < 45 || BUD.w > .01) return 0; if (!this.vao) this.vao = Object.assign(makeVAO(new Float32Array(BODY_MAX * 10), [3, 3, 4], gl.DYNAMIC_DRAW), { n: 0 }); this.brd = this.board().mesh; return 1; },
  board() { return MYBOARDS[this.bd] || MYBOARDS.real; },
  /* the same avatar, the same board and the same leash as on his own screen */
  draw() {
    const b = this.board(), M = this.M, B = this.B, k = AVATARS[this.av].k, nol = b.nol || this.brkn & 2; let m = b.mesh; if (this.brkn & 1) { const o = BT; BT = b; m = mkPart(true); BT = o; }
    seeThrough([B[12], 0, B[14]]); drawObj(m, m.n, B, 0, 1); seeThrough(this.pos); PANIC = this.st === "WIPE" ? 1 : 0; CUFF = nol ? 0 : 1; drawSurfer(M, this.pose, 1, this.look, k); PANIC = 0; if (!nol) drawLeash(leashHang(M, B, this.pose, k, b, this.st === "WALK", 0), 1);
  }
});
const F4 = [0, 1, 2, 3].map(mkFr), anyFr = fn => F4.some(f => f.in && fn(f)), frList = () => MP.live() && MP.up ? F4.filter(f => f.in && f.pos && f.pose) : [], names = () => { const L = F4.filter(f => f.in).map(f => f.name); return L.length > 1 ? L.slice(0, -1).join(", ") + " and " + L[L.length - 1] : L[0] || "your friends"; };
let FR = F4[0]; function first() { if (typeof F4 !== "undefined") FR = F4.find(f => f.in) || F4[0]; }
/* ---------------- talking ----------------
   Hold the finger (or the mouse) on your own surfer: a wheel opens around her. Slide to a word and let go, or let go in the middle and tap one. On the computer also the keys 1 to 6.
   The right arm goes up for a moment, unless it is up already, and the head turns to the closest friend. Near = calm, further away = louder, far = yelling. lv: 0 calm, 1 loud, 2 yelling.
   WORDS: [on the wheel, voice, arm: 0 waves, 1 fist, 2 points out to sea, 3 both hands open] */
const WORDS = [["Hi", "hi", 0], ["Set coming!", "set", 2], ["Go, go!", "go", 1], ["Sorry", "sry", 0], ["What the fuck?", "wtf", 3], ["Yeah!", "yeah", 1]];
const nearFr = () => { let b = null, m = 1e9; for (const f of F4) if (f.in && f.pos) { const d = Math.hypot(f.pos[0] - actor.pos[0], f.pos[2] - actor.pos[2]); if (d < m) { m = d; b = f; } } return b; };
const GR = {
  q: null, dist: f => f && f.pos ? Math.hypot(f.pos[0] - actor.pos[0], f.pos[2] - actor.pos[2]) : 0,
  can: () => isPlay() && !G.paused && !G.auto && !TUT.on && /^(PADDLE|WALK|RIDE|KICK)$/.test(G.state) && !P.wm && !P.under && !SAND.busy(),
  voice(g, lv, m) { const v = (m ? "pm_" : "pf_") + WORDS[g][1] + (lv ? "Y" : "C"); return g === 0 && lv > 1 ? ["y1", m ? .72 : 1, 1, "HEEEY!!!"] : [v, lv > 1 ? .95 : 1, [.5, .8, 1][lv], lv > 1 ? VOICES[v].t.toUpperCase() : VOICES[v].t]; },
  go(g) {
    if (!WORDS[g] || !this.can() || G.t - (this.t0 === undefined ? -9 : this.t0) < .9) return; const f = MP.live() && MP.up ? nearFr() : null; this.t0 = G.t; if (!f && g === 0 && G.state !== "RIDE") { this.q = { g: 0, t: 0, lv: 0, solo: 1 }; shout(); return; } /* alone: the others in the water greet back, or a chat starts */
    const r = this.dist(f), lv = !f || r < 14 ? 0 : r < 45 ? 1 : 2, m = AV.m ? 1 : 0, c = this.voice(g, lv, m); if (CHAT) byeChat(); P.yT = this.bT = G.t; this.q = { g, t: 0, lv, f }; if (f) MP.ev({ k: "gr", g, m }); else if (g === 3 && SCENE) SCENE.t += 14; UI.speak(c[3]); if (!clip(c[0], c[2], c[1]) && lv) sfx.yell(1, .9);
  },
  /* how loud he had to be for you depends on how far away he is from you */
  hear(d, f) {
    const g = clamp(d.g | 0, 0, WORDS.length - 1), r = this.dist(f), lv = r < 14 ? 0 : r < 45 ? 1 : 2, c = this.voice(g, lv, d.m ? 1 : 0); this.bT = G.t; UI.speak(c[3], f); if (HUSH) return; const v = lv > 1 ? Math.max(.20, .85 / (1 + Math.pow(r / 90, 2))) : lv ? .8 / (1 + Math.pow(r / 34, 2)) : .7 / (1 + Math.pow(r / 12, 2)), pan = panOf(f.pos), fa = clamp(r / 200, 0, .75);
    clip(c[0], v, c[1], 0, fa, pan); if (lv > 1) clip(c[0], v * .28, c[1], .33, Math.min(1, fa + .35), pan * .4); // an echo over the water
  },
  step(dt) {
    const q = this.q; if (!q) return; q.t += dt; const T = q.lv > 1 ? 2.1 : 1.5; if (q.t > T || !/^(PADDLE|WALK|RIDE|KICK)$/.test(G.state) || P.wm || P.under || R && R.air) { this.q = null; return; } let p = actor.pose; if (!p || !actor.X || busy()) return;
    const u = V.norm(toBoard([0, 1, 0])), k = ss(0, .26, q.t) * ss(T, T - .34, q.t); if (q.up === undefined) q.up = V.dot(V.sub(p.haR, p.head), u) > .12 ? 1 : 0; // the arm is up already: only the voice
    if (q.f && q.f.pos && G.state !== "RIDE") p = actor.pose = glance({ pos: actor.pos, X: actor.X, Y: actor.Y, Z: actor.Z }, p, k, V.add(q.f.pos, [0, .6, 0])); if (q.up) return;
    const a = WORDS[q.g][2], s = V.norm(p.shAx), f = V.norm(V.cross(s, u)), w = Math.sin(q.t * (q.lv > 1 ? 13 : 10)), big = q.lv > 1 ? 1 : .8, sea = V.norm(toBoard([0, .55, -1])), sh = V.mad(p.che, s, -SHO), d = a === 3 ? V.norm(V.add(V.add(V.mul(s, -.8), V.mul(u, .35)), V.mul(f, -.25))) : a === 2 ? sea : a === 1 ? V.norm(V.add(u, V.mul(s, -.18))) : V.norm(V.add(V.add(u, V.mul(s, -.30 - .34 * w * big)), V.mul(f, .12))), L = a === 3 ? .44 : a === 1 ? .44 + .08 * w : .52, hand = V.mad(sh, d, L);
    actor.pose = blendPose(p, Object.assign({}, p, { haR: hand, elR: V.norm(V.add(V.mul(s, -1), V.mul(u, -.35))), che: V.mad(p.che, u, G.state === "RIDE" ? .01 : .03), back: undefined }, a === 3 && G.state !== "RIDE" && (P.sit > .6 || G.state === "WALK") ? { haL: V.mad(V.mad(p.che, s, SHO), V.norm(V.add(V.add(V.mul(s, .8), V.mul(u, .35)), V.mul(f, -.25))), .44), elL: V.norm(V.add(s, V.mul(u, -.6))) } : {}), k);
  }
};
