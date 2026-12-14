[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/qiu1213888/first-light-ledger/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/qiu1213888/first-light-ledger/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# First Light Ledger

One lake, one day, eight kinds of fish. You fish Mirror Lake from first
light to last, writing every catch in the day's ledger: fill the creel,
sell at the stall, and make the day worth ◉220 before dark.

![An Aurora Pike surging at golden hour, ledger at the side](screenshots/1-cover.jpg)

## How to play

- **Hold** Space or the mouse to charge the cast, move the mouse to aim,
  **release** to throw. Farther casts land in deeper water, where the
  heavy fish cruise; the dotted arc shows where the bobber will land.
- **Watch the bobber.** A dip is a nibble — striking then scares the fish.
  When it plunges and the **!** appears, **tap** Space or click to set
  the hook.
- **Fight on the tension line.** Hold to reel, ease off when the meter
  screams red or the fish surges. Too much strain snaps the line, too
  much slack lets it shake free; keeping the line in the green tires
  the fish out.
- **Spots and bait matter.** Reed Shallows, Stone Jetty and the Deep
  Channel (keys **1–3**) hold different fish; Garden Worms, Dusk Crickets
  and Silver Spoons (**Q W E**) bend the odds toward rarer species.
- **The day moves.** Each cast advances the clock from 05:30 to 19:30;
  dawn and last light bite best, midday is slow. Sell the creel (**S**),
  buy bait and gear (longer rod, braided line, wicker creel) at the
  stall panel, and chase all eight species — including The Old Mirror.
- **M** mutes, **R** starts a new day. All art is drawn in code and all
  sound is synthesised with WebAudio — no assets, no network.

Add `?seed=N` to the URL for a reproducible day.

## Run it

Any static server over `game/` works; the repo ships one:

```sh
node serve.ts --port 8901
# open http://127.0.0.1:8901/
```

Hand-in check (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html`, `game/styles.css` — page, ledger panels, stall
- `game/src/config.js` — species, spots, baits, day phases, gear
- `game/src/random.js` — seeded RNG (same seed, same day)
- `game/src/fish-art.js` — every species drawn in code, pattern and all
- `game/src/scene.js` — sky, lake, jetty, angler, bending rod, meters
- `game/src/audio.js` — WebAudio-synthesised lake and reel
- `game/src/input.js` — keyboard + mouse as game verbs
- `game/src/main.js` — cast, bite, tension fight, creel, shop, ledger
- `main.ts` — make.fun hand-in program; `vendor/makefun-game.ts` — kit library
