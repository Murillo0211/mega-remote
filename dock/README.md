# Mega Dock 0.1.0

Install sea-dock.user.js alongside SeaL773's PokeCatch Tools. Keep the original script enabled. Disable the add-on and reload to restore floating behavior. No settings or saves are changed.

On smaller screens, scroll to the top of the page to find the Tools button. The expanded panel takes a row above the game and scrolls internally. Close it with the original X. At 1200 CSS pixels and above, the panel uses a reserved right column. The launcher remains in a narrow rail when closed. Pop-up notifications and game dialogs keep their own behavior.

The add-on only adjusts layout after the existing panel mounts. It does not install SeaL, change its mechanics, or address its account risks. See [SeaL's warning](https://github.com/SeaL773/pokecatch-tools#good-to-know).

## Verification

Tested with a synthetic page, SeaL 6.16.10 styles at bd13f0c and the game's public app.5301a8463b.css. No game session, real Gear, Safari or Mac verification. Check the game header, navigation, panel scrolling, close button and orientation on device before release.

Run with Python Playwright and Chromium installed.

```sh
node --check dock/sea-dock.user.js
python dock/test_layout.py /path/to/app.5301a8463b.css /path/to/pokecatch-tools/src/290-style.js
```
