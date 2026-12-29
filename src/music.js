"use strict";
/* music.js - background music. Add a file to music/ and to TRACKS to get another track.
   Chosen in the settings; N goes track 1, 2, 3 ... off. A track that has ended is followed by a short silence and then the next one. */
const TRACKS = ["music/track1.mp3", "music/track2.mp3", "music/track3.mp3"], MUSIC_VOL = .20, MUSIC_GAP = 12;
const MU = { n: 0, el: null, vol: 0, gap: 0, woke: false };
try { const s = localStorage.getItem("surfgame.music"); if (s !== null && isFinite(s)) MU.n = clamp(Math.round(+s), -1, TRACKS.length - 1); } catch (e) { }
const musicLabel = () => MENU.optShow(); // shown in the settings
function musicPlay() {
  if (!MU.el) { MU.el = new Audio(); MU.el.addEventListener("ended", () => { if (MU.n >= 0) MU.gap = MUSIC_GAP; }); }
  MU.gap = 0; if (MU.n < 0) { MU.el.pause(); return; } MU.el.src = TRACKS[MU.n]; MU.el.volume = MU.vol = 0; const p = MU.el.play(); if (p) p.catch(() => { });
}
const musicNext = () => musicSet(MU.n + 1 >= TRACKS.length ? -1 : MU.n + 1);
function musicSet(n) { MU.woke = true; MU.n = n; try { localStorage.setItem("surfgame.music", MU.n); } catch (e) { } musicPlay(); musicLabel(); }
/* browsers only allow sound after the first click or key */
function musicWake(e) { if (MU.woke) return; MU.woke = true; musicPlay(); }
/* quieter under water and in the pause menu, gone when the sound is off */
function musicTick(dt) {
  if (!MU.el || MU.n < 0) return; if (MU.gap > 0 && (MU.gap -= dt) <= 0) { MU.n = (MU.n + 1) % TRACKS.length; musicPlay(); musicLabel(); }
  const v = !soundOn ? 0 : MUSIC_VOL * (G.paused ? .4 : cam.under ? .3 : 1); MU.vol = damp(MU.vol, v, 2.5, Math.min(dt, .1)); MU.el.volume = clamp(MU.vol, 0, 1);
}
addEventListener("pointerdown", musicWake, true); addEventListener("keydown", musicWake, true);
document.addEventListener("visibilitychange", () => { if (!MU.el || MU.n < 0 || MU.gap > 0 || !MU.woke) return; if (document.hidden) MU.el.pause(); else { const p = MU.el.play(); if (p) p.catch(() => { }); } });
