# Ashfall Duel

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Hoppererin/best-two-player-fighting-game-20261129-1200-v1/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Hoppererin/best-two-player-fighting-game-20261129-1200-v1/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Two fighters, one keyboard, an arena at dusk. **Kira, the Ember Blade** — fast, with a chest-high ember bolt you can duck under — against **Bram, the Stone Bulwark** — slow, heavy, with a ground shockwave you must jump or block. Best of three rounds, 60 seconds a round, special meter that fills as you deal and take damage.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network requests, no libraries — plain static files under `game/`.

## How to play

| | Player 1 (Kira / Bram) | Player 2 (Kira / Bram) |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Crouch | S | ↓ |
| Light attack | F | , |
| Heavy attack | G | . |
| Special (25 meter) | H | / |
| Dash | Left Shift | Right Shift |

Enter / Space / click confirms, P or Esc pauses, M mutes. Mirror matches are allowed on the select screen.

## The match-up

- **Kira** is fast (speed 350) with a quick jab (5 dmg, 84 range) and a blade heavy (11 dmg, 108 range). Her ember bolt flies chest-high at 460 px/s — **crouch under it**.
- **Bram** is heavy (speed 265) with a long-reach punch (7 dmg) and a crushing heavy (15 dmg, 124 range). His shockwave rides the floor at 330 px/s — **jump it or block it**.
- Hold **away** from your opponent to block (crouch-block with down held). Blocked hits deal 1 chip damage and 0.22 s of blockstun. Hits stop the action for a frame (hit-stop), knock you back, and build meter: dealing damage banks it all, taking it banks half.
- Projectiles cancel each other on contact. A round ends on K.O., on time (higher HP wins), or on a draw — a drawn round is replayed, no point scored.

## What is in the game

- `game/index.html` — the page, a full-screen canvas and a screen-reader status line.
- `game/src/config.js` — arena, clock, and both fighters' tuning numbers.
- `game/src/random.js` — the seeded random source behind embers, torches, and the autopilot.
- `game/src/input.js` — keyboard state, per-player intents, and one-frame press edges.
- `game/src/audio.js` — synthesized WebAudio effects and the quiet ember theme; no audio files.
- `game/src/fighter.js` — one fighter: physics, states, attacks, blocking, knockback.
- `game/src/world.js` — the match: rounds, timer, collisions, projectiles, hit-stop, shake, particles, autopilot.
- `game/src/render.js` — the dusk arena, procedural fighters, sparks, HUD, and every screen.
- `game/src/shots.js` — deterministic staging for the four screenshots (`?shot=title|fight|clash|ko&seed=7`).
- `game/src/main.js` — bootstrap, fixed-step loop, and screen flow (title → select → fight → rematch).
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `serve.ts` — a tiny static server for local play on http://localhost:8080.

## Screenshots

All four are real renders of this game's own code, staged with `?shot=…&seed=7`: the title screen with both fighters posed, a mid-punch hit with sparks, both specials mid-flight, and the K.O. banner with the loser down.

---

<sub>Entered on [make.fun](https://make.fun/?ref=dhj53q2r&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
