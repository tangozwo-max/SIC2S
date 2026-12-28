"use strict";
/* audio.js - every sound is synthesised from noise and a few tones. */
let AC = null, AU = {}, soundOn = true;
function audioInit() {
  if (AC) { if (AC.state === "suspended") AC.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try {
    AC = new C(); const mk = (s, br) => { const b = AC.createBuffer(1, AC.sampleRate * s, AC.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (br) { l = (l + .02 * w) / 1.02; d[i] = l * 3.4; } else d[i] = w; } return b; };
    AU.brown = mk(4, 1); AU.white = mk(2, 0); AU.master = AC.createGain(); AU.master.gain.value = soundOn ? .8 : 0; AU.lp = AC.createBiquadFilter(); AU.lp.type = "lowpass"; AU.lp.frequency.value = 18000; AU.master.connect(AU.lp); AU.lp.connect(AC.destination);
    const loop = (b, t, f) => { const s = AC.createBufferSource(), q = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; s.loop = true; q.type = t; q.frequency.value = f; g.gain.value = 0; s.connect(q); q.connect(g); g.connect(AU.master); s.start(); return g; };
    AU.sea = loop(AU.brown, "lowpass", 620); AU.roar = loop(AU.brown, "lowpass", 260); AU.hiss = loop(AU.white, "bandpass", 5200); AU.tube = loop(AU.brown, "bandpass", 190);
    loadVoices();
  } catch (e) { AC = null; }
}
/* recorded clips from voices.js. Returns false as long as a clip is not ready, then the synthetic sound is used */
const VO = {}; let voiceN = 0;
function loadVoices() { for (const n in VOICES) { if (!VOICES[n].u) continue; const s = atob(VOICES[n].d), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); AC.decodeAudioData(b.buffer, q => { VO[n] = q; }, () => { }); } }
function clip(n, vol = 1, rate = 1, at = 0, far = 0) { const b = VO[n]; if (!AC || !b || !AU.master) return false; const s = AC.createBufferSource(), g = AC.createGain(), f = AC.createBiquadFilter(), t = AC.currentTime + at; s.buffer = b; s.playbackRate.value = rate; f.type = "lowpass"; f.frequency.value = lerp(14000, 2200, far); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(AU.master); s.start(t); return true; }
/* which clip for which situation */
const SAY = { call: ["heymywave", "left1", "mywave", "mine", "yoyo", "left2"], angry: ["outoftheway", "heyhey", "nono", "hey"], sorry: ["sorry", "sorrybro"], me: ["hey", "heyhey", "mywave", "outoftheway", "nono"], woo: ["woo"] };
function pickSay(kind) { const L = SAY[kind].filter(n => D.dir > 0 || !n.startsWith("left")), i = SAY[kind].i = ((SAY[kind].i === undefined ? Math.floor(Math.random() * L.length) : SAY[kind].i) + 1) % L.length; return L[i]; }
const setG = (n, v) => n && n.gain.setTargetAtTime(v, AC.currentTime, .12);
function audioTick() {
  if (!AC || !AU.tube) return; let near = 60; const p = actor.pos; for (const w of waves) { if (w.on > .3) near = Math.min(near, Math.hypot(crestZ(w, p[0]) - p[2], Math.max(0, D.dir * (p[0] - w.xb) - 6))); }
  const n = Math.pow(1 - near / 60, 2), ride = G.state === "RIDE" ? R : null; setG(AU.sea, .16); setG(AU.roar, .05 + .75 * n); setG(AU.hiss, .008 + .05 * n + (ride ? .0035 * ride.v * (1 + 1.5 * Math.abs(ride.bank)) : 0)); setG(AU.tube, ride ? .9 * ride.tube : 0); AU.lp.frequency.setTargetAtTime(cam.under ? 420 : ride && ride.tube > .5 ? 5200 : 18000, AC.currentTime, .06);
}
function burst(f, q, dur, vol, type) { if (!AC || !AU.master) return; const t = AC.currentTime, s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = AU.white; b.type = type || "bandpass"; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .2); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b); b.connect(g); g.connect(AU.master); s.start(t, Math.random()); s.stop(t + dur + .05); }
function tone(f, at, dur, vol) { if (!AC || !AU.master) return; const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain(); o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + dur + .05); }
/* small formant voice: saw wave through three resonances */
function vowel(at, dur, f0, f1, F, vol) {
  if (!AC || !AU.master) return; const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .025); g.gain.setValueAtTime(vol, t + dur * .65); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  F.forEach(([a, b, q, k]) => { const f = AC.createBiquadFilter(), h = AC.createGain(); f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.linearRampToValueAtTime(b, t + dur); h.gain.value = k; o.connect(f); f.connect(h); h.connect(g); }); g.connect(AU.master); o.start(t); o.stop(t + dur + .05);
}
/* softer, more human voice: pulse-like wave with falling harmonics, a little wobble in the pitch, breath noise, five moving formants.
   pts = [[time, pitch], ...], F = [[start Hz, end Hz, width, level], ...] */
let glottis = null;
function voice(at, dur, pts, F, vol, air = .10) {
  if (!AC || !AU.master) return; const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain(), n = AC.createBufferSource(), ng = AC.createGain(), lf = AC.createOscillator(), lg = AC.createGain(); if (!glottis || glottis.ac !== AC) { const N = 40, re = new Float32Array(N), im = new Float32Array(N); for (let i = 1; i < N; i++) im[i] = Math.pow(i, -1.35) * (i % 2 ? 1 : .8); glottis = { ac: AC, w: AC.createPeriodicWave(re, im) }; } o.setPeriodicWave(glottis.w);
  o.frequency.setValueAtTime(pts[0][1], t); for (const [q, f] of pts.slice(1)) o.frequency.linearRampToValueAtTime(f, t + q); lf.frequency.value = 5.4; lg.gain.value = pts[0][1] * .012; lf.connect(lg); lg.connect(o.frequency); n.buffer = AU.white; ng.gain.value = air;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.05, dur * .25)); g.gain.setValueAtTime(vol * .9, t + dur * .55); g.gain.exponentialRampToValueAtTime(.0001, t + dur); n.connect(ng);
  F.forEach(([a, b, bw, k]) => { const f = AC.createBiquadFilter(), h = AC.createGain(); f.type = "bandpass"; f.Q.value = a / bw; f.frequency.setValueAtTime(a, t); f.frequency.linearRampToValueAtTime(b, t + dur * .8); h.gain.value = k; o.connect(f); ng.connect(f); f.connect(h); h.connect(g); }); g.connect(AU.master); for (const q of [o, lf]) { q.start(t); q.stop(t + dur + .05); } n.start(t, Math.random()); n.stop(t + dur + .05);
}
/* breath: noise shaped by the mouth. In = high and thin, out = open "hah" */
function puff(at, dur, F, vol, rise) { if (!AC || !AU.master) return; const t = AC.currentTime + at, s = AC.createBufferSource(), g = AC.createGain(); s.buffer = AU.white; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * rise); g.gain.exponentialRampToValueAtTime(.0001, t + dur); F.forEach(([a, b, q, k]) => { const f = AC.createBiquadFilter(), h = AC.createGain(); f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.linearRampToValueAtTime(b, t + dur); h.gain.value = k; s.connect(f); f.connect(h); h.connect(g); }); g.connect(AU.master); s.start(t, Math.random()); s.stop(t + dur + .05); }
const V_UH = [[620, 600, 90, 1], [1180, 1150, 110, .55], [2500, 2500, 160, .20], [3400, 3400, 220, .10]], V_OH = [[540, 400, 80, 1], [880, 760, 95, .62], [2450, 2350, 160, .12], [3300, 3300, 220, .06]], V_N = [[260, 270, 60, 1], [1350, 1250, 160, .10], [2300, 2300, 200, .06]];
const UH = [[650, 640, 7, 1], [1190, 1170, 10, .55], [2400, 2400, 14, .18]], OH = [[560, 420, 7, 1], [860, 740, 10, .6], [2400, 2350, 14, .12]];
const sfx = {
  uhoh: k => { if (clip("uhoh", 1, k % 2 ? .96 : 1)) return; k %= 3; if (k === 0) { voice(0, .20, [[0, 168], [.06, 182], [.20, 170]], V_UH, 1.5); voice(.33, .55, [[0, 142], [.10, 146], [.55, 104]], V_OH, 1.5); } // uh-oh
    else if (k === 1) { voice(0, .34, [[0, 176], [.10, 186], [.34, 158]], V_OH, 1.4); voice(.44, .10, [[0, 150], [.10, 152]], V_N, 1.3, .02); voice(.52, .72, [[0, 154], [.14, 160], [.72, 98]], V_OH, 1.5); } // oh no
    else voice(0, 1.05, [[0, 128], [.22, 178], [.45, 168], [1.05, 92]], V_OH, 1.5, .16); }, // ohhh
  /* one half of a recorded breath: out or in. Always at its own pitch; only the pauses and the loudness change. Returns its length */
  pant: (out, vol) => { if (out) voiceN++; const n = "breath" + (1 + voiceN % 5), b = VO[n]; if (!AC || !b || !AU.master) return 0; const h = b.duration * .52, s = AC.createBufferSource(), g = AC.createGain(), t = AC.currentTime, d = out ? h : b.duration - h; s.buffer = b; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .05); g.gain.setValueAtTime(vol, t + d - .07); g.gain.linearRampToValueAtTime(.0001, t + d); s.connect(g); g.connect(AU.master); s.start(t, out ? 0 : h, d); return d; },
  cough: k => { if (!clip("cough3", .8 * k)) return; clip("cough1", .7 * k, 1.03, .62); if (k > .9) clip("cough2", .8 * k, .97, 1.2); },
  breath: (out, k) => { if (out) { puff(0, .58, [[820, 640, 2.6, 1], [1350, 1120, 3.2, .6], [2700, 2400, 3, .25]], 1.7 * k, .16); if (k > .8) voice(.02, .34, [[0, 118], [.34, 92]], V_UH, .16 * k, .5); } else puff(0, .46, [[1500, 2300, 1.8, .8], [3300, 4300, 2.2, .5]], .95 * k, .7); },
  // another surfer calls for his wave: 0 hey hey, 1 yeeew, 2 oi. k = loudness by distance
  yell: (n, k) => { const E1 = [[560, 520, 90, 1], [1750, 1900, 130, .8], [2550, 2600, 170, .4], [3500, 3500, 240, .2]], EI = [[520, 340, 80, 1], [1850, 2200, 130, .8], [2600, 2900, 170, .4]], YU = [[330, 360, 70, 1], [2150, 850, 130, .8], [2900, 2300, 180, .3]], OI = [[520, 340, 85, 1], [850, 2100, 120, .8], [2500, 2700, 170, .3]];
    if (n === 0) { voice(0, .26, [[0, 235], [.08, 300], [.26, 250]], EI, 1.5 * k); voice(.34, .42, [[0, 250], [.10, 325], [.42, 225]], EI, 1.7 * k); } else if (n === 1) voice(0, 1.15, [[0, 270], [.35, 430], [.75, 410], [1.15, 300]], YU, 1.6 * k); else if (n === 2) { voice(0, .36, [[0, 230], [.12, 290], [.36, 210]], OI, 1.7 * k); voice(.5, .3, [[0, 240], [.3, 215]], E1, 1.4 * k); } else if (n === 4) { puff(0, .14, [[5200, 5800, 2, 1]], .5 * k, .3); voice(.11, .24, [[0, 205], [.24, 195]], V_OH, 1.2 * k); voice(.36, .30, [[0, 200], [.30, 160]], EI, .9 * k); } // sorry
    else voice(0, .85, [[0, 280], [.12, 345], [.5, 320], [.85, 210]], EI, 1.9 * k); },
  exhausted: () => { if (sfx.pant(true, .42)) return; sfx.breath(false, 1.3); setTimeout(() => { puff(0, .9, [[900, 560, 2.4, 1], [1450, 1000, 3, .6]], 1.5, .12); voice(.03, .75, [[0, 134], [.75, 84]], V_UH, .55, .7); }, 480); }, // groan
  crack: () => { burst(1900, .7, .09, 1.1); burst(700, .8, .22, .9); setTimeout(() => burst(2600, .8, .07, .7), 70); }, thud: () => { burst(90, .8, .35, 1.2); burst(420, .6, .2, .4); }, under: () => burst(380, .8, .45, .30),
  gasp: () => { burst(1700, .8, .75, .45); burst(900, .8, .5, .2); },  step: () => burst(420, .7, .09, .10), stroke: () => burst(1500 + Math.random() * 500, 1.1, .16, .10), splash: k => { burst(900, .5, .5 * k + .15, .5 * k); burst(3200, .6, .35 * k + .1, .2 * k); }, dive: () => { burst(700, .5, .5, .5); burst(240, .5, .9, .5); }, surface: () => burst(2100, .6, .4, .3), rumble: () => burst(130, .6, 1.3, .9), wipe: () => { burst(260, .4, 1.3, 1); burst(1300, .5, .8, .45); }, carve: k => burst(4300, .6, .28, .10 + .14 * k, "highpass"), score: k => { const b = 523; [0, 4, 7].slice(0, 1 + Math.ceil(k * 2)).forEach((s, i) => tone(b * Math.pow(2, s / 12), i * .07, .5, .07)); }, cheer: () => { [0, 4, 7, 12].forEach((s, i) => tone(523 * Math.pow(2, s / 12), i * .08, .7, .07)); } };
