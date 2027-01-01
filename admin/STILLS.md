# The stills page

`/stills` (src/stills.js) plays every movement with the real game and takes a picture every 1/15 s (6 steps).
Feedback comes as numbers: **5F-16** = movement 5, F frontside (goes right) or B backside (goes left), picture 16. Without a side: **74-20**.
`#5F-16` behind the address opens the picture.

## From a number to the animation

Time of a picture = (number - 1) / 15 s after the start of the movement (`STL.M[..].set`). `STL.where(m)` gives the state at that moment:
heading `th` (0 along the wave, + up the face), height `m`, the weight of every pose layer, and all joints in body space (x heels, y up, z nose; metres).
`admin/stills_ref.json` holds this for all pictures of the version named in it.

To change a picture: look which layer has the weight there, then change its key frames. Turns are keyed by heading, not by time: take `th` (or `un` in a cutback) of the picture and edit the key next to it.

| layer (weight) | where |
|---|---|
| bottom turn, frontside (`ew`, `tfs`) | EW tables, `poseEwing`, game.js / surfer.js |
| bottom turn, backside (`ewb`) | `BSB` keys th -1.30 to 1.05, surfer.js |
| top turn, frontside (`tfs`; style `es` 0 / 1) | EW tables, surfer.js |
| end of the top turn (`hg` time, `hw` weight) | `HANG`; backside `BSH`, `BSH2` |
| top turn, backside (`tfb`; `tsb` 0 radical, 1 soft) | `BST[0]`, `BST[1]` |
| cutback, frontside (`cw`; part `cu` 1 or 2; `ch` hard; heading `un`) | `CUT[0..3]`, `poseCut` |
| snap (`sn`, `post`) | snap poses in surfer.js |
| tricks on the sand (`trick` name u=0..1) | `SAND.TRICKS`, sand.js |
| talking (`talk` word t=seconds) | `GR.step`, multi.js |
| paddling, sitting, diving (`ph`, `sit`, `chg`, `dive`) | `poseProne`, `armStroke`, `poseSit`, surfer.js |
| walking, running (`gait`, `run`) | `poseWalk`, `poseRun`, surfer.js |

Every movement has a `src` text with the same hint.

## Rules

- Numbers are for ever: never give an old number to another movement, never change `EVERY`, `set` or `f` without need.
- Same input and same random numbers on every device, drawing does not use them.
- A change of the physics can shift a picture a little in time. The joints in the old `stills_ref.json` tell which moment was meant.
