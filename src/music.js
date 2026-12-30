"use strict";
/* music.js - background music. Add a file to music/ and to TRACKS to get another track.
   Chosen in the settings; N goes track 1, 2, 3 ... off. A track that has ended is followed by a short silence and then the next one. */
const TRACKS = ["music/track1.mp3", "music/track2.mp3", "music/track3.mp3"], MUSIC_VOL = .20, MUSIC_GAP = 12;
/* the menu has its own music, it loops. bpm and first = beats per minute and time of the first beat: the surfer in the showroom nods and taps her foot to it */
const MENU_TRACK = { src: "music/menu.mp3", vol: .85, bpm: 120, first: .04 };
const MU = { n: 0, el: null, vol: 0, gap: 0, woke: false, menu: null, mvol: 0, bt: 0 }; // el = music while surfing, menu = in the menu
try { const s = localStorage.getItem("surfgame.music"); if (s !== null && isFinite(s)) MU.n = clamp(Math.round(+s), -1, TRACKS.length - 1); } catch (e) { }
const musicLabel = () => UI.icons(); // shown in the settings
const inMenu = () => G.title && !MU.pre; // pre = a track was just chosen in the settings of the menu: play it until the settings are closed
const plays = (e, on) => { if (!e) return; if (on && e.paused) { const p = e.play(); if (p) p.catch(() => { }); } else if (!on && !e.paused) e.pause(); };
function musicInit() {
  if (MU.el) return; MU.el = new Audio(TRACKS[Math.max(MU.n, 0)]); MU.el.addEventListener("ended", () => { if (MU.n >= 0) MU.gap = MUSIC_GAP; }); MU.menu = new Audio(MENU_TRACK.src); MU.menu.loop = true; MU.el.volume = MU.menu.volume = 0;
  for (const e of [MU.el, MU.menu]) { e.muted = true; const p = e.play(); if (p) p.then(() => { e.muted = false; if (e === (inMenu() ? MU.el : MU.menu) || MU.n < 0) e.pause(); }).catch(() => { e.muted = false; }); } // an iPhone only lets a sound start later if it was started once by a touch
}
/* the music goes through the same filter as all other sounds, so it gets dull under water. Not possible when the game is opened as a file: then it only gets quieter */
function musicWire() { if (MU.g || !AC || !AU.lp || location.protocol === "file:") return; MU.g = [MU.el, MU.menu].map(e => { const g = AC.createGain(); g.gain.value = 0; AC.createMediaElementSource(e).connect(g); g.connect(AU.lp); e.volume = 1; return g; }); }
const musicVol = (i, v) => { v = clamp(v, 0, 1); if (MU.g) MU.g[i].gain.setTargetAtTime(v, AC.currentTime, .03); else (i ? MU.menu : MU.el).volume = v; };
function musicPlay() { musicInit(); MU.gap = 0; if (MU.n < 0) { MU.el.pause(); MU.menu.pause(); return; } MU.el.src = TRACKS[MU.n]; MU.vol = 0; musicVol(0, 0); if (!inMenu()) plays(MU.el, true); }
const musicNext = () => musicSet(MU.n + 1 >= TRACKS.length ? -1 : MU.n + 1);
function musicSet(n) { MU.woke = true; MU.n = n; if (G.title && n >= 0) MU.pre = 1; try { localStorage.setItem("surfgame.music", MU.n); } catch (e) { } musicPlay(); musicLabel(); }
/* browsers only allow sound after the first click or key */
function musicWake(e) { if (MU.woke) return; MU.woke = true; audioInit(); musicInit(); }
/* quieter under water and in the pause menu, gone when the sound is off. From the menu into the water one fades into the other */
function musicTick(dt) {
  PA.tick(dt); if (!MU.el) return; dt = Math.min(dt, .1); if (MU.pre && (!MENU.optOn || !G.title)) MU.pre = 0; if (MU.n < 0) { plays(MU.el, false); plays(MU.menu, false); return; }
  if (!inMenu() && MU.gap > 0 && (MU.gap -= dt) <= 0) { MU.n = (MU.n + 1) % TRACKS.length; musicPlay(); musicLabel(); }
  const m = inMenu(), v = !soundOn ? 0 : MUSIC_VOL; MU.mvol = damp(MU.mvol, m ? v * MENU_TRACK.vol : 0, m ? 2 : 3.5, dt); MU.vol = damp(MU.vol, m || HT.on ? 0 : v * (G.paused ? .4 : MU.g ? 1 : cam.under ? .3 : 1), m ? 3.5 : 2.5, dt); musicWire(); musicVol(0, MU.vol); musicVol(1, MU.mvol);
  if (document.hidden) return; plays(MU.menu, m || MU.mvol > .01); if (MU.gap <= 0) plays(MU.el, !m && !HT.on || MU.vol > .01); // out of the menu it goes on where it stopped
  const on = m && soundOn && !MU.menu.paused && MU.menu.currentTime > 0; MU.beat = damp(MU.beat || 0, on ? 1 : 0, 3, dt); if (on) { const c = MU.menu.currentTime; MU.bt += dt; MU.bt = Math.abs(c - MU.bt) > .15 ? c : MU.bt + (c - MU.bt) * .12; } // smooth clock that follows the playback
}
/* where we are in the beat: p 0..1 (0 = on the beat), k = accent (every second beat), a = how much she moves */
const menuBeat = () => { const b = (MU.bt - MENU_TRACK.first) * MENU_TRACK.bpm / 60, n = Math.floor(b); return { b, p: b - n, k: n & 1 ? 1 : .75, k1: n & 1 ? .75 : 1, a: MU.beat || 0 }; };
addEventListener("pointerdown", musicWake, true); addEventListener("keydown", musicWake, true);
document.addEventListener("visibilitychange", () => { if (document.hidden) { plays(MU.el, false); plays(MU.menu, false); } }); // comes back with musicTick
