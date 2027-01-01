# Mega Sim development notes

The 0.7.0 preview runs on the Mac through Mega Remote. The iPhone picks a fight and can request a team, rerun an edited team or look for upgrades. The calculator has no path for game commands. The existing SeaL Battles screen remains separate.

## Calculation

- The Mac Bridge projects the contents of its existing local report into battle fields. The Mac keeps them in memory. A rejected second tab cannot replace them. Only a fresh report and matching revision can start a run. The server checks freshness again after the calculation. A collection change requires a new Calc.
- A short-lived Node worker runs one job at a time, capped at 15 seconds. It receives the normalized Pokémon list, available saved copies of loans and the request. The numerical core has no game globals, network, save, live rolls or game clock.
- The 60 choices are 49 legendary zones, three further Deoxys forms and eight Mega Raid bosses. Elite I through V and the shiny stage are modeled. The catalog describes hypothetical fights, including those currently closed. Stage unlocks, temporary buffs, battles on the way to the boss and changing weather require separate calibration.
- Start with a full-health party of six. The search orders candidates by matchup and stats, including your current Team and Underground by default. Ready Now removes Underground copies. Day Care and Trade stay out. A saved loan can be pinned for a preview. The bridge cannot verify current friend offers or the loan's eligibility. Ditto is skipped. The solver checks distinct species, incompatible Kyurem combinations, the Mega or Primal limit and the Elite legendary limit. It does not establish that the game will accept the lineup.
- The solver tests swaps with 10 shared trials and reranks finalists on 80 trials. It uses 500 separate synthetic trials for displayed results. Changes reuse those 500 trials so that tapping Try reproduces the suggestion within a snapshot. This is a bounded search. A higher-scoring lineup may exist. A 500 of 500 result can still lose in the game.
- Training tests level, rank, likes and dislikes for current Pokémon and selected replacements projected to Lv 100. Forms stay fixed, including unevolved Pokémon. It screens changes on 48 trials, then compares paired outcomes on 500 trials. It favors increases beyond a simple paired noise threshold or at least a 3% reduction in time per win with no drop in wins and at least 20 baseline wins. This is exploratory ranking, with no guarantee or correction for testing many changes. Resource prices, inventory sufficiency and automatic evolution are outside this preview.
- Winning Fight averages action time for victories. Per Win divides action time for all attempts by wins. Both are unavailable at zero wins. Game v0.6.41 has 2,800 ms per action at ×1 and a pace factor of 2.5 at ×4. Results exclude loading, retry screens and catch attempts. Speed defaults to ×1 if missing. The basic bridge fallback assumes Auto Switch on, neutral tastes, no banned moves and zero unknown shiny bonus.
- No live accuracy comparison has been established. Validate against finished, manually played fights with the same team, levels, effective ranks, taste bonuses, Auto Switch, stage, weather and speed. Record counts and observed times separately from estimates. Test on a physical iPhone over Tailscale before promoting the preview.

## Data and attribution

The standalone numeric simulator in [vendor/battle.mjs](vendor/battle.mjs) retains SeaL773’s MIT license and attribution. Its source is [PokeCatch Tools 6.16.36](https://github.com/SeaL773/pokecatch-tools/blob/63907552316330c012a2c5cf2d63594061eadd3d/src/225-battle-core.js). This preview needs no SeaL userscript. SeaL can check its fast calculations against game steps and fall back on discrepancies. Mega uses its own fixed battle inputs and has no such live check. See SeaL’s [search](https://github.com/SeaL773/pokecatch-tools/blob/63907552316330c012a2c5cf2d63594061eadd3d/src/220-battle-search.js#L441-L454) and [timing](https://github.com/SeaL773/pokecatch-tools/blob/63907552316330c012a2c5cf2d63594061eadd3d/src/210-battles.js#L27-L36).

The numeric snapshot uses [public v0.6.41 battle data](https://pokecatch-online.app/bundle/app.b24eef4629.js) and existing English names from Tracker. The development-only extractor uses Acorn to read static literals from the pinned file without executing the game. With Acorn installed and that file available, regenerate with `node sim/tools/extract.cjs /path/to/app.b24eef4629.js`. No game script or additional dependency is required on the Mac.

## Build and test

Existing installed updaters expect a fixed file list. Keep editable code here. The builder appends a static copy to the server, so a staged build can run independently. Run from the repository root.

```sh
node sim/build.mjs
node remote/build-feed.mjs
node sim/build.mjs --check
node --test remote/*.test.mjs dock/planner.test.mjs sim/*.test.mjs
python -u remote/browser_test.py
```

No publication is part of these steps. The branch, release and live device checks require separate review.
