# The six boards: what they can do and why (02.01.2027)

Measured in the game (The Reef, 5 ft, she is kept 10 m ahead of the curl):

| Board | Straight, top | Pumping, top | Turning up the face, soft / rail | Paddling |
|---|---|---|---|---|
| 70s gun 10'0 | 42 km/h | 42 | 2.2 / 1.8 s | 13.8 km/h |
| Softy 8'0 | 42 | 42 | 2.2 / 1.9 s | 12.0 |
| Retro twin fish 5'2 | 44 | 50 | 0.6 / 0.8 s | 9.9 |
| Funboard 7'6 | 41 | 43 | 1.5 / 1.3 s | 11.4 |
| Hybrid 5'8 | 35 | 48 | 0.9 / 1.0 s | 9.3 |
| High performance 5'8 | 31 | 52 | 0.7 / 0.8 s | 8.6 |

Values: `MYBOARDS` in `src/surfer.js` (trim, gl, pump, pv = top speed of pumping in m/s, drag, turn, om, pad; `st` = the bars in the menu, taken from the measurements above).

Sources
- GPS over a year, one surfer who rides straight and does not pump: longboard 9'0 5.08 m/s, mid-length 7'6 4.85, shortboard 6'1 4.60 on average (top speed per wave). One surfer, one place, pumping not tested. https://tracksmag.com.au/a-study-of-surfboard-velocity-559996
- Pumping and rail: short flat boards get bursts of speed that long boards do not (shapers' forum, opinions, no figures). https://forum.swaylocks.com/t/board-speed/25927?page=2
- Long boards carry speed through flat sections without pumping, shortboards need it all the time. https://www.rapturecamps.com/learn-to-surf/surf-equipment/board-types
- More rocker = looser and slower. https://www.surfertoday.com/surfing/the-effects-of-surfboard-design-in-wave-performance/amp
- Guns: made for paddle speed, hard to turn. https://redbull.com/za-en/big-wave-surfboards-explained
- More volume = less energy for paddling. https://www.iat.uni-leipzig.de/datenbanken/iks/sponet/Record/4045049

The order is from the sources; the size of the steps is tuned for the game.

## Big waves (02.01.2027)
`TOOBIG` in `src/surfer.js`: up to the first height (ft) a board still catches the wave, from the second on it rolls through under her, and right at the curl she is mostly thrown (`big`, `w.bgU`, `w.bgT` in game.js). Softy 8-11, funboard 9-13, fish 9-12, hybrid 12-15, shortboard 11-14, gun everything. From 15 ft on the menu puts the gun in first. The gun is 10'0 x 22½ x 3½ since 02.01.2027.

## Retro twin fish, control, gun (02.01.2027)
- Fish 5'2 x 21 7/8 x 2 7/16, 33.4 L, wide swallow tail, two wooden keels glassed on (`keels()` in surfer.js), own resin swirl design (shader art 6). Fastest glide of all boards, turns easily, sitting and riding.
- Two slides (`slipStep`, `slideOut` in game.js): first the drift, bump by bump, the tail steps out and bites again (`R.loE` 0..1). If the hard turn goes on, or a second one follows at once, the tail is gone and she falls. Easing the turn or COMPRESS saves it. The steeper the face, the sooner. Standing up at an angle in a steep hollow wave: she slides out, the shortboard holds.
- `plane` = how easily a board gets gliding: steepness needed at 4 ft about .32 for softy, funboard and gun, .37 fish, .50 hybrid, .77 shortboard (1 = vertical lip).
- `flat` = keeps its speed in front of the wave (fish, softy).
- `ctl` = control, shown as a bar instead of drag: shortboard 1, gun .95, hybrid .7, fish .5, funboard .45, softy .3. Little control: the nose wanders at high speed and in big waves. Order from Alessandro, size tuned for the game.
- Gun: takes off at an angle to the shoulder and comes round faster as long as the nose points at the beach (`drop`), and points a little down the face when it runs straight (`crab`). Before, it lay across in front of the wave for 3 s.
- Twin keels: easy to turn in small waves, less hold in steep and big ones. https://www.surfertoday.com/surfing/twin-fin-the-keel-system-that-popularized-fish-surfboards/amp
