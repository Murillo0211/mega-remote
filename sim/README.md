# Mega • Sim | Offline benchmark

Development branch only. Open the self-contained HTML generated below in a browser or serve this directory locally. The benchmark uses synthetic inputs. It has no game connection, account data, live draws, gameplay controls, or storage access.

## Reproduce

From this directory with Node 24, no packages required.

```sh
node sim.test.mjs
node run.mjs
node standalone.mjs > Mega-Sim.html
```

To check against the unmodified Battle core, download [the pinned reference file](https://raw.githubusercontent.com/SeaL773/pokecatch-tools/bd13f0ccf6ee6c388a6a6b65b0ef5ffb5682344e/src/225-battle-core.js) locally and pass its path to `node run.mjs /path/to/225-battle-core.js`. The runner checks the hash of the exact 556 lines it imports before running them. This file is unnecessary for normal offline use. The CLI asserts equality of all five result fields per sample, including fractional progress and step count. It checks completed stages against the reference's fractional progress on varied single-opponent routes. The separate prefix test verifies floor mapping by replaying every shorter course.

## Scope

- Legacy uses the 5.1.15 attack and Sim.run loop recovered from the [original builder](https://github.com/Murillo0211/mega-remote/tree/102110f/mega5). Its adapter is restricted to the synthetic one-move boss case. The old loop and new core use different random streams and combat rules. Compare win rates, never individual trials.
- The new simulator adapts [SeaL773's PokeCatch Tools](https://github.com/SeaL773/pokecatch-tools/tree/bd13f0ccf6ee6c388a6a6b65b0ef5ffb5682344e) under MIT. The two vendor files include notices and provenance. Battle adds completed-stage counters and matchup reuse scoped to immutable team, weather and opponent inputs. Each different roster or ruleset needs its own scope.
- Battle uses a synthetic six-Pokémon single boss encounter with misses, criticals, counters and bursts. Fixed Underground uses a three-Pokémon team, one active at a time, with health carried across encounters, extra fights, guards and camps. A defeat on a floor's last fight leaves that floor uncleared. Fixed and varied routes use different opponents and average lengths. Floor figures are last fully cleared, not a promised reward or reported loss floor.
- Varied routes rebuild the plan and opponents from independent synthetic samples. The reference column uses **the same route wrapper** with upstream's Battle core. SeaL773's complete Mining tool also depends on the game for other mechanics. No full-tool comparison or live-game accuracy claim follows. Synthetic rules, foes, rank/stat scaling and camp rates are workload parameters only. No XP, team shuffling between encounters, daily restrictions, team search, loot or current game mechanics are validated here.
- The browser page runs short synchronous benchmark batches on request. Production integration would require interruptible background work and iPhone timing. Both the browser and CLI warm up twice then take a median of nine batches. Preparation and seed generation are excluded. Batches repeat for timing, not as extra statistical evidence.
- Next validation requires a permitted source of current stats, moves, caps, effects and area rules. Tracker's current five Pokémon fields are insufficient. Use held-out completed fights and runs for calibration, with win-rate error by matchup, and floor error by area and start floor. Preserve unknown results and record sample counts. Do not infer future draws.

## Initial results • 2026-12-28 UTC

Node 24.22.3 on cloud Intel Xeon Platinum 8573C. Microseconds per trial, median of three process medians. Runtime load varied, so small timing differences are inconclusive.

| Workload | Mega prototype | Upstream core in same wrapper | Legacy boss loop |
|---|---:|---:|---:|
| Six versus one | 3.769 | 3.887 | 12.438 |
| Fixed route | 27.293 | 27.023 | — |
| Varied routes including generation | 218.30 | 609.83 | — |

All five outputs matched on 10,000 boss fights, 2,000 fixed-route trials and 200 varied routes. The average fixed run lasted 221.3 steps, varied runs 387.2. Reuse of matchups across routes helps this workload with a small recurring opponent pool. It does not establish a speedup over the full Mining tool. For synthetic bosses of 1500, 1600, 1700, 1800 and 1900 HP with 20,000 runs each, fast minus old win rates differed by +0.110, +0.115, +0.625, +1.015 and +0.450 percentage points. A separate one-shot analytic check gave 44.268% expected and 44.361% observed in 100,000 trials.

Chromium 156, cloud machine with 382 × 580 layout, gave 3.89 µs per battle versus 13.07 µs for the historical loop. Fixed and varied routes measured 19.95 and 342.5 µs. Horizontal fit checked at 320, 382 and 430 pixels. Gear, Safari and physical devices untested.
