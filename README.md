# Sorry I came 2 surf!

A realistic surf game for the browser, in plain WebGL 2.

Open `index.html` in a browser (needs WebGL 2). No build step, no libraries, no server.

| File | What it holds |
|---|---|
| `src/core.js` | Maths, WebGL helpers, generated textures |
| `src/shaders.js` | Sky, sea, solid objects, spray, the paint of your board (`boardArt`). `WAVE_GLSL` is the wave shape |
| `src/wave.js` | Swell settings (`derive`: lull, foam power and size, swell width from the period), sets (`queueSet`), where waves break (`breakZ`), live waves, JS copy of the wave shape for the physics (keep in step with `WAVE_GLSL`) |
| `src/surfer.js` | Board, poses, inverse kinematics, body mesh. Duck dive: `loadKey` (Space held) and `diveKey` (after release); lying: `poseProne`; waiting: `poseSit`; riding: `poseStand`. Colours and body type of every surfer: `LOOKS_S` (`fem`) |
| `src/body.js`, `src/av_sarah.js`, `src/av_alex.js` | The two avatars you can choose: one skin bent over the joints of the pose, painted skin and suit, hair, blinking and expressions. The data files are made by `tools/avatars` |
| `src/world.js` | Terrain, light presets (`LOOKS`), particles, render pass |
| `src/game.js` | Input, paddling, dive rules, ride physics, scoring, cameras, autopilot |
| `src/swim.js` | Arcade/Simulation values (`DIFF`), energy (`spend`, `rest`), washing machine, swimming up under water, swimming to the board on the leash, diving without the board |
| `src/moves.js` | Sections that close out ahead (`planSection`), riding out over the back (`kick`), bailing (`bail`), lip hits (`lipContact`), broken board and snapped leash (`boardFate`), chicken dive |
| `src/crowd.js` | The other surfers: line-up, two or three on one wave (`squabble`), getting out of the way (`dodge`, `jumpOff`), trouble after a collision, conversations in the line-up (`updateTalks`), cheering (`crowdCheers`). How each one surfs: `STYLES` |
| `src/voices.js` | Recorded shouts, conversations, cheers, breathing and coughing (mp3 as text). Which clip is used when: `SAY`, `TEMPER` (angry, by language) and `CHEER` in `src/audio.js`. Open `sounds.html` to listen to every clip |
| `src/dance.js` | The About page: the avatars dance on a meadow above the bay of The Point, waves behind them |
| `src/voices2.js` | Spoken lines made with the open speech model Kokoro-82M (Apache 2.0): hello, my wave, sorry, bye and four conversations, for men and women; plus the recorded screams, coughs and breaths turned into a man's voice. Which one is used: `MYV` and `mv()` (you), `MANS` (other men) in `src/audio.js` |
| `src/music.js`, `music/` | The music of the menu (made with Suno). There is no music while surfing |
| `src/student.js` | The surf student on the yellow foam board: about one in five of the others, at most four |
| `src/seabed.js` | Graphics quality (`GFX`, in the settings, `?gfx=0..2`), rocks and boulder path at The Point (`SHARPS`, `PATHB`), stones, sea grass and fish under water |
| `src/student.js` (coach) | `makeCoach`, `updateCoach`: red lycra, sits with the students. `co_go1`, `co_go2` = he cheers on a student who takes a wave (texts of the bubbles in `COACH`), `co_chat` = he explains something in the pauses (`coachLesson`) |
| `src/menu.js` | arcade start: cliff view (`scene`, `view`), main menu, then spot, conditions, board (`STEPS`; ready-made conditions in `PRE`, sliders in `ROWS`), showroom with the board (`draw`), settings for music, sound and graphics (`OPTS`), kiosk mode after 25 s without input (`wait`, `attract`) |
| `src/dolphins.js` | A pod of dolphins about every 20 minutes (`?dolphins`: after a few seconds) |
| `src/birds.js` | Brown pelicans: 2 to 5 of them glide in front of a wave until it breaks, then turn away to the next one |
| `src/multi.js` | Surfing with a friend: the room (`create`, `join`), the direct connection between the two browsers (WebRTC), one clock and one ocean for both (`sea`, `ocean`, `rng`), the friend (`FR`). Raise `ver` when the messages change |
| `api/room.mjs`, `vercel.json`, `package.json` | Vercel function that introduces the two browsers to each other (offer and answer lie in the Runtime Cache of one region for 90 s, rooms for 4 h). The only part with a dependency; without it the game runs, but only for one |
| `icons/` | Browser logo (`icon.svg`, png versions for phones) and the preview picture that chats show for the link (`preview.jpg`, 1200 x 630) |
| `src/beach.js` | The loudspeakers on the beach during a heat: moderator, contest music, main theme, carried over by the wind (`PA_VOL`) |
| `src/arena.js` | The contest site on the beach during a heat (High graphics): tower, podium, flags, people |
| `src/admin.js`, `admin/moves.js` | The movement editor at `/admin` (`index.html?admin`): stills of all movements to bend and annotate. It never changes the game |
| `src/heat.js` | A heat: opponent, priority, interference, judges, table, horn. `HEAT_SOUND` at the top takes your own recordings |
| `src/tutor.js` | The tutorial (menu: Single, Tutorial): a list of steps (`TUT.S`), the game stands still at every step until the right key is pressed |
| `src/audio.js`, `src/ui.js` | Sound, menus and HUD |

The first start asks once for name, surfer and mode (page `setup` in `src/menu.js`), all of it can be changed in the settings. `G.xp` = Simulation: slow, realistic turning, heavy duck dives, strong currents, boards get damaged and snap, no text. `G.raw` = Real: Simulation without any text. Otherwise Arcade: direct turning, more energy, hints. The board is free in both modes (`G.bd`, `MYBOARDS` in `src/surfer.js`: 8'0 softy and 7'6 funboard with turtle roll instead of duck dive, 5'8 hybrid, 5'8 high performance; 9'0 gun from 15 ft). Each spot has a guide with level, shape of the wave and hazards (`SPOTS` in `src/menu.js`, keep it true to the constants in `src/wave.js`). Currents: `flowAt` and `current` in `src/game.js` (rips in the channels, side current, Rocks, The Point); paddling is always faster than the current. Damage: `damage`, `boardFate` and `reefHit` in `src/moves.js`. Looking around: `LOOK`, `lookAround` (camera) and `lookPose` (head) in `src/game.js`. Every fourth or fifth set is a superset, 30 % bigger; it breaks further out, the crowd paddles out (`FREAK`, `queueSet`, `superset` in `src/wave.js`). Most balance numbers are in `DIFF` at the top of `src/swim.js`.

On a phone (`dialStep`, `snapKey`, `claim` in `src/game.js`): off the lip = turning hard with the dial. SNAP = in the upper third of the face, press it and turn the dial down (`snapWater`: the higher, the less water for the tail; too late = out over the back, too early = stalled low on the wave, `R.bog`, only speed saves her): the tail slides, she loses speed (`R.snV`, `snapFan` = the fan of water), poses `poseFrontSnap` and `poseBackSit`. The best wave is kept for every break (`G.bests`, `bestWave`) and shown on the cards of the breaks. The version in the main menu (`#ver`) is 1.<number of the commit>, set when publishing. CALL becomes CLAIM at the end of a wave (key F on a keyboard).

Where waves break: `BED` (depth over distance from the beach), `gammaB` (breaker index after Weggel 1972: wave height / depth, from slope, height and period), `SLOPE` per break, `breakDist`, all in `src/wave.js`. Big swell breaks further out, `hMax` makes the walls smaller in shallow water.

On the wave: no arrow = neutral stance, weight in the middle, the board runs flat. W = weight on the front foot, nose down, faster (backside in the tube she holds the outer rail). S alone = weight on the tail, nose up, slower. Poses: `poseStand`, `poseDrive`, `poseBackBottom`, and frontside `poseFrontDrop`, `poseFrontBottom`, `poseArc` (the leading arm) in `src/surfer.js`, board angle `trimUp` in `src/game.js`.

Controls: arrow keys move, Space = dive, push up, on the wave compress (hold: low, tight turns, let go: long legs, up the face; `R.cm`, `R.cg`, `R.ex` in `updateRide`) and air, Q = hard turn or snap, W = sprint or run, E = call, talk, claim, R = jump off or bail, the same five buttons as on the phone, ? = all controls (on a phone the dial, `dial` and `dialStep` in `src/game.js`: point on the screen where she should go, on the wave a quick turn of the thumb, or turning with COMPRESS held = hard turns; the big button tapped = sprint, held = duck dive or pop-up, `TAP` in the same file; drag anywhere else to look around), Space while running = jump on the board, A D turn, on a wave hold Space = push up (cobra), let go = pop-up, S (back arrow) near the top or while coming up from the bottom turn = snap, anywhere else on the wave = stall, S also lets go, or leans back while sitting (turns fast); S while paddling for a wave = brake and let it go, S + A or D while paddling out = stop, spin round on the tail and leap towards the beach, Space hold = load duck dive, let go = dive, Space = stand up / air at the lip, S + A or D = hard turn (riding), E chicken dive (paddling). Riding up over the shoulder leaves the wave. Space while riding away from the wave (or held on the face) = jump off feet first, Shift (`bailKey`) = off the board: dives into the green wall, jumps feet first everywhere else; W + Space on the face = dive through the wave, up and over a very steep wave = thrown off without the board, F shout, or talk when you sit next to somebody (F again ends it), C camera, L line-up, P pause, G duck dive study, M sound, N next track or no music, H show or hide the key list. Without the board: W swim, A D turn, S pull the leash, hold Space = dive down. Gamepad and touch work too.

URL switches: `?ft=8&per=14&ang=-20`, `?start=paddle` (beach), `?start=inside`, `?start=lineup`, `?touch`, `?mode=arcade` or `?mode=sim`, `?board=easy`, `mid`, `real` or `expert`, `?crowd=0` to `?crowd=24`.

## Credits

The bodies of the two avatars are shaped from the MakeHuman base mesh (makehumancommunity.org), which is in the public domain (CC0). Everything else is made for this game with AI.
