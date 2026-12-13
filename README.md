# Emberfall Wardens

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/eason60547-prog/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/eason60547-prog/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Turn-based tactics on three burning sky isles: lead five wardens — sword, lancer, archer, pyromancer and mendicant — across grid battlefields where forest cover, high crags, forts and ember vents decide fights, reading an exact attack forecast (damage, hit, crit, counter) before every commitment while the ashborn AI hunts your frailest units in return.

## Run it

Open `game/index.html` in a desktop browser — it is plain static files with no build step and no network requests. Or hand the entry in the make.fun way:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

## How it plays

- **Campaign of 3 isles**: rout the ashborn, seize the sun shrine before turn 12, then defeat Vexal the Ashlord. Wardens level up between isles.
- **Move + act**: blue tiles are movement, red-ringed enemies can be struck after moving; hover to read the forecast, click to commit, undo a move freely before acting.
- **Terrain matters**: pinewood +20 avoid, crags +15 hit (archers +1 range), forts heal 6 HP a turn, skywater blocks, ember vents burn.
- **Weapon wheel**: blade beats axe, axe beats lance, lance beats blade; bows and ember magic win by range and splash instead.
- **Enemy AI** scores every tile and target — expected damage, kills, cover, and how much return fire a tile invites — and prefers your healer. Press **D** for the danger zone.
- Mouse or keyboard (Tab, arrows + Enter, U undo, E end turn, H help, M mute); all sound is synthesised with WebAudio.

## Layout

- `game/src/board.js` — terrain rules and the three maps
- `game/src/units.js` — classes, the squad, the weapon wheel
- `game/src/pathfinding.js` — movement ranges, routes, danger zone
- `game/src/combat.js` — forecasts, strikes, counters, splash, miss reasons
- `game/src/enemy-ai.js` — how the ashborn choose a tile and a target
- `game/src/render.js` — sky, terrain, overlays, unit silhouettes
- `game/src/panels.js` — top bar, forecast panel, log, title and campaign screens
- `game/src/audio.js` — synthesised sound effects
- `game/src/main.js` — state, turn flow, input, animation

<sub>Entered on [make.fun](https://make.fun/?ref=mz84a1xs&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
