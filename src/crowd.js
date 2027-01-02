"use strict";
/* crowd.js - the other surfers. How many is set on the start screen (`G.cn`). Each one sits in the line-up, paddles out, duck dives, now and then takes a wave, and gets in your way.
   st: SIT, OUT (paddle to the spot), DIVE, GO (paddle for the wave w), RIDE, WIPE */
/* roles: the first ones = the pack, waiting close together where the waves break; then the ones always on the way out, further down the line and in your way when you ride; the last few = another spot */
let PACK = 6, LANES = 6; const PACK_X = [3.6, -6, .8, -11, 8, 10.8, -2.5, 15, -14, 6, -8] /* 0 and 2, 4 and 5 sit side by side and talk */, isPack = n => n.i < PACK, isOut = n => n.i >= PACK && n.i < PACK + LANES, peakX = () => SPOTS[D.si].x, BOARDS = [{ deck: [.96, .93, .82, 1], s1: [.15, .30, .42, 1], s2: [.15, .30, .42, 1], rail: [.90, .86, .74, 1], bot: [.88, .85, .75, .8] }, { deck: [.97, .98, .98, 1], s1: [.97, .98, .98, 1], s2: [.80, .18, .16, 1], rail: [.80, .18, .16, 1], bot: [.9, .92, .93, .8] }, { deck: [.62, .82, .80, 1], s1: [.95, .95, .92, 1], s2: [.95, .95, .92, 1], rail: [.40, .64, .64, 1], bot: [.62, .82, .80, .8] }].map(mkBoard), LONGS = [{ deck: [.93, .88, .74, 1], s1: [.62, .16, .14, 1], s2: [.62, .16, .14, 1], rail: [.80, .72, .55, 1], bot: [.85, .78, .62, .8], len: 2.78, w: .285 }, { deck: [.55, .74, .78, 1], s1: [.96, .94, .88, 1], s2: [.96, .94, .88, 1], rail: [.40, .60, .65, 1], bot: [.55, .74, .78, .8], len: 2.78, w: .285 }].map(mkBoard);
/* everybody surfs his own way. c = basic crouch, base/amp/f = where on the face and how much up and down, k = how hard the turns are, o = arms */
const STYLES = [
  { c: .22, base: .50, amp: .07, f: .8, k: 2.4, arms: 0, o: { eF: -1.0, eB: -1.15, rF: .46, rB: .44 } }, // relaxed, straight down the line, arms hanging
  { long: 1, c: .15, base: .56, amp: .03, f: .6, k: 2, arms: .1, o: { eF: -.9, eB: -1.0 } }, // longboard: walks to the nose
  { c: .42, base: .47, amp: .44, f: 2.5, k: 4.6, arms: .35, o: {} }, // radical, from the bottom to the lip and back
  { c: .86, base: .42, amp: .14, f: 1.5, k: 3, arms: 0, o: { eF: -.55, eB: -.35, aB: -.9, wide: 1.12 } }, // very low, back arm behind
  { c: .30, base: .48, amp: .26, f: 1.7, k: 3.2, arms: .6, o: { eF: -.50, eB: -.62, aB: -.6, rF: .54, rB: .53 } }, // tall, arms wide
  { long: 1, five: 1, c: .15, base: .56, amp: .03, f: .6, k: 2, arms: .1, o: { eF: -.9, eB: -1.0 } }];
let crowd = []; const BEG = { ft: 2, per: 10, wind: 0, n: 4 }, crowdN = () => MENU.multi || MP.on ? 0 : G.real ? G.cnR : BEG.n; /* beginners: always the same friendly sea, only four other beginners and the coach */ /* n.ag = temper, 0 polite ... 1 never gives way */
const crowdSpot = i => SPOTS[D.si].run && i >= PACK && i % 2 ? (x => ({ x, z: bayZ(x) - rnd(3, 11) }))(BAYX + [-2, 6, -10, 13, -18, 20][(i >> 1) % 6] + rnd(-1, 1)) /* The Point: every second one of the others sits at the easy take-off in the bay */ : i < PACK ? { x: peakX() + D.dir * (PACK_X[i % 11] + rnd(-.3, .3)), z: LINEUP_Z - (i === 0 || i === 2 ? rnd(7, 7.6) : i === 4 || i === 5 ? rnd(10.5, 11) : i < 6 ? rnd(4, 14) : rnd(12, 21)) } : i < PACK + LANES ? { x: peakX() + D.dir * (26 + (i - PACK) * Math.min(108, D.end - D.dir * peakX() - 44) / Math.max(LANES, 4) + rnd(-6, 6)), z: LINEUP_Z - rnd(4, 12) } : { x: peakX() + D.dir * Math.min(162, D.end - peakX() * D.dir - 12) + D.dir * (i - PACK - LANES) * 2.5, z: LINEUP_Z - rnd(4, 12) };
const allCrowd = () => { SPOTS[D.si].crowd = crowd; return SPOTS.flatMap(s => s.crowd); };
/* most of them surf where you are, the others are spread over the bay (nobody at the closeouts) */
function seedCrowd() {
  if (HT.solo && HT.opp && crowd.includes(HT.opp)) return; // a heat: the opponent stays where he is
  allCrowd().forEach(n => { gl.deleteBuffer(n.vao.buf); gl.deleteVertexArray(n.vao.vao); }); endTalks(); talkT = 14; SCENE = CRASH = null; crowd = []; for (const s of SPOTS) { s.crowd = []; s.PACK = s.LANES = 0; } if (G.title && !G.menu || MENU.multi || MP.on) return; // with a friend you are alone in the water
  if (HT.solo) { HT.seed(); return; } if (!G.real) { seedSpot(BEG.n, true); return; }
  const all = crowdN(), me = D.si, L = SPOTS.filter(s => s.i !== me && s.v < 2).sort((a, b) => Math.abs(a.x - SPOTS[me].x) - Math.abs(b.x - SPOTS[me].x)), here = all < 5 ? all : Math.round(all * .62), n = L.map(() => 0); for (let k = 0; k < all - here; k++) n[k % L.length]++;
  seedSpot(here, true); L.forEach((s, k) => { if (n[k]) inSpot(s.i, 0, () => seedSpot(n[k], false)); });
}
/* 20 ft: everybody is on a gun */
const GUNS = [{ deck: [.96, .95, .92, 1], s1: [.12, .22, .42, 1], s2: [.12, .22, .42, 1], rail: [.12, .22, .42, 1], bot: [.92, .92, .90, .8] }, { deck: [.95, .72, .18, 1], s1: [.95, .93, .86, 1], s2: [.95, .93, .86, 1], rail: [.60, .16, .12, 1], bot: [.95, .72, .18, .8] }, { deck: [.90, .92, .90, 1], s1: [.10, .38, .32, 1], s2: [.10, .38, .32, 1], rail: [.10, .38, .32, 1], bot: [.88, .90, .88, .8] }, { deck: [.93, .90, .82, 1], s1: [.10, .10, .11, 1], s2: [.10, .10, .11, 1], rail: [.10, .10, .11, 1], bot: [.93, .90, .82, .8] }].map((b, i) => mkBoard(Object.assign(b, { len: [2.75, 2.90, 2.68, 3.05][i], w: .242, th: .078, oz: .22, sh: MYBOARDS.gun.sh })));
function seedSpot(all, home) {
  const kz = LINEUP_Z / -168; // small days: everything is closer to the beach
  const S = SPOTS[D.si], d0 = D.dir, stu = !G.real ? all : home && !S.run && SW.ft <= 6 ? studentN(all) : 0, big = SW.ft >= 20, /* over 6 ft it is too big for students, so there is no coach either */ N = all - stu; crowd = []; PACK = Math.ceil(N * (home ? .43 : .6)); LANES = Math.min(N - PACK, Math.round(N * .43));
  for (let i = 0; i < N; i++) { setDir(S.dirs[i % S.dirs.length]); const s = crowdSpot(i), out = i === 1 && N > 5 || i >= PACK && i < PACK + LANES; crowd.push({ i, dir: D.dir, look: [1, 5, 2, 6, 3, 4][i % 6], sty: big ? STYLES[[0, 3, 4][i % 3]] : STYLES[i % 6], ag: Math.random(), brd: big ? GUNS[i % 4] : STYLES[i % 6].long ? LONGS[(i / 6 | 0) + (i % 6 === 5 ? 1 : 0) & 1] : BOARDS[i % 3], home: s, x: s.x, z: S.run && out ? s.z - rnd(0, 20) : i === 1 && out ? -120 * kz : out ? Math.min(-24, (-30 - 22 * ((i * 5) % 6) - rnd(0, 15)) * kz) : s.z, st: out ? "OUT" : "SIT", psi: 0, v: 0, ph: rnd(6), sit: out ? 0 : 1, t: rnd(4), sp: rnd(1.9, 2.5), dv: -1, ld: -1, hs: -1, under: 0, fr: i, vao: Object.assign(makeVAO(new Float32Array(15000 * 10), [3, 3, 4], gl.DYNAMIC_DRAW), { n: 0 }) }); }
  stuPair = Math.random() < .6; setDir(d0); if (!G.real || stu > 1 && Math.random() < .6) { crowd.push(makeCoach()); stuPair = true; } for (let k = 0; k < stu; k++) crowd.push(makeStudent(k)); /* see student.js */
}
/* call out, with a speech bubble over his head. Returns how long it takes */
const isMan = n => !LOOKS_S[n.look].fem, tongue = n => ["en", "es", "de"][((n.i / 6 | 0) * 4 + [0, 0, 1, 0, 2, 3][n.i % 6]) % 3], next = (n, L, k) => { const i = n[k] = ((n[k] === undefined ? Math.floor(n.ag * L.length) - 1 : n[k]) + 1) % L.length; return L[i]; };
function yell(n, kind) {
  const d = n.pos ? Math.hypot(n.pos[0] - actor.pos[0], n.pos[2] - actor.pos[2]) : 99, man = isMan(n), ch = kind === "woo"; if (d > (ch || kind === "set" ? 80 : 60)) return 0; let s, own = 1; /* own = recorded with a voice that fits him */
  if (kind === "set") s = (man ? manV(n) : "sf_") + "set" + (1 + Math.floor(Math.random() * 2)); else if (man && MANS[kind]) s = manV(n) + next(n, MANS[kind].filter(q => D.dir > 0 || q !== "left"), "mn_" + kind); else if (kind === "mine" || kind === "nono") { s = next(n, kind === "mine" ? ["heymywave", "mywave", "heyhey", "mine", "hey"] : ["nono"], "miK"); own = !man; } else if (man && (kind === "angry" || kind === "hit" || kind === "pal")) s = next(n, TEMPER[tongue(n)][kind === "angry" ? "drop" : kind], kind); else if (!man && (kind === "hit" || kind === "pal")) { s = next(n, ["y1", "y4", "y5", "y3", "y6"], "yeK"); } else if (ch) s = next(n, CHEER[man ? "m" : "f"], "chK"); else { s = pickSay(kind === "hit" || kind === "pal" ? "angry" : kind); own = !man; }
  const k = (ch ? .75 : .85) / (1 + Math.pow(d / (ch ? 13 : 8), 2)); /* loud only next to you: a third at 11 m, hardly there at 30 m. Cheers carry further */ UI.speak(VOICES[s].t, n); if (!oClip(s, k, [1, .97, 1.03, .98, 1.02, .95, 1.05][n.i % 7] * (own ? 1 : .86), 0, clamp(d / 90, 0, 1), panOf(n.pos))) sfx.yell({ mine: 0, nono: 3, call: 0, angry: 3, hit: 3, pal: 3, sorry: 4, woo: 1, set: 0 }[kind], k); return VOICES[s].s;
}
/* ---------------- talking in the line-up ----------------
   two men sitting next to each other, one says something, the other one answers, until a wave comes and they have to paddle */
let TALKS = [];
const calm = n => n.pos && n.st === "SIT" && !n.w && !n.riv && !n.mad && n.ld < 0 && n.dv < 0 && n.hs < 0, setIn = n => { let T = 99; for (const w of waves) if (w.m >= .8 && !w.broken) { const t = (n.z - crestZ(w, n.x)) / D.c; if (t > -1) T = Math.min(T, t); } return T; };
function endTalk(k) { k.src && k.src.stop(); for (const n of [k.a, k.b]) n.tk2 = null; TALKS.splice(TALKS.indexOf(k), 1); }
function endTalks() { endChat(); for (const k of TALKS.slice()) endTalk(k); }
let talkT = 14; // most of the time nobody talks: a short chat, then a long pause
/* whose voice: four men, one woman. Other women sound a little different from you */
const DLG = { m: ["dlg1", "dlg2", "dlg3"], f: ["fem1", "fem2"] }, DLM = ["qA", "qB", "qC", "qD"]; // recorded conversations woman + man, woman + woman; when a man surfs: spoken line by line, one file for each of the two
/* the lines of one conversation: [clip, start, length, 1 = you] */
function chatLines(n) { const fem = !isMan(n), c = chatN++; if (!AV.m) { const L = DLG[fem ? "f" : "m"], q = L[c % L.length]; return VOICES[q].g.map(g => [q, g[0], g[1], g[2]]); }
  const q = DLM[c % DLM.length], a = q + "_pm", b = q + "_" + (fem ? "sf" : manV(n).slice(0, 2)), A = VOICES[a].g, B = VOICES[b].g, L = []; for (let i = 0; i < Math.max(A.length, B.length); i++) { if (A[i]) L.push([a, ...A[i], 1]); if (B[i]) L.push([b, ...B[i], 0]); } return L; }
/* ---------------- you talk to somebody (F next to him) ----------------
   These are recorded conversations, line by line, one after the other: three with a man, two with a woman. It stops as soon as you paddle away, he goes for a wave or a wave comes in. F again ends it too */
let CHAT = null; const ME = { me: 1, i: 0, tkA: 0, tkP: 0, get pos() { return actor.pos; }, get x() { return P.x; }, get z() { return P.z; }, get X() { return actor.X; }, get Y() { return actor.Y; }, get Z() { return actor.Z; }, get t() { return G.t; } };
const canChat = () => !HT.on && G.state === "PADDLE" && !P.wm && !P.under && !P.swim && !P.foamW && !SCENE && !busy() && P.leap < 0 && P.popT < 0 && P.cob <= 0 && !(P.pad > .5);
function chatMate() { if (!canChat() || CHAT) return null; let b = null, bd = 5.5; for (const n of crowd) { if (!calm(n) || n.sit < .9 || n.mad) continue; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < bd && setIn(n) > 2.2) { bd = d; b = n; } } return b; }
let chatN = Math.floor(Math.random() * 3);
function startChat(n) { for (const k of TALKS.slice()) endTalk(k); talkT = Math.max(talkT, 20); /* only one conversation can be heard at a time */ n.home = { x: n.x, z: n.z }; n.tk2 = ME.tk2 = CHAT = { a: n, b: ME, who: 1, gap: .05, left: 0, src: null, pd: 0, L: chatLines(n), i: 0 }; }
function endChat() { const k = CHAT; if (!k) return; k.src && k.src.stop(); k.a.tk2 = ME.tk2 = CHAT = null; }
/* somebody leaves: the word is finished first, then it is over */
/* you press BYE: the line stops, you say goodbye, the other one answers, over */
function byeChat() { const k = CHAT; if (!k || k.out) return; k.src && k.src.stop(); const n = k.a, m = myLine("bye"), o = (isMan(n) ? manV(n) : "sf_") + "bye" + (1 + Math.floor(Math.random() * 2)); k.src = null; k.L = [[m, 0, VOICES[m].s, 1, 1], [o, 0, VOICES[o].s, 0, 1]]; k.i = 0; k.left = 0; k.gap = .12; k.out = 1; }
function updateChat(dt) {
  const k = CHAT; ME.tkA = damp(ME.tkA, k && k.who && k.left > 0 ? 1 : 0, 6, dt); if (!k) return; const n = k.a, d = Math.hypot(n.x - P.x, n.z - P.z); k.pd = P.pad > .5 ? k.pd + dt : 0;
  if (!crowd.includes(n) || n.w || n.riv || n.mad || d > 9 || k.pd > .3 || SCENE || G.state !== "PADDLE" || P.wm || P.under || P.swim || P.foamW) k.bye = 1;
  const held = n.ld >= 0 || n.dv >= 0 || n.under > .2 || busy() || n.st !== "SIT" && n.st !== "OUT" || setIn(n) < 1.6; k.nc = held ? (k.nc || 0) + dt : 0; if (k.nc > 14) k.bye = 1; // a wave rolls through: they wait and go on talking afterwards
  if (!k.bye && d > 4.2 && P.pad < .2) n.home = { x: P.x + (n.x > P.x ? 2.7 : -2.7), z: P.z }; // stays next to you
  if (k.left > 0) { k.left -= dt; if (!k.who) n.tkE = 1; if (k.src) k.src.set(k.who ? .55 : .75 / (1 + Math.pow(d / 9, 2)), k.who ? 0 : panOf(n.pos), 0); if (k.left <= 0) { k.src = null; k.gap = rnd(.25, .6); } return; }
  if (k.bye) { endChat(); return; } if (held && !k.out) return;
  k.gap -= dt; if (k.gap > 0) return; if (k.i >= k.L.length) { endChat(); return; } /* one conversation, then it is over */
  const q = k.L[k.i++]; k.who = q[3]; k.src = (k.who ? talkClip : oTalk)(q[0], q[1], q[2]); k.left = q[2]; if (q[4]) UI.speak(VOICES[q[0]].t, k.who ? undefined : n); (k.who ? ME : n).tkP = Math.random() < .5 ? 1 : 0;
}
function chatPose() { if (CHAT && actor.pose && actor.X && G.state === "PADDLE") actor.pose = P.sit > .9 ? talkPose(ME, actor.pose) : glance(ME, actor.pose, .8, [CHAT.a.pos[0], CHAT.a.pos[1] + .5, CHAT.a.pos[2]]); }
function updateTalks(dt) {
  talkT -= dt; const free = n => (isPack(n) || n.stu && n.sit > .95) && calm(n) && !n.tk2;
  if (talkT <= 0 && TALKS.length < 1 && !CHAT) { talkT = 2; const L = crowd.filter(n => free(n) && setIn(n) > 10), q = m => Math.hypot(m.x - a.x, m.z - a.z); let a = null, b = null, best = 24; for (const m of L) for (const o of L) { if (m.i >= o.i || !m.stu !== !o.stu || m.stu && Math.hypot(m.x - o.x, m.z - o.z) > 4.5) continue; const v = Math.hypot(m.x - o.x, m.z - o.z) + .15 * Math.hypot(m.x - P.x, m.z - P.z); if (v < best) { best = v; a = m; b = o; } } if (b) { const used = TALKS.length ? TALKS[0].set : -1, set = used < 0 ? Math.floor(Math.random() * 2) : 1 - used, k = { a, b, set, who: 0, gap: .4, seg: [Math.floor(Math.random() * 7), Math.floor(Math.random() * 7)], src: null, left: 0, wait: 0, max: rnd(9, 20), on: 0 }; a.tk2 = b.tk2 = k; a.home = { x: a.x, z: a.z }; if (q(b) > 3.6) { b.home = { x: a.x + (b.x > a.x ? 2.8 : -2.8), z: a.z - .3 }; b.st = "OUT"; } TALKS.push(k); } } // he paddles over for a chat
  for (const k of TALKS.slice()) {
    const { a, b } = k, d = Math.hypot(a.x - b.x, a.z - b.z); if (!calm(a) || setIn(a) < 5.5 || b.w || b.riv || b.mad || b.ld >= 0 || b.dv >= 0 || b.st !== "SIT" && (b.st !== "OUT" || (k.wait += dt) > 22) || !crowd.includes(a) || k.on > k.max && k.left <= 0) { const had = k.on > 3; endTalk(k); talkT = had ? rnd(28, 60) : rnd(8, 16); continue; } if (d > 5 || b.st !== "SIT" || b.sit < 1) continue; k.on += dt;
    const sp = k.who ? b : a; if (k.left > 0) { k.left -= dt; sp.tkE = 1; if (k.src) { const e = Math.hypot(sp.x - actor.pos[0], sp.z - actor.pos[2]); k.src.set(.62 / (1 + Math.pow(e / 7.5, 2)) * (e > 45 ? 0 : 1) * (CHAT ? .3 : 1), panOf(sp.pos), clamp(e / 60, 0, 1)); } if (k.left <= 0) { k.gap = rnd(.25, .95); k.src = null; if (!k.fix && Math.random() < .8) k.who = 1 - k.who; } continue; }
    k.gap -= dt; if (k.gap <= 0) { let q, c, sp2 = sp;
      if (isMan(a) && isMan(b)) { c = "talk" + (1 + k.set * 2 + k.who); const g = VOICES[c].g; q = g[k.seg[k.who] = (k.seg[k.who] + 1) % g.length]; }
      else { const L = DLG[isMan(a) || isMan(b) ? "m" : "f"]; c = L[k.seg[0] % L.length]; const g = VOICES[c].g; k.li = k.li || 0; if (k.li >= g.length) { k.li = 0; k.seg[0]++; k.gap = rnd(2, 5); continue; } q = g[k.li++]; const one = isMan(a) ? b : a; sp2 = q[2] ? one : one === a ? b : a; k.who = sp2 === b ? 1 : 0; k.fix = 1; }
      k.src = oTalk(c, q[0], q[1]); k.left = q[1]; sp2.tkP = Math.random() < .5; }
  }
}
/* looks at the other one and talks with one hand */
function talkPose(n, pose) {
  const k = n.tk2, o = k.a === n ? k.b : k.a, e = n.tkA = n.tkA || 0, t = n.t * 3.1 + n.i, C = pose.che, up = [n.X[1], n.Y[1], n.Z[1]], big = k === CHAT ? 1.35 : 1, g = Math.sin(t * .37 + n.i), sd = n.tkP ? 1 : -1; // one hand explains, now and then both open up; a nod with the words
  const at = (s, q, h) => V.add(C, V.add([s * (.27 + .09 * big * Math.sin(t + q)), 0, .32 + .08 * big * Math.sin(t * 1.7 + q)], V.mul(up, h + .13 * big * Math.sin(t * 1.3 + q)))), two = k === CHAT ? ss(.1, .6, g) : 0, q = Object.assign({}, pose), oth = sd > 0 ? "R" : "L";
  q[sd > 0 ? "haL" : "haR"] = at(sd, 0, -.06); q[sd > 0 ? "elL" : "elR"] = [sd, -.8, -.3]; if (two > 0) { q["ha" + oth] = V.lerp(pose["ha" + oth], at(-sd, 1.9, -.10), two); q["el" + oth] = [-sd, -.8, -.3]; }
  return glance(n, blendPose(pose, q, ss(0, 1, e)), .85, [o.pos[0], o.pos[1] + .55 + .07 * Math.sin(n.t * 2.3) * (1 - e) + .05 * e * Math.sin(n.t * 5.1), o.pos[2]]);
}
/* arms up for a good ride: both when sitting, one when lying on the board */
function cheerPose(n, pose) { const k = ss(0, .35, n.chr) * ss(0, .3, 2.3 - n.chr), t = n.t * 8, C = pose.che, up = [n.X[1], n.Y[1], n.Z[1]], h = (s, q) => V.add(C, V.add([s * (.24 + .05 * Math.sin(t + q)), 0, .06], V.mul(up, .60 + .05 * Math.sin(t * 1.3 + q)))), q = Object.assign({}, pose, { haR: h(-1, 0), elR: [-1, .1, .1] }, n.sit > .5 ? { haL: h(1, 1.4), elL: [1, .1, .1] } : {}); return glance(n, blendPose(pose, q, k), k, n.chAt ? n.chAt() : undefined); }
/* who takes this set wave? The peak forms near the group and he has to paddle over to it */
function chooseTaker(w) {
  if (HT.solo) { HT.choose(w); return; }
  w.ask = 1; if (w.F && w.kd !== D.dir && (w.kd || Math.random() < .6)) return; /* they can read it, too: nobody goes the wrong way, only a few try a closeout */ const wait = G.state === "PADDLE" && P.lineup && D.si === PSI && D.dir === PD; seedCrowd.k = (seedCrowd.k || 0) + 1; const c = crowd.filter(n => n.st === "SIT" && isPack(n) && n.dir === D.dir && !n.w && !n.mad && !(CHAT && CHAT.a === n) && Math.abs(n.x - P.x) > 2.5); if (!c.length) return; const near = x => c.filter(q => !q.w && !q.mad && Math.abs(q.x - x) < 42).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0], join = q => { q.w = w; q.two = 1; q.said = 0; };
  const battle = (x, first) => { const more = clamp(.22 + .075 * PACK, .3, .85), third = clamp((PACK - 3) * .10, 0, .55); let r = first; for (const k of [more, third]) { if (Math.random() > k) break; const q = near(x + D.dir * (r + 1) * 3); if (!q) break; join(q); q.rk = ++r; } if (r === first) { const q = near(x + D.dir * 10); if (q && Math.random() < .5) { join(q); q.rk = r + 1; q.nope = 1; } } }; // two or three paddle for the same wave; or one more just tries and pulls back
  if (wait ? seedCrowd.k % 3 !== 0 : Math.random() < .25) { if (wait && Math.random() < .5) battle(P.x, 0); return; } // your wave, but others next to you may go for it as well
  const n = c[Math.floor(Math.random() * c.length)]; w.tk = n; n.w = w; n.two = 0; n.rk = 0; n.said = 0; if (w.px === undefined) w.px = peakX() + rnd(-1, 1) * SPOTS[D.si].wob; if (wait && Math.abs(w.px + D.dir * 7.5 - P.x) < 3.5) w.px += D.dir * (D.dir * (w.px + D.dir * 7.5 - P.x) > 0 ? 4 : -4);
  battle(w.px + D.dir * 7.5, 0);
}
/* two or three paddle for the same wave. The one closest to the lip has it and shouts, the others hear it: most of them brake, a few hot-headed ones go anyway (see squabble).
   You count too: if you are the deepest you can shout with F, if somebody is deeper than you he shouts at you */
const mePaddles = w => G.state === "PADDLE" && !P.wm && !P.under && !P.swim && !P.foamW && Math.cos(P.psi) < -.5 && P.pad > .4 && P.next && P.next.w === w && P.next.T < 4;
function contest(w, dt) {
  if (HT.solo || w.broken || w.ridden) return; const L = crowd.filter(n => n.dir === D.dir && (n.w === w && n.st === "GO" || n.stu && n.want === w && n.st === "GO")), me = D.si === PSI && D.dir === PD && mePaddles(w); if (L.length + (me ? 1 : 0) < 2) return; L.sort((a, b) => D.dir * (a.x - b.x)); const inn = L[0], I = me && D.dir * (P.x - inn.x) < 0; const T = (inn.z - crestZ(w, inn.x)) / D.c; w.fight = 1; if (I || inn.stu) return;
  if (!w.call1 && T < 3.1) { w.call1 = G.t; yell(inn, "mine"); inn.gl = 1.2; if (w.tk !== inn) { if (w.tk) w.tk.two = 1; w.tk = inn; inn.two = 0; } for (const q of L) if (q !== inn) hearsCall(q, inn); }
  else if (w.call1 && !w.call2 && G.t - w.call1 > 1.5 && T > .3 && (L.some(q => q !== inn && !q.pbT) || me) && Math.random() < dt * 2) { w.call2 = 1; yell(inn, "mine"); }
}
/* he looks over, then decides. n.pbT = seconds until he brakes */
function hearsCall(q, by) { if (q.stu) { q.scare = 1; return; } if (q.pbT || q.st !== "GO") return; q.gl = 1.3; q.by = by; if (q.nope || Math.random() > .55 * ss(.45, .9, q.ag)) q.pbT = rnd(.45, 1.0); }
/* sits back on the tail, nose out of the water, and lets the wave roll through under him */
function pullBack(n) { dropTk(n); n.riv = null; n.pbT = 0; n.nope = 0; n.st = "PULL"; n.t = 0; sfx.splash(.15 * ss(40, 8, Math.hypot(n.x - actor.pos[0], n.z - actor.pos[2]))); if (Math.random() < .2) setTimeout(() => { if (crowd.includes(n)) yell(n, "sorry"); }, 900); }
const mates = n => crowd.filter(q => q !== n && q.st === "RIDE" && q.w === n.w && q.dir === n.dir);
const dropTk = n => { const w = n.w; if (w && w.tk === n) w.tk = null; if (w && w.npc === n) w.npc = mates(n).sort((a, b) => D.dir * (a.x - b.x))[0] || null; n.w = null; n.two = 0; n.rk = 0; n.ev = null; };
const ahead = n => D.dir * (n.x - (R ? R.x : P.x)); // metres in front of you along the wave, negative = deeper than you
/* you said hello: the nearest one who has time looks round and answers */
function crowdGreets() { const n = crowd.filter(n => n.pos && n.under < .3 && (n.st === "SIT" || n.st === "OUT") && !n.w && !n.mad && !n.tk2 && !n.coach && Math.hypot(n.x - P.x, n.z - P.z) < 20).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; if (!n) return; n.gl = 1.6; setTimeout(() => { if (!crowd.includes(n) || n.w || n.under > .3 || G.paused || G.title || CHAT || headUnder()) return; const s = (isMan(n) ? manV(n) : "sf_") + "hi" + (1 + Math.floor(Math.random() * 2)), d = Math.hypot(n.x - actor.pos[0], n.z - actor.pos[2]); UI.speak(VOICES[s].t, n); oClip(s, .8 / (1 + Math.pow(d / 9, 2)), 1, 0, clamp(d / 90, 0, 1), panOf(n.pos)); }, 1250); }
/* you have shouted. Only somebody in front of you while you are surfing takes it seriously, and some need to hear it twice. While you just sit nobody cares; when you paddle for the same wave closer to the lip, most of them brake */
function crowdHears() {
  if (!R) { const n = crowd.filter(n => n.pos && n.under < .3 && Math.hypot(n.x - P.x, n.z - P.z) < 16 && !n.mad).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; if (P.next && mePaddles(P.next.w)) { let any = 0; for (const q of crowd) if ((q.w === P.next.w || q.stu && q.want === P.next.w) && q.st === "GO" && q.dir === D.dir && D.dir * (q.x - P.x) > 0 && Math.abs(q.x - P.x) < 30) { any = 1; hearsCall(q, { pos: actor.pos }); } if (any) return; } if (n) { n.gl = 1.6; if (P.next && mePaddles(P.next.w) && n.w && Math.random() < .6) setTimeout(() => yell(n, "angry"), 1000); } return; } // looks round at most
  for (const n of crowd) { if (n.w !== R.w || n.dir !== D.dir || n.hs >= 0 || !n.pos) continue; const a = ahead(n); if (Math.abs(a) > 45) continue; if (a <= 0) { setTimeout(() => yell(n, "angry"), 900); continue; } if (n.need === undefined) n.need = n.ag > .55 ? 2 : 1; n.heard = (n.heard || 0) + 1; if (n.heard >= n.need) n.hs = 0; else n.gl = 1.4; }
}
/* two or three on one wave. The deepest one has priority and shouts at the others. The polite ones leave, the hot-headed ones shout back and stay.
   Then the deeper one gives up first: straight down and off the board in front of the white water, or out over the back. Very seldom nobody gives way and they collide */
function squabble(n, M, front, rk, dt) {
  n.gap = 1; if (n.t < .8) return; const w = n.w;
  if (rk === 0 && front.length && !n.out && !n.ev) {
    n.row += dt; n.yn -= dt; if (n.yn <= 0) { n.yn = rnd(3.2, 5); yell(n, n.row < 3 ? "mine" : "angry"); for (const q of front) { if (q.hs >= 0 || q.out || q.ev) continue; q.told = (q.told || 0) + 1; const e = q.ag < .6 ? 1 : q.ag < .85 ? 2 : 99; if (q.told >= e) { q.hs = 0; q.by = n; } else if (Math.random() < .3) setTimeout(() => { if (q.st === "RIDE") { q.by = n; q.gl = 1; yell(q, "angry"); } }, 700); } }
    const st = front.filter(q => q.hs < 0 && !q.out && !q.ev); if (st.length && n.row > 3 + 2.5 * n.ag) { const r = Math.random(); if (r < .07 && Math.abs(st[0].x - n.x) < 14) { n.ev = "crash"; n.evT = 0; n.vs = st[0]; } else if (r < .60) { n.ev = "wash"; n.evT = 0; } else n.out = 1; }
  }
  for (const q of M) {
    const dx = D.dir * (q.x - n.x), d = Math.hypot(q.pos[0] - n.pos[0], q.pos[1] - n.pos[1], q.pos[2] - n.pos[2]);
    if (n.ev === "crash" && n.vs === q || q.ev === "crash" && q.vs === n) { if (d < 1.15) { const W2 = w; for (const m of [n, q]) { m.w = W2; fallOff(m); } setTimeout(() => { if (crowd.includes(n)) yell(n, "hit"); }, 3600); setTimeout(() => { if (crowd.includes(q)) yell(q, "hit"); }, 5600); return; } continue; }
    if (dx > 0 && dx < 3.6) n.gap = Math.min(n.gap, lerp(.62, 1, ss(1.2, 3.6, dx))); else if (dx < 0 && dx > -2.6) n.gap = Math.max(n.gap, 1.14); // the one behind brakes, the one in front speeds up
    if (d < 1.5 && dx > 0 && q.ev !== "wash") { jumpOff(n); return; } // too close: rather off the board than into him
  }
  if (n.ev === "crash" && ((n.evT += dt) > 2.5 || !M.includes(n.vs))) n.ev = null;
  if (n.ev === "wash") { n.evT += dt; if (n.m < .10 || n.evT > 1.5) jumpOff(n); }
}
/* steers above or below whoever is close in front: another rider, somebody paddling out, or you */
function dodge(n, w, c, M, tm) {
  n.av = 0; if (n.ev === "crash") return n.vs.m; if (n.ev === "wash") return tm; let best = 99, qm = 0; const see = (x, m, far) => { const a = D.dir * (x - n.x); if (a > -1.2 && a < far && Math.abs(a) < best && m > -.45 && m < 1.25) { best = Math.abs(a); qm = m; } }, fm = (x, z) => 1 - (z - crestZ(w, x)) / Math.max(1, faceW(section(w, x)));
  for (const q of M) see(q.x, q.m, 4.5); for (const q of crowd) if (q.st !== "RIDE" && q.st !== "WIPE" && q.under < .45 && q.pos) see(q.x, fm(q.x, q.z), 13); if (G.state === "PADDLE" && !P.under) see(P.x, fm(P.x, P.z), 13);
  if (best > 90) return tm; n.av = 1; const up = Math.abs(n.m - qm) > .12 ? n.m > qm : qm < .45; return clamp(up ? Math.max(tm, qm + .42) : Math.min(tm, qm - .42), .04, .88);
}
const fallOff = n => { n.lipF = 0;  n.st = "WIPE"; n.t = 0; n.off = 0; n.out = 0; n.hs = -1; n.told = 0; dropTk(n); };
/* feet first into the water, the board runs on without him */
function jumpOff(n) { const p = n.pos.slice(), z = n.Z.slice(); fallOff(n); n.off = 1; n.p0 = p; n.f0 = V.norm([z[0], 0, z[2]]); }
/* only the head turns towards you */
function glance(n, pose, k = 1, at = [actor.pos[0], actor.pos[1] + .5, actor.pos[2]]) { const d = V.norm(V.sub(at, n.pos)), l = [V.dot(d, n.X), V.dot(d, n.Y), V.dot(d, n.Z)]; if (l[2] < -.3) l[2] = -.3; return Object.assign({}, pose, { look: V.norm(V.lerp(pose.look, l, .85 * k)) }); }
/* ---------------- trouble after a collision ----------------
   he comes over, friends paddle in, everybody shouts and waves until the next wave breaks it up */
let SCENE = null;
/* the people around you who saw it: two recordings of shouting in the background, [clip, start]. After the crash, as soon as everybody is back on the board, and again now and then during the quarrel. Returns the length */
const YELLS = [[["y1", 0], ["y2", 2.45], ["y3", 3.3]], [["y4", 0], ["y5", 1.45], ["y6", 3.75], ["y7", 5.28]]]; let yellN = 0;
function crashYell(n, at = 0, vol = 1) {
  const L = crowd.filter(m => m !== n && m.pos && m.st !== "WIPE" && m.st !== "RIDE" && m.under < .45 && !(SCENE && SCENE.t > 1 && SCENE.who.includes(m)) && Math.hypot(m.x - actor.pos[0], m.z - actor.pos[2]) < 90).sort((a, b) => Math.hypot(a.x - actor.pos[0], a.z - actor.pos[2]) - Math.hypot(b.x - actor.pos[0], b.z - actor.pos[2])); if (!L.length) return 0;
  const seq = YELLS[yellN++ % 2]; seq.forEach(([c, t], i) => { const m = L[i % Math.min(L.length, 2)], d = Math.hypot(m.x - actor.pos[0], m.z - actor.pos[2]); oClip(c, vol * lerp(.62, .22, ss(5, 80, d)), [1, .94][i % Math.min(L.length, 2)], at + t, clamp(d / 110, 0, .7), panOf(m.pos)); m.gl = Math.max(m.gl || 0, at + t + 2.5); });
  UI.speak(VOICES[seq[0][0]].t, L[0]); return seq[seq.length - 1][1] + VOICES[seq[seq.length - 1][0]].s;
}
function startScene(n) { const q = m => Math.hypot(m.x - n.x, m.z - n.z), fr = crowd.filter(m => m !== n && !m.stu && (m.st === "SIT" || m.st === "OUT") && !m.w && q(m) < 75).sort((a, b) => q(a) - q(b)).slice(0, 2 + Math.floor(Math.random() * 2)); SCENE = { t: 0, next: 4.2, who: [n, ...fr] }; SCENE.who.forEach((m, i) => { m.mad = 1; m.slot = [0, 2.0, -2.0, 3.1][i] + rnd(-.2, .2); m.gest = rnd(6); m.fury = i ? .75 : 1; }); }
function endScene() { if (!SCENE) return; for (const m of SCENE.who) { m.mad = 0; if (m.st === "SIT") m.st = "OUT"; } SCENE = null; }
/* nobody shouts while somebody is still under water: everything waits until you and the one you hit are up and back on the boards */
let CRASH = null;
function updateCrash(dt) {
  const c = CRASH; if (!c) return; c.t += dt; if (c.t > 75 || G.state === "RIDE" || G.state === "WALK" || !crowd.includes(c.n)) { CRASH = null; return; }
  if (SCENE) { SCENE.t = Math.min(SCENE.t, 6); SCENE.next = Math.max(SCENE.next, .5); SCENE.bg = undefined; }
  const me = G.state === "PADDLE" && !P.wm && !P.under && !P.swim && !busy() && P.held <= 0 && P.push <= 0, he = !["WIPE", "DITCH", "WATER", "MOUNT", "FLY", "TIP"].includes(c.n.st) && !(c.n.under > .3); if (!me) { c.r = c.w = 0; return; } c.w += dt; c.r = he ? c.r + dt : 0;
  if (c.r > .6 || c.w > 14) { CRASH = null; const l = crashYell(c.n); if (SCENE) SCENE.next = l + .5; }
}
function updateScene(dt) {
  const s = SCENE; if (!s) return; s.t += dt; if (G.state === "RIDE" || G.state === "WALK" || s.t > 45 || !crowd.includes(s.who[0])) { endScene(); return; }
  if (s.t < 7) for (const m of s.who) m.brk = 0; // the wave you both fell off has to pass first
  for (const m of s.who.slice()) if (m.brk) { m.mad = 0; m.brk = 0; if (m.st === "SIT") m.st = "OUT"; s.who.splice(s.who.indexOf(m), 1); } if (!s.who.length) { SCENE = null; return; } // a wave is coming: back to work
  s.next -= dt; s.bg = (s.bg === undefined ? 11 : s.bg) - dt; if (s.bg <= 0 && !CRASH && !P.wm && !P.under && !P.swim && s.next < .4) { s.bg = rnd(13, 20); const len = crashYell(null, 0, .8); if (len) s.next = Math.max(s.next, len * .55); } if (s.next <= 0 && !CRASH && !P.wm && !P.under && !P.swim) { const l = s.who.filter(m => m.pos && m.st !== "WIPE" && Math.hypot(m.x - P.x, m.z - P.z) < 14); if (l.length) { const nx = l.filter(q => q !== s.last), pool = nx.length ? nx : l, m = pool.includes(s.who[0]) && Math.random() < .6 ? s.who[0] : pool[Math.floor(Math.random() * pool.length)], len = yell(m, m === s.who[0] ? "hit" : "pal") || 1; m.burst = len + .3; s.last = m; s.next = len + rnd(.35, 1.3); /* one after the other */ for (const o of crowd) if (!o.mad && calm(o) && Math.hypot(o.x - P.x, o.z - P.z) < 45) o.gl = Math.max(o.gl || 0, rnd(1.5, 4)); /* everybody else looks over */ } else s.next = .5; }
}
/* arms thrown up, pointing, palms turned out: a different mix for everyone, stronger while he shouts */
function madPose(n, pose) {
  const k = clamp(.35 + (n.burst > 0 ? .65 : 0), 0, 1) * n.fury, t = n.t * 5.2 + n.gest, a = Math.sin(t), b = Math.sin(t * .63 + 1), pt = Math.sin(n.t * .9 + n.gest) > 0, C = pose.che, up = [n.X[1], n.Y[1], n.Z[1]], add = (x, y, z) => V.add(C, V.add([x, 0, z], V.mul(up, y)));
  const q = Object.assign({}, pose, pt ? { haR: add(-.16 + .05 * a, .02 + .13 * a, .52), haL: add(.44, -.10 + .16 * b, .22) } : { haR: add(-.42, .20 + .20 * a, .20), haL: add(.42, .20 + .20 * Math.sin(t + .5), .20) }, { elL: [1, -.6, -.3], elR: [-1, -.6, -.3], che: V.add(C, [0, 0, .04 * a * k]) }); return blendPose(pose, q, k);
}
/* somebody close enough saw that: one or two of them throw their arms up and shout. who = the rider, nobody given = you */
let cheerT = 0;
function crowdCheers(who = null, far = 48) {
  if (G.t < cheerT || G.auto) return; const p = () => who ? who.pos : actor.pos, q = n => Math.hypot(n.pos[0] - p()[0], n.pos[2] - p()[2]), L = crowd.filter(n => n !== who && n.pos && (n.st === "SIT" || n.st === "OUT") && !n.mad && !n.w && n.ld < 0 && n.dv < 0 && n.under < .3 && q(n) < far).sort((a, b) => q(a) - q(b)).slice(0, Math.random() < .4 ? 2 : 1);
  if (!L.length) return; cheerT = G.t + (who ? 30 : 16); L.forEach((n, i) => setTimeout(() => { if (!crowd.includes(n) || n.under > .3 || n.dv >= 0) return; n.chr = 2.3; n.chAt = () => [p()[0], p()[1] + .8, p()[2]]; yell(n, "woo"); }, 300 + 900 * i));
}
/* a ride goes past somebody who sits or paddles out */
function passCheers() {
  if (R && !R.air && !R.prone && R.t > 2.5 && !R.seen) { if (crowd.some(n => n.pos && !n.w && ahead(n) < -1 && ahead(n) > -16 && Math.abs(n.pos[2] - actor.pos[2]) < 16)) { R.seen = 1; if (Math.random() < .35) crowdCheers(null, 24); } }
  for (const n of crowd) if (n.st === "RIDE" && n.t > 2.5 && !n.seen && n.hs < 0 && !n.ev && crowd.some(m => m !== n && m.pos && !m.w && (m.st === "SIT" || m.st === "OUT") && Math.hypot(m.x - n.x, m.z - n.z) < 18)) { n.seen = 1; if (Math.random() < .2) crowdCheers(n, 26); }
}
/* turned head and raised back hand, seen from his own body */
function sorryPose(n, pose, at) { const k = ss(.25, .6, n.hs) * ss(2.7, 2.2, n.hs); if (k <= 0) return pose; const d = V.norm(V.sub(at, n.pos)), l = [V.dot(d, n.X), V.dot(d, n.Y), V.dot(d, n.Z)], up = [n.X[1], n.Y[1], n.Z[1]], b = V.norm(V.sub(pose.haR, pose.che)), t = Object.assign({}, pose, { look: V.norm(V.lerp(pose.look, l, .8)), haR: V.add(V.add(pose.che, V.mul(up, .52)), V.mul(b, .16 + .03 * Math.sin(n.t * 9))), elR: V.add(V.mul(up, -1), V.mul(b, .6)) }); return blendPose(pose, t, k); }
let PSI = 0, PD = 1; // where you are and which way you would go
function crowdStep(dt) {
  eachDir(() => { for (const w of waves) if (w.m > .8 && !w.ask && !w.broken && crestZ(w, peakX()) > LINEUP_Z - 135) chooseTaker(w); for (const w of waves) if (w.m > .8 && !w.broken) contest(w, dt); });
  SUP = superset(); if (SUP && SUP.T < SUPT - 1 && D.si === PSI && !(G.t - (SET.yT || -99) < 70 && G.t >= SET.yT) && isPlay()) { SET.yT = G.t; const n = crowd.filter(n => n.pos && !n.stu && n.under < .3 && (n.st === "SIT" || n.st === "OUT") && Math.hypot(n.x - P.x, n.z - P.z) < 70).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; if (n) yell(n, "set"); } // the first one who sees it shouts "Outside!"
  const d0 = D.dir; for (const n of crowd) { setDir(n.dir); n.t += dt; if (n.st === "BEACH") HT.runner(n, dt); else if (n.stu) { updateStudent(n, dt); if (n.hear) { const o = n.hear; n.hear = null; if (n.st === "SIT" && n.sit > .9 && o.pos && n.pose && n.X) n.pose = glance(n, n.pose, .95, [o.pos[0], o.pos[1] + .6 + .10 * Math.max(0, Math.sin(n.t * 1.1 + n.i)) * Math.sin(n.t * 7), o.pos[2]]); } } else if (n.st === "RIDE") crowdRide(n, dt); else if (n.st === "WIPE") crowdWipe(n, dt); else { crowdPaddle(n, dt); if (n.coach) updateCoach(n, dt); } } setDir(d0);
}
function updateCrowd(dt) {
  PSI = D.si; PD = D.dir; for (const s of SPOTS) if (s.i !== PSI && s.crowd.length) { s.hd = (s.hd || 0) + dt; if ((++s.hn || (s.hn = s.i)) % 3 === 0) { const h = s.hd; s.hd = 0; inSpot(s.i, 0, () => crowdStep(h)); } } // far away: a third of the steps is enough
 
  if (!crowd.length) { SCENE = CRASH = null; return; } updateCrash(dt); updateScene(dt); updateTalks(dt); updateChat(dt); passCheers(); crowdStep(dt);
  for (let i = 0; i < crowd.length; i++) for (let j = 0; j < i; j++) { const a = crowd[i], b = crowd[j]; if (a.st === "RIDE" || b.st === "RIDE" || a.st === "WIPE" || b.st === "WIPE" || a.stu && a.st !== "SIT" && a.st !== "OUT" || b.stu && b.st !== "SIT" && b.st !== "OUT") continue; const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz) || 1; if (d < 2.6) { const k = (2.6 - d) / d * .5 * Math.min(1, dt * 4); a.x += dx * k; a.z += dz * k; b.x -= dx * k; b.z -= dz * k; } }
  // the ones paddling out: once outside and out of sight they start again from the beach side, so there is always somebody on the way
  for (const n of crowd) { if (!isOut(n) || n.mad) continue; n.gz = undefined; if (!R) n.late = undefined; else if (n.late === undefined) n.late = Math.random() < .45; if (R && !R.air) { const a = ahead(n); if (a > 5 && a < 125) n.gz = crestZ(R.w, n.x) + D.c * a / Math.max(4.5, D.Vp) + 3.5; } // on your line when you come down the wave
    if (n.st === "SIT" && n.t > 6 && n.pos) { const d = V.sub(n.pos, cam.eye), L = V.len(d); if (L > 130 || -V.dot(d, cam.Z) < L * .35) { setDir(n.dir); const h = crowdSpot(n.i); setDir(PD); n.home = h; n.x = h.x; n.z = Math.min(-rnd(22, 85), coast(h.x) - 16); n.st = "OUT"; n.sit = 0; n.psi = 0; n.v = 1; } } }
  // you ride into somebody
  if (G.state === "RIDE" && !R.air) for (const n of crowd) { if (n.st === "WIPE" || n.under > .45 || !n.pos || R.t < 1.2) continue; const d = V.sub(n.pos, actor.pos); if (Math.hypot(d[0], d[1] * .8, d[2]) < .95) { const same = n.w === R.w && n.dir === D.dir, dp = ahead(n) < 0; if (n.ht) { const k = HT.crash(n); fallOff(n); damage(4, .25); wipe("Collision", k ? "Not your fault" : "Your fault"); return; } if (n.stu) studentHit(n); else { fallOff(n); endScene(); startScene(n); } CRASH = { n, t: 0, r: 0, w: 0 }; damage(4, clamp(.12 + .035 * R.v, .15, .5)); wipe("Collision", same && dp ? "He had priority" : same ? "Shout with F when somebody is in front of you" : "Steer around the others"); return; } }
}
/* turning on the spot like a real surfer: he sits back on the tail, the nose comes up out of the water and the board spins slowly round, then he lies down again. Small corrections are made lying down, slower still */
function turnNpc(n, tx, busy, dt) {
  const e = wrapPi(tx - n.psi), E = Math.abs(e); if (busy) { n.om = 0; n.pvt = 0; n.piv = damp(n.piv || 0, 0, 7, dt); return; } if (!n.pvt && E > .8) n.pvt = 1; else if (n.pvt && E < .16) n.pvt = 0;
  n.piv = damp(n.piv || 0, n.pvt ? 1 : 0, n.pvt ? 3.4 : 3, dt); const m = n.pvt ? (n.mad ? 1.8 : 1.4) * ss(.2, .75, n.piv) : .5; n.om = damp(n.om || 0, clamp(e * 1.7, -m, m), 4.5, dt); n.psi = wrapPi(n.psi + n.om * dt);
}
let SUP = null;
/* white water reaches another surfer: the same rules as for you (game.js, "foam reaches the surfer"). Small foam: a good duck dive gets under it. A lip that lands on him or the white water of a big wave: no dive helps, he is torn off and washed in */
function foamHits(n) {
  if (G.ww || G.auto) return false;
  for (const w of waves) {
    if (w === n.w || n.fw === w || !w.broken) continue; const c = section(w, n.x); if (c.b < .25 && c.a < .6) continue; const s = n.z - foamFront(w, n.x); if (s > .15 || s < -2.5) continue; n.fw = w;
    const fh = boreH(c.H, c.q) * Math.max(c.b, c.a * .9), kick = foamKick(fh, n.z), dep = n.dv >= 0 ? diveKey(n.dv, n.q).depth * (GUNS.includes(n.brd) || n.sty && n.sty.long ? .35 : 1) : 0, need = clamp(.30 + .42 * fh, .32, 1.25), big = fh * Math.sqrt(D.pow) * lerp(.55, 1, ss(-45, -115, n.z - coast(n.x))) * clamp(need / Math.max(dep, .3), .6, 1.1);
    const impact = w.brT < 2.7 && w.H > 1.15 && n.z > w.bz && (w.H > 2.8 || dep < need || Math.random() < .4), torn = impact || (dep >= need ? Math.random() < ss(.55, 1.0, big) : kick > .55); if (!torn) { if (dep < need) { n.z += .8 * kick; n.v *= .3; } continue; }
    dropTk(n); n.st = "WIPE"; n.t = 0; n.off = 0; n.lipF = 0; n.ws = clamp(kick, .3, 1.3); n.dv = n.ld = -1; n.sit = 0; n.ko = 1; return true;
  }
  return false;
}
function crowdPaddle(n, dt) {
  // next danger: white water, or a steep wave about to break here
  let T = 99; for (const w of waves) { const c = section(w, n.x), s = n.z - .9 - crestZ(w, n.x); if (w === n.w || c.H < .45) continue; const f = c.b > .4 || c.a > .5 ? s - (foamFront(w, n.x) - crestZ(w, n.x)) : c.st > .6 ? s : 99; if (f > -.6) T = Math.min(T, f / (D.c + n.v)); }
  if (foamHits(n)) return;
  if (n.gl > 0) n.gl -= dt; if (n.burst > 0) n.burst -= dt; if (n.chr > 0) n.chr -= dt; n.tkA = damp(n.tkA || 0, n.tkE && n.tk2 ? 1 : 0, 6, dt); n.tkE = 0; if (n.mad && T < 4.5 && n.st !== "WIPE") n.brk = 1;
  const tk = n.w; if (n.hs >= 0) { n.hs += dt; if (n.hs > .7 && n.w) { yell(n, "sorry"); dropTk(n); n.riv = null; if (n.st === "GO") n.st = "OUT"; } if (n.hs > 2.8) n.hs = -1; }
  if (tk && !(tk.tk === n || n.two)) { dropTk(n); if (n.st === "GO") n.st = "OUT"; }
  if (n.w && n.st !== "GO") { const s = n.z - crestZ(n.w, n.x); if (s / D.c < 6.8) { n.st = "GO"; n.t = 0; } }
  // a set is coming: the one who wants it moves sideways to the peak, some paddle further out of the impact zone, the others hold their spot and duck dive
  let set = null, Ts = 99; for (const w of waves) { if (w.m < .8 || w.broken || w.ridden) continue; const t = (n.z - crestZ(w, n.x)) / D.c; if (t > -1 && t < 22 && t < Ts) { Ts = t; set = w; } } const riv = n.riv && !n.riv.broken && n.riv.tk && (n.z - crestZ(n.riv, n.x)) / D.c > 2.6 ? n.riv : null; if (n.riv && !riv) n.riv = null;
  const mine = n.w || riv || n.mad, goal = n.mad ? { x: P.x + 3.3 * Math.sin(P.psi * 0 + n.slot + .4), z: P.z - 3.3 * Math.cos(n.slot + .4) } : mine ? { x: (mine.tk ? mine.px : P.x - D.dir * 7.5) + D.dir * (riv ? 11.5 : 7.2 + 2.7 * (n.rk || 0)), z: Math.min(n.home.z, mine.bz - 9) } : SUP && SUP.T < SUPT - (n.i % 4) * 1.5 ? { x: n.home.x + (n.i % 2 ? n.dir * 16 : 0) /* every second one diagonally, away from the curl */, z: n.home.z + SUP.d - 7 - (n.i % 3) * 3, up: 1 } /* a superset: everybody paddles out to get over it */ : set && n.i % 2 === 0 && !n.tk2 ? { x: n.home.x, z: n.home.z - 8 } : n.home;
  let want = 0, tx = 0, sp = 0, turn = 1.5;
  if (n.st === "GO" && !n.w) n.st = "SIT"; /* the wave was taken away */
  if (n.st === "GO") { if (!n.said && n.t > 1.7) { n.said = 1; if (!n.two && !n.w.fight && Math.random() < .25) yell(n, "call"); } const w = n.w, s = n.z - crestZ(w, n.x), c = section(w, n.x); if (n.pbT > 0 && (n.pbT -= dt) <= 0) { pullBack(n); return; } tx = Math.PI; turn = 2.6; sp = s < faceW(c) + 2.5 ? 3.8 : s / D.c < 2.6 ? 1.4 : 0; /* a few easy strokes, then hard just in front of it */ if (s < faceW(c) * .62 && s > 0) { if (c.p > 1.5 && c.p < (n.rk > 1 ? 15.5 : 12.5) && c.st > .6 && c.b < .1) { startCrowdRide(n, w); return; } pullBack(n); return; } /* already breaking: too late, he pulls back */ if (s < -1) { dropTk(n); n.st = "OUT"; } }
  else if (n.st === "PULL") { tx = Math.PI; if (n.t > 2.5) { n.st = "OUT"; n.t = 0; } }
  else if (n.dv < 0 && n.ld < 0) {
    const dx = goal.x - n.x, dz = n.z - goal.z, d = Math.hypot(dx, dz); if (n.st === "SIT" && d > (n.mad ? 1.5 : mine ? 2.2 : 5)) n.st = "OUT"; if (n.st === "OUT" && d < 1.6) { n.st = "SIT"; n.t = 0; } if (n.st === "OUT") { tx = Math.atan2(dx, dz); if (dz > 3) tx = clamp(tx, -.75, .75); sp = (mine ? 2.7 : goal.up && dz > 3 ? 2.9 : n.sp) * (R && Math.abs(n.x - R.x) < 40 ? 1.25 : 1); if (n.gz !== undefined) { tx = clamp(tx, -.35, .35); const e = n.z - n.gz; sp = e > 1.5 ? 2.9 : e < -1.5 ? .3 : 1.6; if (e < -2) n.z += 1.3 * dt; } } else tx = n.mad ? Math.atan2(P.x - n.x, n.z - P.z) : n.tk2 && n.tk2 === CHAT ? Math.atan2(P.x - n.x, n.z - P.z) : n.tk2 && n.tk2.wait >= 0 ? clamp(((n.tk2.a === n ? n.tk2.b : n.tk2.a).x - n.x) * .3, -.75, .75) : .35 * Math.sin(n.t * .13 + n.i); if (n.mad) turn = 2.4;
    if (n.late && n.gz !== undefined && T < 2.5) sp = 3.6; /* tries to get over the top in front of you instead of diving */ else if (T < 1.75 && T > .2 && Math.cos(n.psi) > .5) { n.ld = 0; n.q = 0; }
  }
  if (n.ld >= 0) { n.ld += dt; n.q = clamp((n.ld - .1) / 1.05, 0, 1); if (T < .85 || n.ld > 2.2) { n.dv = 0; n.ld = -1; } sp = 1.2; } if (n.dv >= 0) { n.dv += dt; sp = 1.9; if (n.dv > diveTime(n.q)) n.dv = -1; }
  const busy = n.ld >= 0 || n.dv >= 0; if (busy && n.st === "SIT") n.sit = 0; turnNpc(n, tx, busy, dt); n.v = damp(n.v, sp * (1 - ss(.1, .6, n.piv)), n.st === "PULL" ? 4 : 1.6, dt); n.x += Math.sin(n.psi) * n.v * dt; n.z -= Math.cos(n.psi) * n.v * dt; n.z += foamPull(n.x, n.z, n.dv >= 0 ? .6 : 1) * dt;
  n.sit = clamp(n.sit + (n.st === "PULL" ? 2.6 : n.pvt ? (n.sit < .8 ? 2.4 : 0) : n.st === "SIT" && !busy && n.t > .5 ? 1 / SIT_T : -1.3) * dt, 0, 1); n.pad = damp(n.pad || 0, sp > 1.5 && !busy ? 1 : 0, 6, dt); n.ph += dt * (3.2 + 2.6 * n.pad + (sp > 3 ? 4 : 0)) * n.pad;
  if (G.state === "PADDLE") { const dx = n.x - P.x, dz = n.z - P.z, d = Math.hypot(dx, dz) || 1; if (d < 2.4) { n.x += dx / d * (2.4 - d) * Math.min(1, dt * 5); n.z += dz / d * (2.4 - d) * Math.min(1, dt * 5); } } // keeps clear of you
  // pose
  const s = Math.sin(n.psi), c = Math.cos(n.psi), y = seaY(n.x, n.z), k = n.ld >= 0 ? loadKey(n.q, n.ld) : n.dv >= 0 ? diveKey(n.dv, n.q) : null; let pt = Math.atan2(seaY(n.x + s * .8, n.z - c * .8) - seaY(n.x - s * .8, n.z + c * .8), 1.6), yy = y - (GUNS.includes(n.brd) ? .025 : TRIM); n.under = 0;
  if (k) { const cm = ss(.1, .5, k.depth); yy = lerp(y, Math.min(y, .15), cm) - Math.max(TRIM, k.depth); pt = lerp(pt, 0, cm) + k.pitch; n.under = k.depth; } else pt += .035;
  const lean = n.lean = damp(n.lean || 0, n.st === "PULL" ? ss(.15, .5, n.t) * ss(2.4, 1.7, n.t) : .85 * ss(.15, .8, n.piv), 8, dt), ps = .74 * lean + .19 + .08 * Math.sin(n.t * 1.15 + n.i) + pt * .4, pp = lerp(pt, ps, sitF(n.sit)) + sitPitch(n.sit), F = [s * Math.cos(pp), Math.sin(pp), -c * Math.cos(pp)], N = [-s * Math.sin(pp), Math.cos(pp), c * Math.sin(pp)], pr = k ? poseDive(k, n.ph) : poseProne(n.pad, n.ph); let pos = [n.x, yy, n.z], pose = pr;
  if (n.sit > .01) { const q = poseSit(n.t + n.i * 9, .5 * Math.sin(n.t * .3 + n.i), lean, ps, clamp(n.om || 0, -1, 1) * n.piv), pw = [n.x - s * .24, y - .14 - .06 * lean, n.z + c * .24]; pos = V.lerp(pos, V.sub(pw, V.add(V.mul(N, q.pel[1]), V.mul(F, q.pel[2]))), sitF(n.sit)); pose = poseSitUp(pr, q, n.sit); }
  if (n.ko < 1) { n.ko = Math.min(1, n.ko + dt / 1.1); const e = n.ko; pose = blendPose(e < .35 ? poseStand([0, 1, 0], lerp(.5, .95, e / .35), 0, .4, 0, n.t, n.sty.o) : posePopup(1 - ss(.35, 1, e), [0, 1, 0]), pr, ss(.9, 1, e)); pos[1] += .06 * (1 - e) + .35 * Math.sin(Math.PI * Math.min(1, e / .35)) * (1 - ss(0, .35, e)); } // drove out over the back: still standing, then down on the belly
  setCrowd(n, pos, F, N, pose); if (n.hs >= 0) n.pose = sorryPose(n, pose, actor.pos); if (n.mad && n.sit > .93 && !k) n.pose = glance(n, madPose(n, pose)); else if (n.chr > 0 && !k) n.pose = cheerPose(n, pose); else if (n.gl > 0) n.pose = glance(n, pose, ss(0, .3, n.gl)); else if (n.tk2 && n.sit > .93 && !k && (n.tk2 === CHAT || n.tk2.b.st === "SIT" || n === n.tk2.b)) n.pose = talkPose(n, pose);
  if (n.pad > .5 && Math.floor(n.ph / Math.PI) !== n.sk) { n.sk = Math.floor(n.ph / Math.PI); const sd = n.sk % 2 ? 1 : -1; for (let i = 0; i < 3; i++) emit(1, [n.x + s * .7 + c * .35 * sd, y + .05, n.z - c * .7 + s * .35 * sd], [rnd(-.8, .8), rnd(.6, 1.6), rnd(-.8, .8)], rnd(.015, .03), .4, .8); }
}
function setCrowd(n, pos, F, N, pose) { const Z = V.norm(F), X = V.norm(V.cross(N, Z)), Y = V.cross(Z, X); n.pos = pos; n.M = n.B = M4.basis(X, Y, Z, pos); n.X = X; n.Y = Y; n.Z = Z; n.pose = pose; }
function startCrowdRide(n, w) { n.need = undefined; n.heard = 0; n.gl = 0; n.nz = 0; n.lead = n.hip = 0; n.cr = .8; n.st = "RIDE"; n.t = 0; n.ev = null; n.evT = 0; n.told = 0; n.by = null; n.yn = rnd(.2, .9); n.nope = 0; n.pbT = 0; n.row = 0; n.off = 0; n.seen = 0; n.m = clamp(1 - (n.z - crestZ(w, n.x)) / faceW(section(w, n.x)), .4, .85); n.th = -.9; n.bank = 0; n.tw = 0; n.T = rnd(9, 20); if (!n.two) w.npc = n; n.out = 0; n.hs = -1; n.yq = 1.5; n.flat = 0; if (!w.broken) { if (!n.two) w.xb = n.x - D.dir * 7.5; w.broken = true; w.on = Math.max(w.on, .12); } }
function crowdRide(n, dt) {
  const w = n.w, dir = D.dir, Y0 = n.sty || {}; if (!w || !waves.includes(w)) { n.st = "OUT"; n.w = null; n.dv = n.ld = -1; return; } let c = section(w, n.x);
  if (n.hs >= 0) { const h = n.hs; n.hs += dt; if (h < .7 && n.hs >= .7) { yell(n, "sorry"); } if (n.hs > 1.7) n.out = 1; }
  if (R && R.dir === D.dir && R.w === w && !R.air && ahead(n) < 0 && ahead(n) > -24 && !n.out) { n.yq -= dt; if (n.yq <= 0) { n.yq = rnd(3.5, 5.5); yell(n, "angry"); } } // you are in his way
  const M = mates(n), mine = R && R.dir === D.dir && R.w === w && !R.air, front = M.filter(q => dir * (q.x - n.x) > 0), rk = M.length - front.length + (mine && ahead(n) > 0 ? 1 : 0); squabble(n, M, front, rk, dt); if (n.st !== "RIDE") return;
  if (w.sc && !(w.sc.small && n.ag > .5) && D.dir * (w.sc.x - n.x) > 0 && D.dir * (w.sc.x - n.x) - w.sc.hw < 20) n.out = 1; n.flat = c.st < .62 ? (n.flat || 0) + dt : 0; if (n.flat > (rk && n.t < 6 ? 3 : .8) && !n.ev) n.out = 1; /* no steep wall any more: he leaves the wave */ if (n.t > n.T || crestZ(w, n.x) > (w.F ? -30 : -75) || dir * n.x > D.end - 20) n.out = 1;
  /* the barrel: some wait for it. They stall until the curl is over them, then low, weight forward, straight on, no turns, and out again */
  const hol = D.lip > .72 && c.H > 1.1 && !Y0.long, edge = D.Lp * .12; if (n.tbW === undefined || n.t < dt * 1.5) { n.tbW = hol && !n.ev && Math.random() < .6 ? rnd(1.6, 3.6) : 0; n.tbI = 0; n.lct = 0; } const want = hol && n.tbW > 0 && n.t > 1.8 && !n.out && !n.ev && !(n.hs >= 0) && !rk && (tubeM(c), tubeM.room > .85); n.inT = damp(n.inT || 0, hol && c.p < edge + .2 && c.p > -(D.Lt + 1) ? 1 : 0, 7, dt); if (n.inT > .5) { n.tbI += dt; if (n.tbI > n.tbW) n.tbW = 0; }
  if (c.p < (hol && n.inT > .3 ? -(D.Lt + .4) : -1.2) || c.b > .5) { fallOff(n); return; } if (n.t > 1.5) { n.lct = lipContact(w, n) ? n.lct + dt : 0; if (n.lct > .04) { fallOff(n); n.lipF = 1; sfx.thud && V.len(V.sub(n.pos, cam.eye)) < 14 && sfx.thud(); return; } }
  if (n.out && n.m > .93) { n.out = 0; n.hs = -1; n.told = 0; n.by = null; n.st = "OUT"; dropTk(n); n.z = crestZ(w, n.x) - 2; n.psi = dir * .8; n.v = 3; n.ko = 0; n.sit = 0; n.home = crowdSpot(n.i); return; } // kicked out over the back
  const Lf = Math.hypot(c.H, faceW(c)), Y = n.sty, calm0 = hol ? ss(1.4, 4, c.p) * (want ? .15 : 1) : ss(.4, 2, c.p), tm = n.out ? 1.1 : dodge(n, w, c, M, n.inT > .3 || want ? tubeM(c) : n.ev === "wash" ? -.3 : n.t < 1.2 ? .25 : lerp(hol ? tubeM(c) + .04 : .40, Y.base, calm0) + Y.amp * calm0 * Math.sin(n.t * Y.f)), thM = lerp(1, .28, Math.max(n.inT, want ? .8 : 0, hol && n.t > 1.6 ? ss(3.6, 1.8, c.p) : 0)), th = clamp((tm - n.m) * (n.out ? 3 : n.av ? Math.max(Y.k, 4) : Y.k), n.ev === "wash" ? -1.35 : -1.0 * thM, n.out ? 1.2 : 1.05 * thM), om = clamp((th - n.th) * 5, -3, 3), v0 = D.Vp * clamp(1.08 - (c.p - (want ? edge - 1.2 : 3.8 + 3.3 * rk)) * (want ? .11 : .075), rk ? .3 : .5, 1.4) * n.gap / Math.max(.72, Math.cos(n.th)), chase = R && R.dir === D.dir && R.w === w && !R.air && ahead(n) < .5 && ahead(n) > -24 && !n.out && n.t > 1.5 && c.p < 10, v = n.ev === "crash" ? D.Vp * 1.45 : chase ? clamp(R.v * Math.cos(R.th) + 1.0, v0, D.Vp * 1.7) : v0; /* you are in his way: he comes closer, he does not slow down */ n.th += om * dt; n.x += dir * v * Math.cos(n.th) * dt; n.m = clamp(n.m + v * Math.sin(n.th) / Lf * dt, -.2, .96); n.z = crestZ(w, n.x) + (1 - n.m) * faceW(c); n.under = 0;
  const Fr = faceFrame(w, n.x, n.m), F0 = V.add(V.mul(Fr.A, dir * Math.cos(n.th)), V.mul(Fr.U, Math.sin(n.th))), I = V.add(V.mul(Fr.A, -dir * Math.sin(n.th)), V.mul(Fr.U, Math.cos(n.th))); n.bank = damp(n.bank, clamp(om / 3, -1, 1) * .8, 8, dt); const rs = railSet(Fr, V.norm(F0), I, n.bank, .25, 1), N = rs.N, F = V.mad(F0, N, Y.long ? .09 : .065), pos = V.mad(Fr.P, Fr.N, rs.h); setCrowd(n, pos, F, N, n.pose);
  const lc = q => [V.dot(q, n.X), V.dot(q, n.Y), V.dot(q, n.Z)], u = lc(V.norm(V.add(V.add(V.mul(n.Y, .55), [0, .5, 0]), V.mul(I, n.bank * .7)))); u[1] = Math.max(u[1], .55); const lu = V.norm(u), side = Math.sign(V.dot(I, n.X)) || 1; const tl = clamp(om / 2.4, -1, 1) * D.dir, bk = Math.abs(n.bank), rise = ss(.3, .9, Math.sin(n.th)); n.lead = damp(n.lead || 0, tl, 12, dt); n.tw = damp(n.tw, n.lead, 7, dt); n.hip = damp(n.hip || 0, n.tw, 5, dt); n.cr = damp(n.cr === undefined ? .8 : n.cr, clamp(Y.c + (Y.long ? 0 : .14) + .66 * bk * (n.m < .5 ? 1.1 : .7) - .25 * rise * (Y.long ? 0 : 1) + .05 * Math.sin(n.t * 3), .03, 1.08), 8, dt);
  n.pose = n.t < .5 ? lookLine(poseProne(0, 0), D.dir, ss(0, .4, n.t)) : n.t < 1.15 ? posePopup((n.t - .5) / .65, lu, D.dir) : poseStand(lu, n.cr, n.tw, clamp(Y.arms + .4 * bk, 0, 1), 0, n.t, Object.assign({ lead: n.lead, hip: n.hip }, Y.o));
  if (n.t > 1.15 && !Y.long) { const st0 = n.stl = damp(n.stl || 0, want && n.inT < .5 ? 1 : 0, 5, dt); if (st0 > .02 && n.inT < .95) n.pose = blendPose(n.pose, poseStand(lu, .80, n.tw, .30, 0, n.t, { back: 1, lead: n.lead, hip: n.hip }), st0 * (1 - n.inT)); if (n.inT > .02) { n.pose = blendPose(n.pose, poseDrive(lu, n.pose, D.dir > 0 ? 1 : 0, n.t, 1), n.inT); n.pose = D.dir < 0 ? tubeArms(n, n.pose, n.inT, dt) : tubeBack(n, n.pose, n.inT, dt, (tubeM(c), ss(1.0, 1.7, tubeM.room))); } }
  if (Y.long && n.t > 1.15) { // cross-step to the nose, hang five or ten, walk back before leaving
    n.nz = clamp((n.nz || 0) + (n.t > 2.4 && !n.out && !(n.hs >= 0) && c.p > 1.5 ? dt / 1.9 : -dt / 1.3), 0, 1); const q = n.nz; if (q > 0) { const a = ss(0, .14, q), e = ss(.84, 1, q), step = blendPose(poseCross(q * 13, n.t), poseNose(Y.five ? 0 : 1, n.t), e), z = lerp(-.12, 1.255, ss(.05, .95, q)), tz = Math.max(0, z / 1.39), h = .003 + .095 * Math.pow(tz, 2.5) + .062 * Math.pow(1 - tz * tz * tz, .6); n.pose = blendPose(n.pose, step, a); n.M = M4.basis(n.X, n.Y, n.Z, V.add(pos, V.add(V.mul(n.Z, z * a), V.mul(n.Y, h * a)))); } } if (n.hs >= 0) n.pose = sorryPose(n, n.pose, n.by && n.by.pos ? n.by.pos : actor.pos); else if (n.gl > 0) { n.gl -= dt; n.pose = glance(n, n.pose, ss(0, .3, n.gl)); }
  for (let i = 0; i < Math.floor(Math.abs(n.bank) * 40 * dt + Math.random()); i++) emit(i % 3 ? 1 : 0, V.mad(pos, n.Z, -.6), V.add(V.mul(I, -Math.sign(n.bank) * rnd(1, 4)), [0, rnd(.5, 2.5), 0]), rnd(.015, .035), .6, .8);
}
function crowdWipe(n, dt) {
  if (n.off) { // jumped: short arc, in feet first, then under until the wave has passed
    const t = n.t, y0 = n.p0[1] + 2.4 * t - 4.9 * t * t, s = seaY(n.x, n.z), F = n.f0; if (n.off === 1) { n.x += F[0] * 2.2 * dt; n.z += (F[2] * 2.2 + 1.2) * dt; if (t > .25 && y0 < s + .2) { n.off = 2; n.t2 = t; sfx.splash(.35); for (let i = 0; i < 16; i++) emit(i % 3 ? 1 : 0, [n.x, s, n.z], [rnd(-1.4, 1.4), rnd(1, 3.6), rnd(-1.4, 1.4)], i % 3 ? rnd(.02, .04) : rnd(.15, .3), .8, .8, .5, i % 3 ? 9.8 : 4); } } else n.z += D.c * .25 * dt * ss(.4, 1.2, t - n.t2);
    const u = n.off === 2 ? t - n.t2 : 0, y = n.off === 1 ? y0 : s + .2 - 1.75 * ss(0, .7, u) + 1.0 * ss(1.8, 3, u); setCrowd(n, [n.x, y, n.z], F, [0, 1, 0], posePencil(t)); const bx = n.p0[0] + F[0] * 3.5 * Math.min(t, 1.6), bz = n.p0[2] + (F[2] * 3.5 + 1.5) * Math.min(t, 1.6) + D.c * .5 * Math.max(0, t - 1.6), by = seaY(bx, bz); n.B = M4.basis(V.norm(V.cross([0, 1, 0], F)), [0, 1, 0], F, [bx, by + .02, bz]); n.under = y < s - .5 ? 1 : 0;
    if (u > 3) { n.off = 0; n.st = "OUT"; n.w = null; n.psi = 0; n.v = 0; n.sit = 0; n.dv = n.ld = -1; } return;
  }
  if (n.lipF) { // the lip got him: pitched down into the trough, head over heels, then the wash
    const T = .62, t = n.t; if (t < dt * 1.5) { n.p0 = n.pos.slice(); n.f0 = n.Z.slice(); } if (t < T) { n.x += D.dir * 2.0 * dt; n.z += (D.c + 2.6) * dt; const y = Math.max(seaY(n.x, n.z) - .2, n.p0[1] + 1.2 * t - 9 * t * t), a = .6 + t * 8.5, F = V.norm([D.dir * .35, -Math.sin(a), Math.cos(a)]), N = V.norm([0, Math.cos(a), Math.sin(a)]); setCrowd(n, [n.x, y, n.z], F, N, poseTumble(t * 2)); n.B = M4.basis([1, 0, 0], V.norm([0, Math.cos(t * 5), Math.sin(t * 5)]), V.norm([0, -Math.sin(t * 5), Math.cos(t * 5)]), [n.x - D.dir * 1.4, y + .9 * Math.sin(Math.min(1, t / T) * Math.PI), n.z + .7]); n.under = 0; return; } n.lipF = 0; n.t = dt; sfx.splash(.8); for (let i = 0; i < 40; i++) emit(i % 3 ? 1 : 0, n.pos, [rnd(-4, 4), rnd(2, 6.5), rnd(-2, 5)], i % 3 ? rnd(.02, .06) : rnd(.3, .7), 1.1, .9, .6, i % 3 ? 9.8 : 4);
  }
  if (n.t < dt * 1.5) { sfx.splash(.5); for (let i = 0; i < 24; i++) emit(i % 3 ? 1 : 0, n.pos, [rnd(-3, 3), rnd(1, 4), rnd(-2, 3)], i % 3 ? rnd(.02, .05) : rnd(.2, .45), .9, .8, .5, i % 3 ? 9.8 : 4); } const ws = n.ws || 0, TW = 3.2 + 1.5 * ws; n.z = Math.min(n.z + D.c * (.55 + .28 * ws) * dt * (1 - ss(TW * .47, TW * .94, n.t)), Math.max(n.z, coast(n.x) - 9)); const y = seaY(n.x, n.z) - (.9 + .4 * ws) * ss(0, .5, n.t) * ss(TW, TW * .69, n.t), r = n.t * 1.6 + 1, F = V.norm([Math.sin(r * .6), Math.cos(r), Math.sin(r)]), N0 = V.norm([Math.cos(r * .8), .4, -Math.cos(r)]); setCrowd(n, [n.x, y, n.z], F, V.norm(V.sub(N0, V.mul(F, V.dot(N0, F)))), poseTumble(n.t * .8)); n.B = M4.basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [n.x - 1.5, seaY(n.x - 1.5, n.z) - .02, n.z + .8]); n.under = 1; if (n.t > TW) { n.ws = 0; n.st = "OUT"; n.w = null; n.psi = 0; n.v = 0; n.sit = 0; n.dv = n.ld = -1; } }
/* only surfers in view, and the farther away the fewer new body meshes per second */
function drawCrowd() { for (const n of allCrowd().concat(frList())) { if (!n.M || !n.pose) continue; const d = V.sub(n.pos, cam.eye), L = V.len(d); if (L > (G.menu ? 620 : n.mp ? 420 : 260) || L > 4 && -V.dot(d, cam.Z) < -2) continue; if (n.mp && !n.far(L)) { n.draw(); continue; } n.fr++; const ev = L < 9 || n.mp && L < 40 ? 1 : L < 24 ? 2 : L < 55 ? 3 : 6; if (!n.vao.n || n.fr % ev === 0) { setGrav(n.M); PANIC = n.pan ? 1 : 0; buildBody(n.pose, n.look, n.mp && L < 14 ? .9 : .55); PANIC = 0; n.vao.n = Math.min(bodyN, n.mp ? BODY_MAX : 15000); gl.bindBuffer(gl.ARRAY_BUFFER, n.vao.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bodyBuf.subarray(0, n.vao.n * 10)); } seeThrough([n.B[12], 0, n.B[14]]); drawObj(n.brd, n.brd.n, n.B, 0, 1); if (n.bd || n.st === "WIPE") seeThrough(n.pos); drawObj(n.vao, n.vao.n, tall(n.M, (LOOKS_S[n.look] || LOOKS_S[0]).fem ? TALL.f : TALL.m), 0, 1); if (n.stu && n.bd && L < 40) drawStuLeash(n); } }
