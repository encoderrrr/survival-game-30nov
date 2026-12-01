# survival-game-30nov

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/encoderrrr/survival-game-30nov/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/encoderrrr/survival-game-30nov/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Entry for the [make.fun "Make the best survival game" bounty](https://make.fun/bounty/best-survival-game-20261130-2200).

## The game

**Emberwood** is a complete top-down survival game on a forested island clearing. You are a lone woodcutter with an axe, a pack, and one day of light to prepare — because when night falls, the wolves come out, and the firelight is the only safe ground.

- **Gather, then build, then survive** — chop pines for wood, chip rocks for stone, pick berry bushes for food. Wood and stone become a campfire, a torch, a shelter, a sturdier axe; berries cooked at a fire become hearty meals. Every build spends one resource to save another.
- **A day-night rhythm that changes what is safe** — hunger drains faster at night, warmth falls with the dark, and each night brings more wolves. A campfire's light holds them at the edge; a lit torch pushes them back; a shelter's roof keeps the rain off and lets you heal.
- **Weather with teeth** — rain slows you and chills you, dawn fog rolls over the clearing, and the pond in the south-west is solid ground you must walk around.
- **A living island** — deer graze by day and bolt when you come close (and make a meal if you catch one), wolves growl before you see them, and the fire crackles, the axe thuds, and dawn and dusk each have their own chime — all synthesized with WebAudio, no audio files.

## Controls

| Move | Gather | Attack | Craft | Eat | Mute |
|---|---|---|---|---|---|
| WASD / arrows | E (hold) | click (aim with mouse) | 1–5 | Q berries · F meal | M |

`Enter` begins, `R` tries again after the woods take you.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only — `game/index.html` opens in desktop Chrome with no build step and no network requests. Screenshot scenes (`?shot=day|night|craft|title`) stage a scene with the same code the player uses.

## Layout

- `game/index.html`, `game/style.css` — page and controls
- `game/src/config.js` — island constants and tuning
- `game/src/random.js` — seeded random for a reproducible island
- `game/src/world.js` — clearing, pond, trees, rocks, berry bushes, stumps
- `game/src/player.js` — the woodcutter: movement, health, hunger, warmth, pack
- `game/src/gather.js` — holding E to work a tree, rock, bush or stump
- `game/src/craft.js` — recipes: campfire, torch, shelter, cooked meal, sturdy axe
- `game/src/creatures.js` — wolves that circle the firelight, deer that bolt
- `game/src/daynight.js` — the day/night cycle, rain and dawn fog
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized sounds: chop, pickup, craft, growl, fire, chimes
- `game/src/render.js` — island, creatures, firelight and darkness, HUD, title and death screens
- `game/src/shots.js` — staged screenshot scenes
- `game/src/main.js` — game loop, run state, scoring
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?ref=encoderrrr&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
