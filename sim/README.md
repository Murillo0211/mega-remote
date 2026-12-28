# Mega Team Lab 0.1.0

Local preview on dev/offline-sim. Production Tracker and the Gear reader are unchanged.

## Run

From sim/ with Node 24, use the following commands.

```sh
node build-lab.mjs > Mega-Team-Lab.html
node build-lab.mjs --userscript > mega-team-lab.user.js
node sim.test.mjs
node lab.test.mjs
node validate.mjs /path/to/225-battle-core.js
```

The standalone HTML works offline with examples. Browser origin isolation prevents a local file from seeing a game's storage. The optional userscript adds Open Team Lab above Tracker. It also registers a game-page menu command where supported. Inspect script permissions before installation. No auto-update URL. On open or Refresh List only, it reads from the current origin. Close and reopen for a fresh snapshot. No network requests, gameplay actions, persistent edits or export of account information. External guide links require a click.

- Tracker mode reads the working reader's latest list and today's usage corrections. Verify the timestamp and team order. Missing daily data pauses Underground imports. If a returned copy went today, every indistinguishable copy stays out. Daily data depends on the reader seeing those departures. The shared list lacks taste, move bans and regional progress. Shiny examples use 10% in Battle and 20% Underground and can be changed per Pokémon. Ambiguous Pikachu names are skipped.
- Game menu mode reads eligible Pokémon in the plain or compact local list. It derives team order, active taste levels, move bans and estimated regional bonuses from Pokédex entries. Check daily use yourself in this mode. Unknown formats do not trigger a fallback to private APIs. No live session has been verified.
- Six eligible Team members populate A. Otherwise both sides start as guide examples. Use My Copies selects the highest rank then Lv among matching forms and shiny states. Remaining slots stay examples. Copy A to B for one-change comparisons. Guide Teams always runs the source presets. Changing target or mode resets lineups.
- Estimates start at full health. Battle covers 52 boss/form scenarios at Normal, Elite I–V and Shiny. No approach stages, league, raids or player Ditto. Underground supports 12 themes with Lv 100 teams only. Lower levels would require training during runs. These comparisons do not allocate Pokémon across simultaneous runs. Artificial samples are paired and reproducible. The approximate margin is for sampling alone.

## Evidence and limitations

The static numerical snapshot comes from the public v0.6.35 bundle at https://pokecatch-online.app/bundle/app.443c0fff1a.js with Tracker names. To reproduce it, provide the pinned file locally and make Acorn 8.15.0 available to Node, then run `node tools/extract.cjs /path/to/app.443c0fff1a.js`. The extractor parses literals without executing the game. The form, evolution, move unlock, weather, opponent pool, entrance order and combat adapters are interpretations that still need in-game checks. See the vendor headers for SeaL773's license and revision. Tracker guide attribution and source dates stay in tracker/guides.js.

- 17 Node tests passed. Chromium with synthetic data verified both readers, unchanged storage, lineup comparison and mobile horizontal fit at 320, 382 and 430 pixels. Userscript checks used a simulated menu and an open shadow root for inspection. Physical Gear, Safari, actual saves and Mac performance remain unverified.
- 76 Axsiom shiny lineups at 2,000 trials each. All five outputs and team tallies agreed exactly with the pinned upstream numerical core on identical prepared inputs. Latest cloud run spent 2.81 s in this core and 2.72 s in upstream. This excludes input preparation and does not validate actual game outcomes.
- Mean absolute difference from the historical win rates was 5.12 percentage points at the 10% shiny assumption. Hoopa Unbound Team A gave 0.45% versus 99.5% in the guide. Keep this case flagged. Check encounter tuning, move eligibility and historical versions before recommending it.
- 12 destryyy lineups with 128 routes each, floor 150 start through Kalos, Auto Switch on. Mean absolute difference from guide floors was 17.51 at 10% and 0.93 at 20%. The closer scenario was selected after inspecting both, so it is exploratory. Historical guide floors may represent a different statistic. Next validation needs matched settings and independent finished runs.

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
