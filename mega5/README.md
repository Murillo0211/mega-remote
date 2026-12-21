# Mega 5.0 (Builder and Publisher)

Mega 5.0 is built from the live 4.0.19 files in `base/`, one piece at a time. Each piece is its own script with its own test,
so a piece can be built and checked alone (`PIECES="look bundle" ./build.sh out`).

| Piece | Script | What it does | Test |
|---|---|---|---|
| look | `src/p500.py` (+ `src/*5.js`, `*5.py`, `b5*.css`) | Look B "Command Center", all 10 tabs, Tasks → Now (approved by Jimmy, Dec 20-21) | `tests/check5.js` screens vs `/mnt/project-files/mega5-look/` |
| bundle | `src/p501.py` | Shiny Raid redraw fix (Raids.done, not lane "won"), Pokédex raid hint, phone Build This Team casing, Sim quiet toast | `tests/t-bundle.js` |
| trades | `src/p502.py`, `src/trade5.js`, `src/trade5act.js` | Offers Now (filters, Best Deal), Create Offer, Withdraw, Wish Suggestions; presses only after Jimmy's tap + confirm | `tests/t-trade.js` |
| release | `src/p509.py` | version, Helper kbuild, Command Tiles icon, navy theme color | (build output) |
| squeeze | `src/s5.js` | comments and spaces out (esbuild minify-whitespace), header kept | `tests/check5.js` on the squeezed file |

    ./build.sh <out dir> [version] [kbuild]          # fonts: src/sg.b64 + src/inter.b64 (base64 woff2)
    node tests/check5.js <out>/mega-alakazam.user.js <out>/helper <report dir> <bench game dir>

Every build: `check5.js` (every Mac tab and phone screen: errors, odd text, empty screens, unlabeled buttons, long text,
Mac vs phone buttons) and `bench.js crawl all` (presses one button of each kind). Nothing here is on beta or main until
both reviewers pass it and Jimmy taps Publish.
