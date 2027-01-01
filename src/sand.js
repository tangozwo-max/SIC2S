"use strict";
/* sand.js - on the beach. The action button puts the board down in the sand: first the board, then the leash comes off. Then she runs around freely, and the button makes her fool around (TRICKS). Back at the board: leash on first, then the board under the arm.
   P.sd = { m: "down" | "free" | "up", t, B = the board as it lies there, off = leash is off, tr = the running trick } */
const SAND = (() => {
  const TAU = Math.PI * 2, mix = (a, b, t) => blendPose(a, b, clamp(t, 0, 1)), sm = (a, b, u) => ss(a, b, u);
  /* standing and running with both arms free (the walk poses hold a board on the right) */
  const loose = (p, run) => Object.assign({}, p, { haR: [-p.haL[0], p.haL[1], .06 + (.26 + .1 * run) * Math.sin(P.gait) * P.stride], elR: [-.4, -.2, -1] });
  const stand = () => Object.assign(loose(poseWalk(0, 0), 0), { haR: [-.25, .86, .06] });
  const squat = (o = {}) => Object.assign({}, stand(), { pel: [0, .40, -.22], che: [0, .74, .10], head: [0, .95, .24], look: V.norm([0, -.75, .65]), haL: [.16, .30, .30], haR: [-.16, .30, .30], knL: [.35, .3, 1], knR: [-.35, .3, 1], sp: [0, .02, -.05], ftL: [.12, .02, .04], ftR: [-.12, .02, .0] }, o);
  const ankle = w => squat({ che: [-.04, .68, .14], head: [-.05, .86, .30], look: V.norm([-.25, -.85, .4]), haL: [-.05, .13 + .02 * w, .10], haR: [-.20, .13 - .02 * w, .02], elL: [1, .1, .3], elR: [-1, .2, 0] });
  const lay = () => squat({ pel: [.10, .58, -.20], che: [-.10, .86, .14], head: [-.16, 1.04, .30], look: V.norm([-.7, -.8, .4]), haR: [-.50, .36, .22], haL: [-.18, .44, .40], elR: [-1, .3, -.3] });
  const star = (o = {}) => Object.assign({}, stand(), { pel: [0, .98, 0], che: [0, 1.42, .01], head: [0, 1.60, .03], look: [0, .1, 1], hipAx: [1, 0, 0], shAx: [1, 0, 0], haL: [.36, 1.90, 0], haR: [-.36, 1.90, 0], elL: [1, 0, -.2], elR: [-1, 0, -.2], ftL: [.52, .20, 0], ftR: [-.52, .20, 0], knL: [.3, 0, 1], knR: [-.3, 0, 1], toL: V.norm([.8, -.2, .5]), toR: V.norm([-.8, -.2, .5]), sp: [0, 0, 0] }, o);
  const tuck = () => Object.assign({}, stand(), { pel: [0, .46, -.17], che: [0, .70, .13], head: [0, .74, .36], look: V.norm([0, -.9, -.2]), sp: [0, .07, -.07], haL: [.20, .26, .34], haR: [-.20, .26, .34], elL: [1, .2, 0], elR: [-1, .2, 0], ftL: [.10, .10, .10], ftR: [-.10, .10, .10], knL: [.15, .9, 1], knR: [-.15, .9, 1], toL: V.norm([0, -.3, 1]), toR: V.norm([0, -.3, 1]) });
  const sit = w => Object.assign({}, stand(), { pel: [0, .12, -.20], che: [.05 * Math.sin(w), .56, -.30 + .04 * Math.cos(w)], head: [.10 * Math.sin(w), .74, -.24 + .06 * Math.cos(w)], look: V.norm([.5 * Math.sin(w), .1, 1]), haL: [.34, .05, -.42], haR: [-.34, .05, -.42], elL: [.6, .2, -1], elR: [-.6, .2, -1], ftL: [.22, .06, .58], ftR: [-.22, .06, .58], knL: [.2, 1, .1], knR: [-.2, 1, .1], toL: V.norm([.3, 1, .2]), toR: V.norm([-.3, 1, .2]), sp: [0, 0, -.03] });
  /* f(u) gives the pose and how the whole body turns: pit = forward over the head, rol = sideways like a wheel, yaw = round herself, h = height of the jump. T = seconds, d = metres forwards, fly = no steps in between */
  const TRICKS = {
    wheel: { n: "Cartwheel", T: 1.25, d: 2.3, f: u => { const s = sm(0, .2, u) * sm(1, .82, u); return { p: mix(stand(), star(), s), rol: TAU * sm(.08, .92, u), yaw: Math.PI / 2 * sm(0, .16, u) * sm(1, .86, u) }; } },
    roll: { n: "Purzelbaum", T: 1.35, d: 2.0, f: u => ({ p: mix(mix(stand(), squat({ haL: [.2, .05, .45], haR: [-.2, .05, .45] }), sm(0, .18, u) * sm(1, .84, u)), tuck(), sm(.14, .28, u) * sm(.86, .74, u)), pit: TAU * sm(.12, .88, u) }) },
    back: { n: "Backflip", T: 1.3, d: -.7, f: u => { const q = clamp((u - .28) / .48, 0, 1), a = sm(0, .2, u) * sm(.30, .24, u) + sm(.70, .78, u) * sm(1, .84, u), up = sm(.24, .31, u) * sm(.42, .34, u); return { p: mix(mix(mix(stand(), squat({ haL: [.3, .5, -.35], haR: [-.3, .5, -.35] }), a), star({ ftL: [.1, .06, 0], ftR: [-.1, .06, 0] }), up), tuck(), sm(.34, .44, u) * sm(.74, .64, u)), pit: -TAU * sm(.02, .98, q), h: 1.15 * 4 * q * (1 - q) }; } },
    front: { n: "Front flip", T: 1.2, d: 2.6, f: u => { const q = clamp((u - .22) / .52, 0, 1), a = sm(0, .16, u) * sm(.25, .2, u) + sm(.68, .76, u) * sm(1, .84, u); return { p: mix(mix(stand(), squat(), a), tuck(), sm(.26, .38, u) * sm(.74, .62, u)), pit: TAU * q, h: 1.0 * 4 * q * (1 - q) }; } },
    hand: { n: "Handstand", T: 3.4, d: 1.5, f: (u, t) => { const s = sm(0, .12, u) * sm(1, .90, u), w = sm(.18, .28, u) * sm(.84, .74, u), g = Math.sin(t * 7), l = .34 * Math.sin(t * 3.1) * w; return { p: mix(stand(), star({ haL: [.20, 1.93 - .07 * w * Math.max(0, g), .10 * g * w], haR: [-.20, 1.93 - .07 * w * Math.max(0, -g), -.10 * g * w], ftL: [.12, .09, l], ftR: [-.12, .09, -l], look: [0, .5, 1] }), s), pit: Math.PI * (sm(.05, .17, u) - sm(.84, .96, u)) + .10 * Math.sin(t * 2.3) * w }; } },
    star: { n: "Star jump", T: 1.1, d: 0, f: u => { const q = clamp((u - .26) / .46, 0, 1), a = sm(0, .18, u) * sm(.30, .24, u) + sm(.68, .76, u) * sm(1, .84, u); return { p: mix(mix(stand(), squat({ haL: [.3, .4, -.3], haR: [-.3, .4, -.3] }), a), star({ haL: [.62, 1.72, 0], haR: [-.62, 1.72, 0], ftL: [.56, .34, 0], ftR: [-.56, .34, 0] }), sm(.28, .42, u) * sm(.74, .60, u)), yaw: TAU * sm(0, 1, q), h: .85 * 4 * q * (1 - q) }; } },
    crab: { n: "Crab dance", T: 3.0, d: 0, side: 1, f: (u, t) => { const s = sm(0, .12, u) * sm(1, .9, u), b = Math.abs(Math.sin(t * 8)), c = .05 * Math.sin(t * 16), l = Math.sin(t * 8); return { p: mix(stand(), squat({ pel: [.05 * l, .44 + .05 * b, -.14], che: [.03 * l, .84 + .05 * b, .02], head: [.05 * l, 1.05 + .05 * b, .10], look: V.norm([.3 * l, 0, 1]), haL: [.50 + c, 1.18 + .06 * l, .14], haR: [-.50 - c, 1.18 - .06 * l, .14], elL: [1, -.9, 0], elR: [-1, -.9, 0], ftL: [.36, .02 + .07 * Math.max(0, l), .05], ftR: [-.36, .02 + .07 * Math.max(0, -l), .05], knL: [1, .2, .6], knR: [-1, .2, .6], toL: V.norm([.8, 0, .6]), toR: V.norm([-.8, 0, .6]) }), s) }; } },
    oops: { n: "Purzel… oops", T: 3.2, d: 1.7, f: (u, t) => { const r = sm(.04, .36, u); return { p: mix(mix(mix(stand(), tuck(), sm(.02, .13, u)), sit(t * 5), sm(.32, .40, u)), squat(), sm(.80, .88, u)).pel && mix(mix(mix(mix(stand(), tuck(), sm(.02, .13, u)), sit(t * 5), sm(.32, .40, u)), squat(), sm(.78, .88, u)), stand(), sm(.88, 1, u)), pit: TAU * r }; } },
    angel: { n: "Sand angel", T: 4.0, d: 0, f: (u, t) => { const s = sm(0, .16, u) * sm(1, .86, u), w = .5 - .5 * Math.cos((t - .7) * 4.6), a = lerp(.25, 2.6, w * s); return { p: mix(stand(), star({ haL: [.185 + Math.sin(a) * .54, 1.42 - Math.cos(a) * .54, .0], haR: [-.185 - Math.sin(a) * .54, 1.42 - Math.cos(a) * .54, .0], ftL: [.10 + .34 * w, .14, 0], ftR: [-.10 - .34 * w, .14, 0], look: [0, .2, 1] }), s), pit: -Math.PI / 2 * sm(.03, .17, u) * sm(1, .87, u) }; } }
  };
  const KEYS = Object.keys(TRICKS), BODY = [["ftL", .02], ["ftR", .02], ["haL", .03], ["haR", .03], ["head", .13], ["che", .13], ["pel", .12]];
  let bag = [], last = "";
  /* the body as a matrix: turned as the trick says, and always exactly on the sand, whatever part touches it */
  function turned(q, X, Z, x, z) {
    const g = landH(x, z), ya = q.yaw || 0, pi = q.pit || 0, ro = q.rol || 0, k = TALL.me, U = [0, 1, 0], c = Math.cos, s = Math.sin, comb = (a, p, b, r) => V.add(V.mul(a, p), V.mul(b, r));
    let bx = comb(X, c(ya), Z, s(ya)), bz = comb(Z, c(ya), X, -s(ya)), by = U; { const y = comb(by, c(pi), bz, s(pi)), zz = comb(bz, c(pi), by, -s(pi)); by = y; bz = zz; } { const y = comb(by, c(ro), bx, s(ro)), xx = comb(bx, c(ro), by, -s(ro)); by = y; bx = xx; }
    const at = v => V.add(V.add(V.mul(bx, v[0] * k), V.mul(by, v[1] * k)), V.mul(bz, v[2] * k)), C = at([q.p.pel[0] * .5, q.p.pel[1], q.p.pel[2] * .5]); let lo = 9, who = ""; for (const [n, r] of BODY) { const y = at(q.p[n])[1] - r * k; if (y < lo) { lo = y; who = n; } }
    return { M: M4.basis(bx, by, bz, [x - C[0], g + (q.h || 0) - lo, z - C[2]]), who, g };
  }
  const puff = (x, z, n) => { const g = landH(x, z); for (let i = 0; i < n; i++) emit(3, [x + rnd(-.25, .25), g + .05, z + rnd(-.25, .25)], [rnd(-.8, .8), rnd(.3, 1.3), rnd(-.8, .8)], rnd(.05, .13), .6, .5, .25, 3); };
  const ok = (x, z) => landH(x, z) > .12 && groundH(x, z) < 7 && z < 42 && Math.hypot(x - 26, z - 20) > 4.5;
  return {
    TRICKS, can: () => G.state === "WALK" && !G.auto && !TUT.on && !TRN.on && !HT.battle && !P.noB && !P.loose && !P.kn && P.jump < 0 && P.wk > .95,
    /* only sand around her: no water for a jump */
    dry: () => landH(P.x, P.z) > .12 && pathTop(P.x, P.z) < .2, close: () => !!P.sd && Math.hypot(P.sd.x - P.x, P.sd.z - P.z) < 1.9,
    label() { const q = P.sd; return q ? q.m !== "free" ? "" : this.close() && !q.tr ? "Grab board" : "Fool around" : this.can() && this.dry() ? "Drop board" : ""; },
    act() {
      const q = P.sd; if (!q) { if (!this.can() || !this.dry()) return false; const s = Math.sin(P.psi), c = Math.cos(P.psi), x = P.x + c * .62 + s * .15, z = P.z + s * .62 - c * .15, N = V.norm([landH(x - .5, z) - landH(x + .5, z), 1, landH(x, z - .5) - landH(x, z + .5)]), F = [s, 0, -c]; P.sd = { m: "down", t: 0, x, z, psi: P.psi, B: bodyFrame([x, landH(x, z) + .085, z], V.norm(V.sub(F, V.mul(N, V.dot(F, N)))), N), off: BT.nol ? 1 : 0, tr: null }; P.bx = x; P.bz = z; return true; }
      if (q.m !== "free" || P.kn) return true; if (q.tr) { if (q.tr.t > q.tr.K.T * .6) q.next = 1; return true; } if (this.close()) { q.m = "up"; q.t = 0; q.x0 = P.x; q.z0 = P.z; q.p0 = P.psi; return true; } this.fool(); return true;
    },
    fool(k) { const q = P.sd; if (!this.dry()) return; if (!k) { if (!bag.length) { bag = KEYS.slice().sort(() => Math.random() - .5); if (bag[0] === last) bag.push(bag.shift()); if (!this.first) { this.first = 1; bag = ["wheel", "roll", ...bag.filter(a => a !== "wheel" && a !== "roll")]; } } k = bag.shift(); } last = k; const K = TRICKS[k]; q.tr = { K, k, t: 0, x: P.x, z: P.z, v: P.v, who: "" }; P.v = 0; UI.say(K.n, ""); sfx.stroke(); if (Math.random() < .45) { const n = myLine("happy"); MP.ev({ k: "say", n }); UI.speak(VOICES[n].t); clip(n, .5); } },
    busy: () => !!P.sd && (P.sd.m !== "free" || !!P.sd.tr),
    /* before she walks: nobody steers while the board is put down or in the middle of a trick */
    pre() { const q = P.sd; if (!q) return; q.px = P.x; q.pz = P.z; if (this.busy()) { inp.l = inp.r = inp.u = inp.d = inp.q = 0; P.v = 0; } },
    /* after she walked. carry = where the board would be under her arm */
    apply(dt, carry, X, Z, w) {
      const q = P.sd; if (P.kn && q.tr) q.tr = null; actor.board = q.B;
      if (q.m === "free") {
        if (-landH(P.x, P.z) > .6) { P.x = q.px; P.z = q.pz; P.v = 0; actor.pos = [P.x, actor.pos[1], P.z]; if (G.t > (q.h || 0)) { q.h = G.t + 6; UI.say("Without a board?", "Get it first"); } }
        if (P.kn) return; if (!q.tr) { actor.pose = loose(actor.pose, P.run); if (q.next) { q.next = 0; if (!this.close()) this.fool(); } return; }
        const r = q.tr, K = r.K; r.t += dt; const u = Math.min(1, r.t / K.T), d = K.d * (K.d > 0 && r.v > 2.5 ? 1.3 : 1) * sm(.06, .94, u), o = K.side ? .7 * Math.sin(r.t * 2.1) * sm(0, .1, u) * sm(1, .9, u) : 0, x = r.x + Z[0] * d + X[0] * o, z = r.z + Z[2] * d + X[2] * o; if (ok(x, z)) { P.x = x; P.z = z; }
        const f = K.f(u, r.t), t = turned(f, X, Z, P.x, P.z); actor.bodyM = t.M; actor.pose = f.p; actor.pos = [P.x, t.g, P.z]; const air = (f.h || 0) > .06;
        if (!air && (t.who !== r.who || r.air)) { puff(P.x, P.z, r.air ? 14 : 4); if (r.air || t.who === "che" || t.who === "pel") sfx.thud(); else sfx.step(); if (r.air) cam.shake = Math.max(cam.shake, .25); } r.who = t.who; r.air = air; if (r.k === "angel" && u > .2 && u < .84 && Math.random() < dt * 20) puff(P.x + rnd(-.6, .6), P.z + rnd(-.6, .6), 1);
        if (u >= 1) { q.tr = null; P.stride = 0; P.wk = Math.max(P.wk, 1); } return;
      }
      q.t += dt; const t = q.t, wr = Math.sin(t * 15);
      if (q.m === "down") { // the board first, then the leash
        const k = sm(.15, .85, t); actor.board = mixM(carry, q.B, k); let p = mix(w, lay(), sm(0, .6, t)); p = mix(p, ankle(wr), sm(.95, 1.35, t)); actor.pose = mix(p, stand(), sm(2.0, 2.45, t)); if (k > .97 && !q.snd) { q.snd = 1; sfx.thud(); puff(q.x, q.z, 8); } if (t > 1.95 && !q.off) { q.off = 1; sfx.step(); } if (t > 2.45) { q.m = "free"; if (!this.told) { this.told = 1; UI.say("Leash off", TOUCH ? "Run around. The big button: fool around" : "Run around. Space: fool around"); } } return;
      }
      /* up: she steps next to it, leash on, then the board comes under the arm */
      const s = Math.sin(q.psi), c = Math.cos(q.psi), k = sm(0, .45, t); P.x = lerp(q.x0, q.x - c * .62 - s * .15, k); P.z = lerp(q.z0, q.z - s * .62 + c * .15, k); P.psi = q.p0 + wrapPi(q.psi - q.p0) * k; { const s = Math.sin(P.psi), c = Math.cos(P.psi), g = landH(P.x, P.z); actor.X = [-c, 0, -s]; actor.Z = [s, 0, -c]; actor.pos = [P.x, g, P.z]; actor.bodyM = M4.basis(actor.X, [0, 1, 0], actor.Z, actor.pos); }
      let p = mix(k < 1 ? loose(w, 0) : stand(), ankle(wr), sm(.3, .75, t)); if (t > 1.35 && q.off && !BT.nol) { q.off = 0; sfx.step(); } p = mix(p, lay(), sm(1.45, 1.8, t)); const b = sm(1.75, 2.45, t); actor.pose = mix(p, w, b); actor.board = mixM(q.B, carry, b); if (t > 2.5) { P.sd = null; UI.say("Board and leash", "Ready for the water"); }
    },
    step() { if (P.sd && G.state !== "WALK") P.sd = null; }
  };
})();
