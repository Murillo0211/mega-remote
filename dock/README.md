# Mega Dock 0.2.6

**Tiers** fades and blurs a row behind a centered green **COMPLETE** badge only when one matching shiny is both Lv 100 and Rank V. The row keeps its original position and height. The badge follows your collection whenever the list refreshes.

**Tiers** shows the level, rank and location of the same matching copy. A shiny takes priority even if a regular copy is stronger. Ties go to higher rank, then higher level. **Rank Up** skips regular copies while you own a matching shiny, including one still training or away. Open Tiers, switch the list or tap Refresh to read your latest saved progress.

## Rare and Uncommon Gems

In **Tiers**, **Rank Up** or **Shiny**, choose **Rare · Underground**, **Rare · Elite V**, **Uncommon · Underground** or **Uncommon · Elite V**. Each list follows destryyy’s game v0.6.41 chart. Each row shows its gem types and rank in the other activity. Gold highlights a Pokémon in both top eights. Shiny ownership still has a separate check. Only Darmanitan (Zen Mode) qualifies for the Uncommon Underground entry.

This chart supersedes the two combined top tens from Dec 25, 2026. The supplied chart has no post date or link. The prior guide’s attribution remains in the data.

Install sea-dock.user.js alongside SeaL773's PokeCatch Tools. Keep the original script enabled. Disable the add-on and reload to restore floating behavior. Game settings and saves are left unchanged.

On smaller screens, scroll to the top of the page to find the Tools button. The expanded panel takes a row above the game and scrolls internally. Close it with the original X. At 1200 CSS pixels and above, the panel uses a reserved right column. The launcher remains in a narrow rail when closed. Pop-up notifications and game dialogs keep their own behavior.

The add-on only adjusts layout after the existing panel mounts. It does not install SeaL, change its mechanics, or address its account risks. See [SeaL's warning](https://github.com/SeaL773/pokecatch-tools#good-to-know).

## Training Arrows

After PokeCatch Tools loads, the game’s Team screen and battle portraits get Tracker’s arrows. They stay on when you collapse the panel. Change **Mega → Leveling → Arrows** to hide them. The setting is saved in this browser.

| Arrow | Meaning |
| --- | --- |
| White | Continue leveling to the Rare Candy level. |
| Green | Use Rare Candies to reach Lv 100. Check Leveling for your supply. |
| Double gold | Lv 100 and below Rank V. Check Rank Up before spending resources. |

The Rare Candy levels are 97, 90, 84, 78, 72 and 66 for unranked through Rank V respectively. The marks follow the level and rank on each portrait, including duplicate Pokémon. Maxed Pokémon, the PC, the small team above the PC and the event picker get no marks. Taps go through to the underlying game controls. The script skips positions where Tracker has already drawn an arrow.

## Gear Toolbar Spacing

Open Mega and use the selector next to Refresh. Gear is the default on detected iOS devices, including other iOS browsers. Other devices default to Gear Off. Desktop-width windows at 1200 CSS pixels and above ignore the setting. A manual selection is stored locally under mega-dock-toolbar-v1. The add-on cannot detect or move Gear’s native address bar.

| Setting | Bottom menu clearance on narrow screens | Top clearance in landscape |
| --- | ---: | ---: |
| Compact | 72 px | 60 px |
| Gear | 104 px | 88 px |
| Extra | 128 px | 112 px |
| Gear Off | Game default | Game default |

These estimates use CSS pixels. On narrow screens menu pop-ups and end-of-page padding follow the menu. When enabled, portrait adds 24 px at the top. Scroll back to the top to see the dock header. Physical Gear verification is pending.

## Mega Planner

In Tiers, green Owned checks count any matching copy and gold Shiny checks count matching shiny copies. A dash means no match. A question mark means some records could not be read. Missing collection data hides both columns.

Tap Mega in the Tools header. Tap SeaL to go back. The planner reads the local game list and bag when opened or refreshed. It makes no save writes or network requests. Source links open Discord only when tapped. Use Refresh after a change in the game. Prep priorities are held in memory until reload.

- Leveling uses the Tracker candy rules and XP table. Exp. Candy Big counts are upper estimates with partial XP omitted. Whole steps are budgeted separately for each candy type across filters. Marked Prep copies come first, then Team, then PC. A step that cannot be fully funded is marked Short and its candies remain available for smaller steps. Refresh after using candies.
- Rank Up follows each published list in order. It selects available Lv 100 Pokémon under Rank V. A maxed regular copy still allows a shiny upgrade. Check materials and specific game restrictions in the game.
- Shiny lists missing shiny forms across all owned locations. Tiers includes the full lists and ownership. Suggestions omit D and F. The historical community lists reflect maxed builds and do not assert that every form can be caught directly.
- Each category keeps its own order. There is no combined score or prediction of future spawns. The planner uses Tracker’s names, candy constants and destryyy’s lists. The Legendaries, Megas and Underground teams guides retain the Dec 25, 2026 versions. Mega Dock 0.2.0 supersedes the layout-only preview.

## Verification

Tested with a synthetic page, SeaL 6.16.10 styles at bd13f0c and the game's public app.5301a8463b.css. No game session, real Gear, Safari or Mac verification. Check the game header, navigation, panel scrolling, close button and orientation on device before release.

Run with Python Playwright and Chromium installed.

```sh
node --check dock/sea-dock.user.js
python dock/test_layout.py /path/to/app.5301a8463b.css /path/to/pokecatch-tools/src/290-style.js
```
