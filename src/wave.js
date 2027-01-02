"use strict";
/* wave.js - swell settings, the list of live waves, and the JS copy of the wave shape used for physics. */
const LS = 3.0; let LINEUP_0 = -168, INSIDE_Z = -126, LINEUP_Z = LINEUP_0, LINEUP_IDEAL = LINEUP_0 - 3; // where one waits, belongs to the spot that is entered; IDEAL = best place
const SW = { ft: 6, per: 11, spot: 1, wind: -.5 };  // height, period, which break, wind (-1 strong offshore, from the land .. 1 strong onshore, from the sea)
/* ---------------- the breaks ----------------
   Every swell line rolls through the whole bay and breaks at each spot in its own way, with a channel of deeper water in between. +x is the surfer's left (he looks to the beach), so dir +1 = a left, -1 = a right.
   x = where it starts to break, a..b = its part of the bay, dirs = which ways it peels, v = speed of the curl against a normal wave, wl / wr = length of the wall ahead of the curl to -x / +x,
   hg, sg = how much higher and how wide the peak stands above the rest (a wedge), bp = bump, lip = more or less hollow, lv = who should surf here (beginner, intermediate, advanced, expert), info, haz, text = the surf guide in the menu, it has to fit the numbers. sec = how often sections close out ahead, reef = [z, half width, half length, how dark] rocks under the peak, wob = how far the peak moves about */
const BAY = 945, BAY_L = -606, SEA_Z = -520, SPOTS = [
  { name: "Rocks", tag: "Left · long ride · sections", lv: [0, 0, 0, 1], haz: ["Boulders just under the surface", "Strong rip out along the rocks", "Inside closes out"], info: [["Break", "Point break"], ["Goes", "Left"], ["Take-off", "Mellow"], ["Then", "Fast, wall, mellow, closes out"], ["Ride", "Long"]], kind: "Point break, left", x: -553, a: -1e4, b: -155, dirs: [1], v: 1.12, wl: 7, wr: 40, hg: 0, sg: 30, bp: .5, lip: 0, sec: .3, wob: 6, lu: -236, point: 1, text: "A long left that wraps around the boulders. Soft take-off, then it gets fast and stands up as a wall, a mellow part for a cutback, and in the end the inside closes out. Needs 6 ft, smaller waves crash into the boulders" },
  { name: "The Wedge", tag: "A-frame · steep wedge", lv: [0, 0, 1, 1], haz: ["Critical take-off", "Shallow reef", "Rips on both sides"], info: [["Break", "Reef, A-frame"], ["Goes", "Left + right"], ["Take-off", "Very steep"], ["Then", "Short hollow wall"], ["Ride", "Short"]], kind: "A-frame", x: -90, a: -155, b: -25, dirs: [1, -1], v: .94, wl: 12, wr: 12, hg: .30, sg: 21, bp: 1.5, lip: .12, sec: .25, wob: 9, reef: [-150, 25, 40, .62], text: "The swell stacks up into one high peak over the reef. Steep and hollow at once, left and right, then the wall runs out quickly" },
  { name: "Shorebreak", tag: "Beach break · shifting peaks", lv: [0, 1, 1, 1], haz: ["One wave in five closes out", "Breaks in shallow water", "Rips beside the sandbar"], info: [["Break", "Beach break"], ["Goes", "Left or right"], ["Take-off", "Steep"], ["Then", "Fast, steeper at the end"], ["Ride", "Short"]], kind: "Beach break", x: 35, a: -25, b: 95, dirs: [1, -1], v: 1.18, wl: 24, wr: 24, hg: 0, sg: 30, bp: .3, lip: .15, sec: 0, wob: 16, text: "Sandbars with shifting peaks: every wave breaks somewhere else and goes left or right. A shoulder on one side of the swell shows the way, one long line closes out. Gets steep at the end, good for airs" },
  { name: "The Reef", tag: "A-frame · slow roller", lv: [0, 1, 1, 1], haz: ["Shallow rocks under the peak", "Rip in the channel"], info: [["Break", "Reef, A-frame"], ["Goes", "Left + right"], ["Take-off", "Mellow"], ["Then", "Slow, soft shoulder"], ["Ride", "Medium"]], kind: "A-frame", x: 160, a: 95, b: 225, dirs: [1, -1], v: .84, wl: 17, wr: 17, hg: .10, sg: 30, bp: 1, lip: -.12, sec: .4, wob: 11, reef: [-146, 30, 34, .5], text: "The soft one. Rolls slowly over the rocks, left and right, with an easy take-off and time for turns" },
  { name: "The Wall", tag: "Right · fast · open wall", lv: [0, 0, 0, 1], haz: ["Sections close out ahead", "Side current", "Long paddle back"], info: [["Break", "Beach break, long bar"], ["Goes", "Right"], ["Take-off", "Steep"], ["Then", "Very fast open wall"], ["Ride", "Medium"]], kind: "Long right", x: 390, a: 225, b: 460, dirs: [-1], v: 1.48, wl: 46, wr: 7, hg: 0, sg: 30, bp: .5, lip: .06, sec: 1, wob: 7, text: "The fastest wall of the bay. No time to look around: drop in, turn hard and pump. Sections close out ahead of you" },
  { name: "The Point", tag: "Right · longest ride · two take-offs", lv: [0, 1, 1, 1], haz: ["Outside: cliff and rocks right behind the take-off", "Jump in from the rocks between sets", "Strong current along the rocks into the bay"], info: [["Outside", "Expert"], ["In the bay", "Intermediate"], ["Break", "Point break"], ["Goes", "Right"], ["Ride", "Very long"]], kind: "Point break, right", x: 925, a: 460, b: 1e4, dirs: [-1], v: .9, wl: 42, wr: 7, hg: 0, sg: 30, bp: .5, lip: 0, sec: 0, wob: 3, lu: -387, point: 2, run: 1, text: "Two spots on one wave. Outside at the cliff is for experts: steep and fast, and if you blow the take-off you end up in the rocks. Further inside the bay is for intermediates: the wave still rolls a long way, softer, over nothing but sand. Needs 6 ft, smaller waves crash into the rocks" },
].map((s, i) => Object.assign(s, { i, lu: s.lu || LINEUP_0, waves: [], crowd: [], PACK: 0, LANES: 0, dir: s.dirs[0] })), spotAt = x => { for (const s of SPOTS) if (x < s.b) return s.i; return SPOTS.length - 1; };
/* the point break is not the same all the way: distance from the peak, speed of the curl, how mellow (0 = steep wall, 1 = soft shoulder) */
const POINT = [[0, .88], [40, .88], [75, 1.38], [140, 1.42], [165, 1.22], [215, 1.22], [240, .58], [285, .55], [310, 1.5], [330, 2.4], [420, 2.4]], pointV = s => { if (s <= 0) return POINT[0][1]; for (let i = 1; i < POINT.length; i++) if (s < POINT[i][0]) { const a = POINT[i - 1], b = POINT[i]; return lerp(a[1], b[1], (s - a[0]) / (b[0] - a[0])); } return 2.4; };
const mellow = (s, far = 268) => Math.exp(-Math.pow((s - 18) / 26, 2)) + Math.exp(-Math.pow((s - far) / 30, 2));
/* The Point: the shore runs out to sea along the headland. coast = where the water ends there. The curl follows it, so several waves of a set peel at the same time, one behind the other */
const coast = x => { const u = clamp((x - 480) / 460, 0, 1); return -367 * lerp(u, u * u, .2); }, offB = x => 34 + 42 * clamp((925 - x) / 320, 0, 1), offsh = x => offB(x) * (D.k || 1) * (SPOTS[5].crash ? .5 : 1); // offsh = how far off the rocks it breaks: right at the cliff first, then it rolls off into the bay
const pathX = z => { let a = 440, b = 945; if (z >= -76) return 480 - (z + 76) * 1.2; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (coast(m) - offsh(m) > z) a = m; else b = m; } return (a + b) / 2; }; // where the curl is when the crest has come to z
/* two take-offs at The Point: outside at the cliff steep and fast, from BAYX on softer and slower, over sand. baySoft = how mellow, s = metres from the outer peak. The same in the shader */
const BAYX = 735, BAYE = 815, baySoft = s => .75 * ss(115, 180, s) - .20 * ss(270, 330, s), cliffLip = s => 1 + .40 * ss(110, 55, s); // cliffLip = how much more the lip throws outside
const RUN = [[0, .92], [22, .96], [60, 1.18], [90, 1.22], [120, 1.14], [175, .84], [260, .84], [310, .95], [600, .95]], runV = s => { for (let i = 1; i < RUN.length; i++) if (s < RUN[i][0]) { const a = RUN[i - 1], b = RUN[i]; return lerp(a[1], b[1], clamp((s - a[0]) / (b[0] - a[0]), 0, 1)); } return 1.15; };
/* waves bend around the headland: the closer to the cliff, the further the crest hangs back */
const wrapZ = x => -34 * ss(-360, -640, x) - 24 * ss(640, 940, x);
/* The rest of the game knows one break and one direction: waves, crowd and D.* always belong to the spot that is entered right now. inSpot runs something at another one */
function setDir(d) { const s = SPOTS[D.si]; D.dir = s.dir = d; D.end = d > 0 ? Math.min(s.b, BAY + 20) : -Math.max(s.a, BAY_L - 20); } // D.end = where the wave runs into the channel, along the direction of the ride
function enter(i, d) {
  const o = SPOTS[D.si]; if (o) { o.waves = waves; o.crowd = crowd; o.PACK = PACK; o.LANES = LANES; } const s = SPOTS[i]; D.si = i; waves = s.waves; crowd = s.crowd; PACK = s.PACK; LANES = s.LANES; D.Vp = s.Vp; D.Lp = s.Lp; D.Lt = s.Lt; D.lip = s.lipV; D.tb = s.tb; LINEUP_Z = s.lu; LINEUP_IDEAL = s.lu - 3; setDir(d || s.dir);
}
function inSpot(i, d, fn) { const i0 = D.si, d0 = D.dir, own = i === i0; if (own) { setDir(d || d0); fn(); setDir(d0); } else { enter(i, d); const d1 = SPOTS[i].dir; fn(); SPOTS[i].dir = d1; enter(i0, d0); } }
const eachDir = fn => { const d0 = D.dir; for (const d of SPOTS[D.si].dirs) { setDir(d); fn(d); } setDir(d0); };
/* ---------------- how deep the water is and where a wave breaks ----------------
   BED: depth in metres at the distance q from the beach. bedS squeezes it together where the ground is steep: at the Shorebreak, and at The Point, where the deep water comes close to the rocks. The same bedN is in the shader (bs) */
const BED = [[0, 0], [15, .42], [30, .78], [60, 1.3], [100, 2.0], [140, 2.6], [170, 3.1], [210, 4.2], [260, 6.0], [320, 8.4], [420, 12], [700, 14]];
const bedAt = q => { if (q <= 0) return 0; for (let i = 1; i < BED.length; i++) if (q < BED[i][0]) { const a = BED[i - 1], b = BED[i]; return a[1] + (b[1] - a[1]) * (q - a[0]) / (b[0] - a[0]); } return 14; };
const bedInv = h => { for (let i = 1; i < BED.length; i++) if (h < BED[i][1]) { const a = BED[i - 1], b = BED[i]; return a[0] + (b[0] - a[0]) * (h - a[1]) / (b[1] - a[1]); } return 420; };
const bedN = x => 1 + .7 * ss(-55, -20, x) * ss(125, 90, x), bedS = x => bedN(x) * lerp(1, 168 / offB(x), ss(430, 540, x));
/* breaker index = wave height / water depth in the moment it breaks, Weggel 1972: .78 on flat ground (McCowan), more over a steep bottom (steep, plunging waves), less for short, steep swell. m = slope of the ground, H = height, T = period */
const gammaB = (m, H, T) => 1.56 / (1 + Math.exp(-19.5 * m)) - 43.75 * (1 - Math.exp(-19 * m)) * H / (9.81 * T * T);
const SLOPE = [.04, .08, .12, .018, .04, .035]; // of the ground at each break: The Wedge and the Shorebreak steep, The Reef mellow
/* G.ww = Waikiki White: not a wave of its own, but the inside of the Shorebreak on a small day. There it breaks further out and softly, and the white water rolls a long way to the beach. SOFT = the gentle Shorebreak, WWZ = where one waits for the foam */
const SOFT = () => !G.real || !!G.ww, WWZ = () => LINEUP_Z * .60;
const slopeOf = S => S.i === 2 && SOFT() ? .018 : SLOPE[S.i], breakDist = (S, H) => Math.max(S.i === 2 ? SOFT() ? 62 : 45 : 70, bedInv(H * (1 + 1.5 * S.hg) / gammaB(slopeOf(S), H, SW.per)) / bedN(S.x)); // metres from the beach
/* the highest wave that the water at the crest still carries: a wall gets smaller on the way in */
function hMax(w) { const S = w.S; let q; if (S.run) { const X = clamp(w.xb_R, 482, 930); q = (coast(X) - crestZ(w, X)) * 168 / offB(X); } else q = ((S.i ? 0 : -60) - crestZ(w, S.x)) * bedN(S.x); return 1.12 / (1 + 1.5 * S.hg) * gammaB(slopeOf(S), w.base, SW.per) * bedAt(q); }

/* Shorebreak: a beach break. No two waves break the same: w.kd = 1 a left, -1 a right, 0 the whole line closes out (one in five), w.cx = where this one peaks. Nothing tells the player, only the shape of the swell: long shoulder on the side it runs to, short on the other, a closeout is one even line.
   shoreForm: wall to -x, wall to +x, centre, extra height, its width to -x and +x, bump, length of the lip. The same in the shader (uWE). In the end the wall gets longer and steeper until all of it throws */
function shoreForm(w) { const g = ss(3.2, 7, w.brT || 0), L = lerp(24, 60, g), k = w.kd, F = w.F || (w.F = []); if (!k) { F[0] = F[1] = 60; F[3] = 0; F[4] = F[5] = 30; F[6] = 0; F[7] = 2; } else { F[0] = k > 0 ? 8 : L; F[1] = k > 0 ? L : 8; F[3] = .20; F[4] = k > 0 ? 11 : 44; F[5] = k > 0 ? 44 : 11; F[6] = .7; F[7] = 1; } F[2] = w.cx; return F; }
const shoreV = (w, dir) => !w.kd ? 2.7 : dir === w.kd ? lerp(1, 1.8, ss(3.2, 7, w.brT || 0)) : 0; // how fast the curl runs
/* the Shorebreak is where beginners start: for them it peels slowly and crumbles */
const SHORE = [{ v: .80, wl: 17, wr: 17, hg: .10, bp: 1, lip: -.20, sec: 0, wob: 9, kind: "A-frame", tag: "Small · slow · soft", info: [["Goes", "Left + right"], ["Speed", "Slow"], ["Wave", "Soft roller"], ["Ride", "Medium"]], text: "On small days it rolls in slowly and softly, left and right. The place to learn" }]; SHORE.push(Object.fromEntries(Object.keys(SHORE[0]).map(k => [k, SPOTS[2][k]])));
/* Rocks needs size: under 6 ft the waves do not get past the boulders, the whole line falls onto them */
const RKP = [["v", 3.2], ["wl", 60], ["wr", 60], ["lip", .10], ["bp", .3]].map(([k, v]) => [k, v, SPOTS[5][k]]); // The Point the same
const RKS = [["v", 3.2], ["wl", 60], ["wr", 60], ["lip", .10], ["bp", .3], ["sec", 0]].map(([k, v]) => [k, v, SPOTS[0][k]]);
const D = {};                             // derived values
function derive() {
  Object.assign(SPOTS[2], SHORE[SOFT() ? 0 : 1]); { const c = SPOTS[0].crash = SW.ft < 6; for (const [k, v, n] of RKS) SPOTS[0][k] = c ? v : n; SPOTS[5].crash = c; for (const [k, v, n] of RKP) SPOTS[5][k] = c ? v : n; }
  D.H = SW.ft <= 3 ? .55 + .40 * (SW.ft - 1) : SW.ft <= 6 ? 0.55 * (SW.ft - 1) + 0.25 : 3 + (SW.ft - 6) * 0.26 + Math.max(0, SW.ft - 15) * .24;                         // face height in metres (6 ft setting = 3 m face)
  { const d0 = bedInv(D.H / gammaB(.04, D.H, SW.per)), L = Math.max(d0, 70), a = Math.max(Math.min(60, .62 * L), .35 * L); LINEUP_0 = -L; INSIDE_Z = -.75 * L; D.k = clamp(L / 168, .8, 1.75); D.sb = [-a, -.5 * a]; // big swell breaks far out, small swell close to the beach. sb = where the rest of the wall closes out, too
    for (const S of SPOTS) S.lu = S.run ? coast(925) - offsh(925) : (S.i ? 0 : -60) - breakDist(S, D.H); if (D.si !== undefined) { LINEUP_Z = SPOTS[D.si].lu; LINEUP_IDEAL = LINEUP_Z - 3; } }
  D.c = 3.2 + SW.per * 0.16 + Math.max(0, SW.ft - 12) * .11;                                                                         // speed towards the beach
  D.V0 = 8.27 * (0.80 + 0.035 * SW.ft);                                                              // speed of the curl along a normal wave
  D.on = Math.max(0, SW.wind); D.off = Math.max(0, -SW.wind);                                         // onshore: messy, bumpy, crumbling. offshore: smooth, steep, hollow, holds longer before it breaks
  D.shr = ss(10.5, 6.5, SW.per);                                                                     // short period: many short, weak waves, the crest is never the same height for long
  D.lng = ss(11, 18, SW.per); D.bs = lerp(lerp(.38, .17, D.shr), .47, D.lng);                       // height of the line outside the peak: short period = hardly a line, only bumps. Long period = lines you see at the horizon
  D.spawn = lerp(335, 640, D.lng);                                                                   // how far out one sees the waves come: with a long period the whole set of four
  /* what the wind does to the shape. Light wind only a little, strong wind a lot. hol (from the land) = the face is held up: narrow, steep, hollow. mush (from the sea) = the top is pushed over early: a wide soft slope, foam rolls down from the top, nothing throws */
  D.hol = Math.pow(D.off, 1.7); D.mush = Math.pow(D.on, 1.25); D.fwk = 1.55 * (1 - .40 * D.hol) * (1 + .95 * D.mush); D.fx = 2.35 + .65 * D.hol - .80 * D.mush; // width of the face against its height, and how much it curves up to the top
  const lip0 = .08 * Math.min(1, 2 * D.off) - .06 + ss(2.5, 6, SW.ft) * 0.62 + ss(7, 13, SW.per) * 0.38;                                  // 1 = thrown lip and open tube, small = crumbling
  const per = clamp((SW.per - 6) / 12, 0, 1);
  D.pow = lerp(0.5, 1.6, per);                    // push of the foam: long period = much more water behind it
  D.fm = lerp(0.44, 0.95, per);                    // height of the white water relative to the wave
  D.fl = lerp(60, 150, per);                       // how far it stays strong
  D.fb = lerp(0.7, 5.0, per);                      // how far the raised foam reaches back
  D.fz = lerp(5, 30, per);                         // length of the turbulent white water behind the front, metres
  D.lull = (12 + (SW.per - 6) * 3.8) * (!G.real ? .30 : G.sea ? 1 : .8);                // calm between two sets, seconds
  D.sw = Math.max(4, D.c * SW.per * 0.17) * (1 - .15 * D.hol + .20 * D.mush);         // width of the unbroken swell
  D.chop = lerp(1.5, 0.45, per) * (1 + .9 * D.on - .45 * D.off);                   // short period = wind chop, long period = glassy
  D.bump = 1 - .75 * ss(3.6, 6, D.H);              // how much the peak stands out: a huge wave is big everywhere
  for (const s of SPOTS) { const L = lip0 + s.lip, nat = ss(.45, .95, L) * clamp(.55 + s.lip * 3, .15, 1); /* nat = how hollow this break is without wind: a steep one gets huge tubes, a soft one gets steep */ s.tb = D.hol * nat; s.lipV = clamp(L + D.hol * (.30 + .25 * nat) - D.mush * (.62 + .45 * nat), lerp(.22, .03, D.mush), 1); s.Vp = (s.run ? D.c * 1.25 * lerp(1, 1.3, ss(8, 20, SW.ft)) : D.V0 * s.v) * (1 - .13 * D.on + .03 * D.off + .07 * D.hol); s.Lp = Math.min(s.Vp, D.V0 * 2.6) * Math.sqrt(2 * D.H / 9.8) * 1.05 * (1 + .45 * s.tb); s.Lt = 1.2 + D.H * 1.7 * ss(0.55, 1, s.lipV) * (1 + .9 * s.tb); }
  if (D.si === undefined) D.si = SW.spot; const s = SPOTS[D.si]; D.Vp = s.Vp; D.Lp = s.Lp; D.Lt = s.Lt; D.lip = s.lipV; D.tb = s.tb; setDir(s.dir); if (typeof BOULD !== "undefined") fitRocks();
}
let waves = [];
/* A wave breaks where the water gets too shallow for its height: set waves far out, small ones close to the beach. */
const breakZ = (m, S) => S.run ? m <= .8 ? S.lu + lerp(14, 5, clamp((m - .32) / .34, 0, 1)) * D.k : S.lu - ((m - 1) * 60 + 45 * Math.max(0, m - 1.13)) * D.k + 3 * D.off + 6 * D.hol - 10 * D.on : (S.i ? 0 : -60) - (m > .8 ? breakDist(S, D.H * m) : Math.max(35, bedInv(D.H * m / gammaB(slopeOf(S), D.H * m, SW.per)) / bedN(S.x))) + 3 * D.off + 5 * D.hol - 9 * D.on; // wind from the land holds the wave up, it breaks a little later
/* H = current height. base = full height, amp = fade-in far out at sea, dec = loss of height on the inside */
/* One swell line = one object per spot, all with the same id, place and height. An A-frame has two curls, so everything that belongs to a curl exists twice; the name without _L / _R means the direction that is entered now */
class Wave { constructor(o) { Object.assign(this, o); } set wd(v) { if (v > 900) this[D.dir > 0 ? "xb_R" : "xb_L"] = -D.dir * 2000; } get wd() { return Math.abs(this.xb_L - this.xb_R); } } // wd = 999: everything behind the curl is white already
for (const k of ["xb", "sh", "tk", "npc", "ridden", "sc", "scd", "ask", "fight", "call1", "call2"]) Object.defineProperty(Wave.prototype, k, { get() { return this[D.dir > 0 ? k + "_L" : k + "_R"]; }, set(v) { this[D.dir > 0 ? k + "_L" : k + "_R"] = v; } });
let waveId = 0;
function addWave(z, m = 1, x, old) { // old = this line exists already on the screen of a friend
  const id = old || ++waveId, rn = MP.on ? MP.rng(id) : Math.random, rnd = (a, b) => b === undefined ? rn() * a : a + rn() * (b - a), g = { z, z0: z, m, base: D.H * m, H: D.H * m, dec: 1, amp: 0, ph: rnd(6.28) }, fiz = rn() < .34 * D.shr && m > .8 && !TUT.on ? 1 : 0; for (const S of SPOTS) { const own = S.i === D.si && x !== undefined, bb = S.i === 2 && !SOFT(), kr = S.i === 2 ? rn() : 0, cr = S.i === 2 ? rn() * 2 - 1 : 0, kd = own ? D.dir : kr < .2 ? 0 : kr < .6 ? 1 : -1, c = own ? x : bb ? S.x + (kd * -13) + cr * 20 : S.x, w = new Wave(Object.assign({ id, S, bz: breakZ(m, S), xb_L: c, xb_R: c, grow: 0, on: 0, age: 0, sd: rnd(6.28), bm: 0, v1: rnd(.94, 1.07), a1: rnd(.10, .24), f1: rnd(.45, .85), u: rnd(-1, 1), broken: false, fiz }, g)); if (bb) { w.kd = kd; w.cx = w.px = c; shoreForm(w); } if (S.i === D.si) waves.push(w); else S.waves.push(w); } return waves[waves.length - 1];
}
const wavesAt = x => { const i = spotAt(x); return i === D.si ? waves : SPOTS[i].waves; };
const crestZ = (w, x) => w.z + wrapZ(x);
/* 0 in the channel between two spots, 1 where the wave belongs to the spot. White water closes the channels only near the beach */
const chan = (S, x) => ss(0, 24, Math.min(x - S.a, S.b - x)), shoreB = (z, x) => ss(D.sb[0], D.sb[1], z * bedN(x));
function section(w, x) {
  /* two curls: xb_L runs to +x (a left), xb_R to -x (a right). In between it is white. p = metres ahead of the nearer curl, k = how steep the wall stands there */
  const S = w.S, F = w.F, X0 = F ? F[2] : S.x, WL = F ? F[0] : S.wl, WR = F ? F[1] : S.wr, dx = Math.abs(x - X0), sml = D.shr * ss(9, 42, dx), ml = Math.min(1.1, (S.point ? S.run ? baySoft(S.x - x) : mellow(x - S.x) : 0) + sml), up = x >= (w.xb_L + w.xb_R) * .5, p = up ? x - w.xb_L : w.xb_R - x, e = chan(S, x), bE = shoreB(crestZ(w, x), x), k0 = Math.exp(-Math.pow(Math.max(p - 2, 0) / ((up ? WR : WL) * (1 - .42 * D.shr) * (1 - .55 * ml)), 1.6)) * w.grow * (1 - .16 * ml - .26 * sml), bp = D.bump * (F ? F[6] : S.bp);
  const bump = .34 * w.bm * bp * Math.exp(-(p + 1) * (p + 1) / 130) * (1 - k0) + .10 * bp * w.grow * Math.exp(-(p - 3.5) * (p - 3.5) / 22), hg = (F ? F[3] : S.hg) * Math.exp(-Math.pow((x - X0) / (F ? x < X0 ? F[4] : F[5] : S.sg), 2)) * (.45 * w.bm + .55 * w.grow) * (1 - bE);
  let kk = k0, a = Math.min(1, w.on * 1.7) * (S.run ? Math.min(1, S.lipV * cliffLip(S.x - x)) : S.lipV) * (1 - .60 * ml) * clamp(1 - p / (S.Lp * (F ? F[7] : 1)), 0, 1), b = ss(.45, 1, w.on) * ss(0, 1, (-p - S.Lt) / (w.H * 1.3 + 2)); const s = w.sc_L || w.sc_R;
  if (s) { const g = (1 - ss(s.hw * .55, s.hw, Math.abs(x - s.x))) * s.fade, g2 = (1 - ss(s.hw * .8, s.hw * 1.7, Math.abs(x - s.x))) * s.fade; kk = Math.max(kk, g2 * SEC_STEEP(s.t)); a = Math.max(a, g * (.13 * SEC_STEEP(s.t) + .87 * SEC_LIP(s)) * S.lipV); b = Math.max(b, g * SEC_FOAM(s)); } // a section ahead closes out
  if ((up ? WR : WL) < 9) a *= ss(1, -5, p); // the side where it does not peel: no lip
  kk = lerp(bE, kk, e); a *= e; b = lerp(bE, b, e);
  return { H: w.H * (1 + D.shr * (.24 * Math.sin(x * .075 + w.ph) + .20 * Math.sin(x * .171 + w.ph * 2))) * (D.bs + (1 - D.bs) * kk + (bump + hg) * e) * (1 - ss(1110, 1210, x)) * (1 - ss(640, 720, -x)), tb: S.tb, st: 0.06 + 0.94 * kk, a: Math.max(a, 0.02 * kk), b, p, q: lerp(-60, p, e), e }; // q = p for the height of the white water, the same on both sides of a channel
}
/* how hard white water hits: height, weaker near the beach and with a short period */
const foamKick = (h, z) => h * lerp(.35, 1, ss(-35, -120, z)) * lerp(.55, 1.05, ss(8.5, 15, SW.per));
/* turbulence behind the foam front drags everything towards the beach, metres per second. k = 1 at the surface, less when deep */
function foamPull(x, z, k) { let v = 0; for (const w of waves) { if (!w.broken) continue; const s = crestZ(w, x) - z; if (s < -1 || s > D.fz) continue; const c = section(w, x); if (c.b < .5) continue; v = Math.max(v, D.c * .42 * (1 - Math.max(s, 0) / D.fz) * clamp(foamKick(boreH(c.H, c.q), z) / .95, .06, 1.25)); } return v * k * DF().drag; }
const boreH = (H, p) => H * D.fm * (p < 0 ? Math.exp(p / D.fl) : 1); // height of the white water, p = distance ahead of the curl
const faceW = c => lerp(D.sw, c.H * D.fwk, c.st), throwW = c => c.H * (1.12 + .40 * c.a) * (1 + .38 * c.tb); // throwW = how far the lip flies
/* height of the open face at distance q in front of the crest (ignores the thrown lip above it) */
function faceY(c, q) {
  let y; const th0 = 0.12 * c.H * ss(0, 0.15, c.a);
  if (q < 0) { const bw = lerp(D.sw * 1.1, c.H * 2 + 1.5, c.st); y = c.H * Math.exp(-q * q / (bw * bw)); }
  else { const fw = faceW(c), t = q / fw, dip = -0.07 * c.H * c.st * Math.sin(Math.PI * clamp((t - 0.45) / 0.8, 0, 1)); y = (t < 1 ? lerp(0.5 + 0.5 * Math.cos(Math.PI * t), Math.pow(1 - t, D.fx + 0.5 * c.a), c.st) * (c.H - th0) : 0) + dip; }
  if (c.b > 0) { const hb = boreH(c.H, c.q), wb = hb * (1.05 + 2.1 * D.mush) + 0.4, g = q < 0 ? hb * Math.exp(-q * q / ((14 + hb * 6) * D.fb)) : hb * Math.pow(Math.max(1 - (q / wb) ** 2, 0), .5 + 1.1 * D.mush); y = lerp(y, g, c.b); }
  return y;
}
const bumps = (x, z) => .055 * Math.sin(x * 2.1 + G.t * 2.6 + z * 1.3) + .050 * Math.sin(z * 2.4 - G.t * 3 + x * .9) + .035 * Math.sin(x * 3.7 - z * 1.9 + G.t * 3.4); // short wind waves, only with onshore wind
function chopY(x, z) { return D.chop * (0.045 * Math.sin(x * .8 + G.t * 1.6 + z * .3) + 0.04 * Math.sin(z * .55 - G.t * 1.2 + x * .21) + 0.10 * Math.sin(z * .13 + G.t * .55 + x * .05)) + D.on * bumps(x, z); }
/* sea height at a world position */
function seaY(x, z) {
  let y = chopY(x, z);
  for (const w of wavesAt(x)) { const q = z - crestZ(w, x); if (q > -45 && q < 45) y += faceY(section(w, x), q); }
  const d = z - coast(x); return y * ss(4, -14, d) * (1 - .5 * ss(480, 560, x) * ss(-24, -6, d));
}
function seaN(x, z) { const e = 0.35, hx = seaY(x + e, z) - seaY(x - e, z), hz = seaY(x, z + e) - seaY(x, z - e); return V.norm([-hx / (2 * e), 1, -hz / (2 * e)]); }
/* point on the wave face for the rider: m = 0 at the bottom, 1 at the crest, negative = on the flat in front */
function facePoint(w, x, m) { const c = section(w, x), q = (1 - m) * faceW(c); return [x, faceY(c, q) + chopY(x, crestZ(w, x) + q), crestZ(w, x) + q]; }
/* local frame of the face: along the wave, up the face, outward normal */
function faceFrame(w, x, m) {
  const P0 = facePoint(w, x, m), m1 = Math.min(m + 0.06, 1), U = V.norm(V.sub(facePoint(w, x, m1), facePoint(w, x, m1 - 0.12))), A0 = V.norm(V.sub(facePoint(w, x + 0.5, m), facePoint(w, x - 0.5, m)));
  let N = V.norm(V.cross(A0, U)); if (N[1] < 0 || (Math.abs(N[1]) < 0.05 && N[2] < 0)) N = V.mul(N, -1);
  const A = V.norm(V.sub(A0, V.mul(N, V.dot(A0, N))));
  return { P: P0, A, U: V.norm(V.sub(U, V.add(V.mul(N, V.dot(U, N)), V.mul(A, V.dot(U, A))))), N };
}
/* Sets: four waves, one swell period apart, then a lull that is longer the longer the period. In the lull the smaller in-between waves keep coming at the same period and break on the inside. */
const SET = { q: [] }, SET_SIZE = 4;
const setSize = i => [1.06, 1.0, 1.05, .95][i % 4] * rnd(.93, 1.07);
const tween = () => (G.real ? rnd(.42, .66 + .14 * D.shr) : rnd(.30, .42)) * lerp(1, .42, D.lng); // height of the in-between waves
/* superset: every fourth or fifth set is 30 % bigger and breaks further out. SET.fr = sets until the next one.
   superset() = the one that is on its way at this break: T = seconds until its first wave is at the line-up, d = how many metres further out it breaks (negative) */
const FREAK = 1.3, SUPM = 1.14, SUPT = 30; // SUPT = seconds before it reaches the line-up from when on one can tell on the horizon that it is bigger
function superset() { const S = SPOTS[D.si]; let d = 0, T = 99; for (const w of waves) { if (w.m <= SUPM || w.broken) continue; const t = (S.lu - 3 - crestZ(w, S.x)) / D.c; if (t < -4) continue; T = Math.min(T, t); d = Math.min(d, w.bz - S.lu); } return T < 99 ? { T, d } : null; }
function freakSay() { if (DN.on) return; const s = superset(); if (!s || s.T > SUPT || s.T < 8 || G.t - (SET.said || -99) < 60 && G.t >= SET.said || !isPlay()) return; SET.said = G.t; UI.say("Superset!", D.si === 4 ? "It breaks further out. Paddle straight out, now!" : "It breaks further out. Paddle out now, straight or diagonally away from the peak"); }
function queueSet(first) { if (!(SET.fr > 0)) SET.fr = 4 + (Math.random() < .5 ? 1 : 0); const big = --SET.fr === 0 ? FREAK : 1; let t = first; for (let i = 0; i < SET_SIZE; i++) { SET.q.push({ t, m: setSize(i) * big }); t += SW.per * rnd(.90, 1.10); } const end = t + D.lull; for (let u = t; u < end - SW.per * .6; u += SW.per * rnd(.93, 1.08)) SET.q.push({ t: u, m: tween() }); SET.end = end; }
/* fill the ocean as if the swell had been running for a while; the next set wave reaches the line-up after eta seconds */
function seedSea(eta) {
  if (MP.on && MP.seeded) return; // the sea is shared, it goes on
  waves = []; for (const S of SPOTS) S.waves = []; SET.q = []; SET.end = 0; const SPAWN = D.spawn + LINEUP_Z - LINEUP_0 - wrapZ(actor.pos[0]); queueSet(eta - SPAWN / D.c); const past = SET.q.filter(q => q.t < 0); SET.q = SET.q.filter(q => q.t >= 0);
  for (const q of past) put(q.m, -q.t); for (let u = eta - SPAWN / D.c - SW.per; u > -SPAWN / D.c - 30; u -= SW.per * rnd(.93, 1.08)) if (u < 0) put(tween(), -u);
  function put(m, age) { const z = LINEUP_0 - D.spawn + age * D.c, id = addWave(z, m).id; for (const S of SPOTS) inSpot(S.i, 0, () => { const w = waves.find(q => q.id === id); w.z0 = LINEUP_0 - D.spawn; w.amp = ss(0, 105, w.z - w.z0); const zc = crestZ(w, S.x); if (zc > w.bz + 4) { w.grow = w.on = 1; w.broken = true; w.brT = 9; if (!w.F) w.px = S.x; else shoreForm(w); eachDir(d => { w.xb = w.F ? w.cx + d * (w.kd && w.kd !== d ? 0 : 6 + (zc - w.bz) / D.c * D.Vp * (w.kd ? 1.4 : 2.7)) : S.run ? pathX(w.z - 6 - w.bz + S.lu) : S.x + d * (6 + (zc - w.bz) / D.c * D.Vp); }); } w.H = w.base * w.amp; }); }
  for (const S of SPOTS) inSpot(S.i, 0, () => waves.sort((a, b) => b.z - a.z)); foamSeed();
}
function updateSets(dt) { for (const q of SET.q) q.t -= dt; SET.end -= dt; while (SET.q.length && SET.q[0].t <= 0) addWave(LINEUP_0 - D.spawn, SET.q.shift().m); freakSay(); if (SET.end <= 0) queueSet(0); }
/* seconds until the next unbroken set wave reaches position z */
function nextWaveIn(x, z) { let t = 1e9; for (const w of waves) if (!w.broken && w.m > .8) { const s = z - crestZ(w, x); if (s > 0) t = Math.min(t, s / D.c); } const q = SET.q.find(q => q.m > .8); return Math.min(t, (q ? q.t : Math.max(0, SET.end)) + (z - LINEUP_0 + D.spawn - wrapZ(x)) / D.c); }
/* the line-up nearest to you. At The Point there are two: outside at the cliff, and the easy one in the bay */
const inBay = () => !!SPOTS[D.si].run && !HT.on && !TUT.on && P.x < BAYE, bayZ = x => coast(x) - offsh(x) - 3, luZ = () => inBay() ? bayZ(clamp(P.x, BAYX - 40, BAYX + 40)) + 3 : LINEUP_Z;
/* The Point: the water that the waves push in runs off along the rocks, diagonally into the bay. Strong right at the rocks, weaker at the peak, more after every wave. Everybody drifts */
function drift(x, z) { const S = SPOTS[D.si]; if (!S.run) return null; const d = coast(x) - z, k = ss(540, 680, x) * ss(150, 90, d) * (.24 + .60 * ss(45, 8, d) + .35 * Math.min(1, foamPull(x, z, 1))) * (G.real ? 1 : .5); return k > .01 ? [-.88 * k, .48 * k] : null; }
/* ---------------- foam left on the water ----------------
   A map of the bay, 2.5 m per cell: where white water has been the surface stays white and dissolves within about a minute. 255 = fresh */
const FM = { x0: -650, z0: -470, c: 2.5, nx: 644, nz: 190, a: null, t: 0, row: 0, ver: 0, LIFE: 60 };
function foamAdd(x, z, v) { const i = Math.floor((x - FM.x0) / FM.c), j = Math.floor((z - FM.z0) / FM.c); if (i < 0 || j < 0 || i >= FM.nx || j >= FM.nz) return; const k = j * FM.nx + i; if (FM.a[k] < v) FM.a[k] = v; }
function foamMap(dt) { // called for all spots together
  if (!FM.a) FM.a = new Uint8Array(FM.nx * FM.nz); FM.t += dt; if (FM.t < .2) return; const T = FM.t; FM.t = 0; FM.ver++;
  FM.acc = (FM.acc || 0) + 255 * T / FM.LIFE; const k = Math.floor(FM.acc); FM.acc -= k; if (k) { const a = FM.a; for (let i = 0; i < a.length; i++) a[i] = a[i] > k ? a[i] - k : 0; } // even fade: gone after 60 s
  if (typeof SHARPS !== "undefined" && actor.pos[0] > 520) for (const L of [SHARPS, BLOBS, PATHB]) for (const [x, z, r, t] of L) if (t > 0 && Math.random() < .5) for (let q = 0; q < 4; q++) { const a = rnd(6.28), k = r * .7 + rnd(-.2, .9); foamAdd(x + Math.cos(a) * k, z + Math.sin(a) * k, 130); }
  if (typeof BOULD !== "undefined") for (const [x, z, r, t] of BOULD) if (t > -.5) for (let q = 0; q < 6; q++) { const a = rnd(6.28), k = t > 0 ? r + rnd(-.4, 1.2) : rnd(0, r); foamAdd(x + Math.cos(a) * k, z + Math.sin(a) * k, t > 0 ? 150 : 60); } // the water is always moving around the boulders
  for (const S of SPOTS) for (const w of S.i === D.si ? waves : S.waves) { if (!w.broken || w.on < .4) continue; const i0 = Math.max(0, Math.floor((S.a - FM.x0) / FM.c)), i1 = Math.min(FM.nx - 1, Math.floor((S.b - FM.x0) / FM.c)); for (let i = i0; i <= i1; i++) { const x = FM.x0 + (i + .5) * FM.c, c = section(w, x), h = c.H * c.b; if (h < .22) continue; const z = crestZ(w, x), v = 255 * clamp(.45 + .45 * h, 0, 1); for (let q = -2.5; q <= 1; q += 2.5) foamAdd(x, z + q, v); } }
}
/* the swell has been running for a while already: fill the places where it breaks */
function foamSeed() { if (!FM.a) FM.a = new Uint8Array(FM.nx * FM.nz); FM.a.fill(0); FM.ver++; for (const S of SPOTS) for (let i = 0; i < FM.nx; i++) { const x = FM.x0 + (i + .5) * FM.c; if (x < S.a || x >= S.b) continue; const bz = S.lu + 8 - wrapZ(x), s = Math.abs(x - S.x), e = chan(S, x); for (let j = 0; j < FM.nz; j++) { const z = FM.z0 + (j + .5) * FM.c, d = S.run ?  z - coast(x) + offsh(x) - 8 : z - bz - s * D.c / S.Vp, on = Math.max(ss(0, 10, d) * e, S.run ? ss(-34, -10, z - coast(x)) : shoreB(z, x)); if (on > .02) FM.a[j * FM.nx + i] = 255 * on * (.30 + .45 * ((z * .0137 * (60 / Math.max(20, D.c * SW.per)) * 60 / 60 + i * .002) % 1 + 1) % 1); } } }
function updateWaves(dt) {
  foamMap(dt);
  if (!G.title || G.menu) updateSets(dt); const me = D.si; for (const S of SPOTS) inSpot(S.i, 0, () => spotWaves(dt, S, S.i === me));
}
function spotWaves(dt, S, mine) {
  const x = mine ? actor.pos[0] : S.x, xs = S.x, sea = mine && (G.state === "PADDLE" || G.state === "RIDE" || G.state === "CARD" || G.state === "KICK" || G.state === "BAIL");
  for (const w of waves) {
    const hold = R && R.w === w && R.early && R.eT < .8, rid = (w.ridden_L || w.ridden_R) && !hold; w.age += dt; w.z += D.c * dt; if (w.F) shoreForm(w); eachDir(() => updateSection(w, dt)); w.amp = Math.max(w.amp, ss(0, 105, w.z - w.z0)); const zc = crestZ(w, xs), zl = w.z;
    /* short period: about a third of the waves never make it. The bump comes up, and before it breaks it sinks away again */
    const fz = w.fiz && !rid && !w.broken ? ss(w.bz - 34, w.bz - 6, zc) : 0; if (fz) { w.fd = Math.min(w.fd === undefined ? 1 : w.fd, 1 - .72 * fz); w.grow = Math.min(w.grow, lerp(1, .22, fz)); if (fz > .9) { w.fiz = 0; w.m = Math.min(w.m, .45); w.bz = breakZ(.32, S); w.px = undefined; w.grow = .2; } }
    if (hold) w.grow = Math.min(1, w.grow + dt * .25); if (rid) w.grow = Math.min(1, w.grow + dt * .8); else w.grow = Math.max(w.grow, ss(w.bz - lerp(35 + SW.per * 3, 36, D.shr), w.bz - lerp(5, 3, D.shr), zc) * (1 - .75 * fz));
    w.bm = Math.max(w.bm, ss(w.bz - lerp(115, 54, D.shr), w.bz - lerp(62, 20, D.shr), zc)) * (1 - fz * dt * 1.2); // the bump shows long before the wave gets steep
    // where the peak forms: always over the same reef or bank, but never exactly the same place. Somebody waiting close by gets it right next to him
    if (w.F) w.px = w.cx; else if (!w.broken && w.px === undefined && zc > w.bz - 60) { let who = sea && Math.abs(actor.pos[2] - w.bz) < 28 && Math.abs(x - S.x) < S.wob + 16 ? { x, d: D.dir } : null; if (MP.on) who = MP.peak(w, S, who); w.px = who ? clamp(who.x + who.d * (-7.5 + w.u * (G.real ? 6 : 4)), S.x - S.wob - 8, S.x + S.wob + 8) : S.x + w.u * S.wob; }
    if (!w.broken && !rid && w.px !== undefined) { w.xb_L = damp(w.xb_L, w.px, 1.5, dt); w.xb_R = damp(w.xb_R, w.px, 1.5, dt); }
    if (zc > w.bz + 1.5 || rid) { w.on = Math.min(1, w.on + dt / 1.4); w.broken = true; w.brT = (w.brT || 0) + dt; eachDir(() => { if (w.sh) { const d = clamp(w.sh, -14 * dt, 14 * dt); w.sh -= d; w.xb += d; } }); }
    if (w.broken) eachDir(dir => { const my = R && R.w === w && D.dir === R.dir; w.xb += dir * D.Vp * (w.F ? shoreV(w, dir) : S.run ? runV(S.x - w.xb) + clamp((w.xb - pathX(crestZ(w, w.xb) - w.bz + S.lu)) * .05, -.12, .6) : S.point ? G.real ? pointV(w.xb - S.x) : lerp(.9, pointV(w.xb - S.x), .5) : 1) * dt * (my && R.t < 2.8 && !R.dr && S.v < 2 ? lerp(1, ss(3, 8, R.p), ss(2.8, 2, R.t)) : 1) /* a clean take-off: time to get going before the curl is there */ * (my && !(R.snD && R.bog > .35) /* after a snap too low the curl does not wait for her */ ? 1 - (.5 * ss(.8, 1.35, Math.abs(R.th)) * ss(9, 3, R.p) + .45 * ss(6, 2, R.p) * (R.t - (R.snT || -9) < 1.6 ? 1 : 0) * (Math.abs(R.th) > 1.35 ? 0 : 1)) * (S.v > 1.1 ? .6 : 1) : 1) * (0.4 + 0.6 * w.on) * w.v1 * (1 + w.a1 * Math.sin(w.age * w.f1 + w.sd) + 0.10 * Math.sin(w.age * 1.7 + w.sd * 2)); }); // sections race and back off
    if (w.broken && w.m > SUPM && S.dirs.length < 2 && !S.run) { if (S.dirs[0] < 0) w.xb_L = Math.min(w.xb_L + 7 * dt, S.x + 24); else w.xb_R = Math.max(w.xb_R - 7 * dt, S.x - 24); } /* a superset wave breaks on both sides of the peak: nobody sits safe on the shoulder */
    if (S.run && w.broken) w.xb_L = Math.min(w.xb_L + 9 * dt, 1040); // behind the peak it only breaks against the cliff: nothing but white water
    if (mine && R && R.w === w && R.eK && R.t < 4.5) { const p = D.dir * (R.x - w.xb); if (p > 6) w.xb += D.dir * Math.min((p - 6) * 1.6, 9) * ss(.2, 1, R.t) * dt; } // early take-off: she waits on the soft wall and it stands up right next to her
    w.dec = Math.max(0, Math.min(w.dec, hMax(w) / (w.base * Math.max(w.amp, .05)))); w.H = w.base * w.amp * w.dec * (w.fd || 1);
  }
  waves = waves.filter(w => w.z < 4 + 34 && (w.H > 0.14 || w.amp < 1)); while (waves.length > 26) waves.splice(waves[0].ridden_L || waves[0].ridden_R ? 1 : 0, 1);
}
