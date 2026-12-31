"use strict";
/* music.js - the music of the menu. It loops there; in the water one only hears the sea, the people and, in a heat, the loudspeakers on the beach (beach.js).
   bpm and first = beats per minute and time of the first beat: the surfer in the showroom nods and taps her foot to it */
const MENU_TRACK = { src: "music/menu.mp3", vol: .42, bpm: 120, first: .04 };
const MU = { on: 1, woke: false, menu: null, mvol: 0, bt: 0 };
try { const s = localStorage.getItem("surfgame.music"); if (s !== null && +s < 0) MU.on = 0; } catch (e) { }
const plays = (e, on) => { if (!e) return; if (on && e.paused) { const p = e.play(); if (p) p.catch(() => { }); } else if (!on && !e.paused) e.pause(); };
function musicInit() {
  if (MU.menu) return; const e = MU.menu = new Audio(MENU_TRACK.src); e.loop = true; e.volume = 0;
  e.muted = true; const p = e.play(); if (p) p.then(() => { e.muted = false; if (!G.title || !MU.on) e.pause(); }).catch(() => { e.muted = false; }); // an iPhone only lets a sound start later if it was started once by a touch
}
/* on a server the music goes through the same volume control as everything else (an iPhone ignores e.volume) */
function musicWire() { if (MU.g || !AC || !AU.lp || location.protocol === "file:") return; const g = MU.g = AC.createGain(); g.gain.value = 0; AC.createMediaElementSource(MU.menu).connect(g); g.connect(AU.lp); MU.menu.volume = 1; }
const musicVol = v => { v = clamp(v, 0, 1); if (MU.g) MU.g.gain.setTargetAtTime(v, AC.currentTime, .03); else MU.menu.volume = v; };
function musicSet(on) { MU.woke = true; MU.on = on; try { localStorage.setItem("surfgame.music", on ? 0 : -1); } catch (e) { } musicInit(); UI.icons(); }
/* Browsers only allow sound after the first touch, click or key. An iPhone counts the moment the finger is lifted, not when it comes down, so every one of these is tried until the music really plays */
const WAKE = ["pointerdown", "pointerup", "touchend", "click", "keydown"];
function musicWake() { MU.woke = true; audioInit(); musicInit(); if (G.title && MU.on && MU.menu.paused) plays(MU.menu, true); if (AC && AC.state === "running" && (!MU.menu.paused || !MU.on || !G.title)) WAKE.forEach(k => removeEventListener(k, musicWake, true)); }
/* some computers allow it right away, for pages one often visits: then it plays from the first moment */
function musicTry() { if (MU.menu || !MU.on) return; const e = new Audio(MENU_TRACK.src); e.loop = true; e.volume = 0; const p = e.play(); if (p) p.then(() => { if (MU.menu) e.pause(); else { MU.menu = e; MU.woke = true; } }).catch(() => { }); }
/* fades out when she goes into the water */
function musicTick(dt) {
  PA.tick(dt); if (!MU.menu) return; dt = Math.min(dt, .1); const m = (G.title || DN.on) && MU.on; MU.mvol = damp(MU.mvol, m && soundOn ? MENU_TRACK.vol : 0, m ? 2 : 3.5, dt); musicWire(); musicVol(MU.mvol); if (document.hidden) return; plays(MU.menu, m || MU.mvol > .005);
  const on = m && soundOn && !MU.menu.paused && MU.menu.currentTime > 0; MU.beat = damp(MU.beat || 0, on ? 1 : 0, 3, dt); if (on) { const c = MU.menu.currentTime; MU.bt += dt; MU.bt = Math.abs(c - MU.bt) > .15 ? c : MU.bt + (c - MU.bt) * .12; } // smooth clock that follows the playback
}
/* where we are in the beat: p 0..1 (0 = on the beat), k = accent (every second beat), a = how much she moves */
const menuBeat = () => { const b = (MU.bt - MENU_TRACK.first) * MENU_TRACK.bpm / 60, n = Math.floor(b); return { b, p: b - n, k: n & 1 ? 1 : .75, k1: n & 1 ? .75 : 1, a: MU.beat || 0 }; };
WAKE.forEach(k => addEventListener(k, musicWake, true)); addEventListener("load", musicTry);
document.addEventListener("visibilitychange", () => { if (document.hidden) plays(MU.menu, false); }); // comes back with musicTick
