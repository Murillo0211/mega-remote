# Mega Remote 0.8.6 (local preview)

Training recognizes base species names on Primal and Mega detail cards. Level Up still selects the exact copy and checks its level, rank and shiny status. After confirming, check Training for the number of candies used or a reason the attempt stopped. Check your Bag before retrying.

During Legend and Elite zone hunts, **Zone Hunt · Training Ready** allows confirmed candy and gem use on benched trainees. Active fighters wait. Zone changes interrupt spending. Rotation remains disabled in zones.

Training now shows why candy and gem use is waiting separately from Auto Rotate. During a regular Chapter, SeaL shiny monitoring also allows confirmed spending on eligible trainees. Raids, events, leagues, towers, riddle zones and Mega Chapters still block spending while SeaL runs.

## Level Up and Rank Up While Farming

The [0.8.5 release](https://github.com/Murillo0211/mega-remote/releases/tag/mega-remote-v0.8.5) uses the existing `dev/mega-remote` feed. Open **Updates → Check & Update**. Confirm that **Mac Server & Dashboard** and the active **Mac Bridge** both show **0.8.5**. Tampermonkey checks separately. Once it installs the bridge, reload the game from the phone when safe. On your phone, use **Mega → Team → Training**. Leave the game visible on Adventure, Map or Team. Pause Auto Hatch and close unrelated prompts.

- During ordinary Chapter farming and eligible Legend or Elite zone hunts, you can use **Level Up** and **Rank Up** on any team. Each spend still needs your confirmation. The bridge opens the game's Team screen and returns to the previous screen if the farm is unchanged.
- **Waiting · In Battle** applies to the Pokémon on the field. Other eligible trainees can still use candy and gems. Special battles, an interrupted farm or a hidden tab can block spending. Wait for normal farming to resume. If a rank offer is interrupted, cancel and review the gems again.
- Check the updated Bag and Lv before retrying an interrupted candy batch. Candies already used stay spent. The bridge never presses SeaL’s Play or Pause button.
- The wider farming support is for manual spending. Automatic trainee swaps during SeaL farming still require Team 1 at Giant Chasm.

All 85 Node tests passed. Targeted Chromium and WebKit tests with synthetic data covered Team 2, ordinary Hunt Queue farming, Chapter Replay, a trainee on the field, a raid interrupting gem selection, a chosen Ground Gem, and a Chapter change after one of three Rare Candies. SeaL’s power button received zero clicks. Local install from 0.8.2, restart and rollback passed. Live Mac and iPhone testing remains pending.

## Previous Release · 0.8.2

The [0.8.2 release](https://github.com/Murillo0211/mega-remote/releases/tag/mega-remote-v0.8.2) uses the existing `dev/mega-remote` channel. On iPhone, open **Updates → Check & Update** and verify both **Mac Server & Dashboard** and **Mac Bridge** show **0.8.2**. Tampermonkey checks the bridge separately. Once it installs the update, reload the game from the phone when safe. No launcher change is needed.

## Team 1 · Giant Chasm

This release lets SeaL continue farming Giant Chasm while Mega rotates trainees. **Auto Rotate** changes your live team and starts off. SeaL has warned that gameplay automation can result in a save reset or ban. Current enforcement and physical device testing remain unverified.

1. On Mac, keep the game visible with saved **Team 1** in **Giant Chasm** (Unova Chapter 18). Use SeaL’s **Replay Chapter** or a Hunt Queue that says “looping this chapter” with the game loop enabled. Leave Auto Hatch off.
2. On iPhone, open **Mega → Team → Training**. Under **Backup Carrier**, choose a free shiny Rank V Legendary or Mega from the PC. **Wait for Me** is the default. **Any Eligible** allows Mega to pick the highest Lv available, using the existing tier order for ties. A specific pick always means that exact copy. If it is busy, Mega waits. You can change this setting while waiting.
3. Look for **Team 1 · Giant Chasm · Ready**, then enable **Auto Rotate**. The phone can close after that. The Mac checks roughly every five seconds. A normal check replaces at most one eligible trainee, waits for active fighters and preserves locks for Rank Up. No candy or gems are spent.
4. Slot 1 is available for Underground and Shiny Raids. If the carrier leaves and all the trainees remain in their previous order, Mega can fill the vacancy. When Underground shifts the team forward, Mega adds the backup at the end and uses the game's Team controls to put each Pokémon back in place. An interrupted transfer can leave the party partway through this sequence. Check Team on the Mac if rotation pauses. An active raid delays the handoff, and a raid that leaves your party intact needs no swap.
5. After a handoff the backup stays in Slot 1. The returning original stays available. Choose another backup when you want one. The pick and locks are stored locally on the Mac. Enable rotation again after a reload.

A different Chapter, team, active hunt, special battle, prompt or hidden game tab can interrupt rotation. The bridge checks again before dropping a Pokémon. It never presses SeaL’s Pause or Play controls. The queue check uses the English status shown by SeaL 6.18.5. The 0.8.2 pause requirement for candy and gems is superseded by the 0.8.3 release above. Check **Auto Rotate** again after using other remote controls.

All 84 Node tests and the full Chromium browser suite passed. Training also passed in WebKit at iPhone widths. Checks covered an unavailable backup, a Shiny Raid, a Chapter change, Team 2, active fighters, a locked Pokémon returning after Rank Up and the order of all five trainees. Offline checks used the v0.6.421 Team screen with 1,168 synthetic Pokémon and simulated SeaL controls. A forced interruption stopped the handoff with all trainees still present. A local upgrade from 0.8.1, restart and rollback also passed.

## Previous Release · 0.8.1

The [0.8.1 release](https://github.com/Murillo0211/mega-remote/releases/tag/mega-remote-v0.8.1) uses the existing `dev/mega-remote` channel. Open **Updates → Check & Update**. For the trainee transfer fix, verify that both **Mac Server & Dashboard** and **Mac Bridge** show **0.8.1**. Tampermonkey checks the bridge separately. Reload the game from the phone when the updated bridge is installed and play can safely pause.

**Leveling** now budgets candies for the Team first, then the PC. This replaces the temporary Prep marks in Mega Remote 0.8.0. Within each group, Pokémon needing fewer candies come first. **Team Only** filters the results without reallocating inventory. The new **Trainee Slots 2–6** shortcut opens Training. These phone changes also work with Mac Bridge 0.8.0.

**Set** now waits for the Mac to confirm the exact copy and slot lock. Mac Bridge 0.8.1 supports the compact team bar and restores any previous PC search. The phone keeps the picker open on a blocked move so you can retry.

The 0.8.1 build passed 80 Node checks and targeted Chromium and WebKit tests with synthetic data. Tests included a blocked move and retry, a scrolled team, two copies of Ho-Oh, slot locks, candy priorities and canceling PC search. Separate offline checks used the v0.6.421 Team controls with 1,168 synthetic Pokémon. Physical iPhone and live Mac verification are pending.

## Previous Release · 0.8.0

The 0.8.0 release followed 0.7.1 and included the Incubator and navigation work from the 0.7.2 preview. Training and Bag require both dashboard and Mac Bridge 0.8.0. Existing update channels, host settings, Tracker and Dock stay unchanged.

## Preview Checks

The 0.8.0 preview passed 78 Node checks, a local 0.7.1 upgrade, restart and rollback, and browser checks in Chromium and WebKit with synthetic saves. New scenarios cover live and stale Bag counts, linked inventory, search focus, six candy switch levels, duplicate copies, unavailable Pokémon, two simultaneous completions, canceled and stale spends, gem splits and a locked trainee returning to the same slot. At 382 × 580, WebKit loaded all six team portraits from the public game assets through the Mac service fixture. An actual iPhone, a live Mac game tab and the Tailscale update path still need verification. The [0.8.0 release](https://github.com/Murillo0211/mega-remote/releases/tag/mega-remote-v0.8.0) uses the existing `dev/mega-remote` channel.

## Bag

Open **Mega → Bag**. Currency comes first. Search any word in the item or group name, or pick a group. For example, “rare dragon” finds Rare Dragon Gems. **Clear** resets both filters. Counts refresh with each Mac report. Once the last report is over 15 seconds old, the phone hides inventory until it gets a fresh reading.

The Bag shows positive balances for Pokédollars, Coins, Battle Points and Shards, plus held Balls, Candies, Berries, Pokéblocks, evolution items, fossils, other items, unequipped Plates, unopened Geodes, Gems and available regular and shiny Mega Stones. Used stones and historical earnings stay out of the totals. A linked Bag adds to item totals. **Here** shows the active amount, **Linked** shows the stored amount and linked Pokédollars appear separately. Training can only spend active stock. Bag is read-only and keeps no balance history.

## Training

Open **Mega → Team → Training** or **Mega → More → Leveling → Trainee Slots 2–6**. Slot 1 is reserved for carrying. Team 1 supports a backup as described above. For slots 2 through 6, tap **Change** for an occupied slot or **Choose** for an empty one. Type part of a name into **Search PC**. Only available trainees below Lv 100 appear. **Cancel** leaves your team unchanged. **Set** moves the selected copy in and locks its place. **Lock** reserves the current trainee. **Unlock** releases the reservation. Locks persist on the Mac separately from the game save. A successful backup handoff keeps the same trainee locks.

- **Set** needs a visible game tab on Mac with Auto Hatch paused and game prompts closed. Pause SeaL unless Team 1 is farming Giant Chasm as described above. Wait for **Ready** and the slot marked **Locked**. If a filter hides the trainee, clear that filter on Mac and retry. The bridge can temporarily search the PC by species and restores your previous search if you leave it unchanged. It leaves other filters alone.
- **Auto Rotate** starts off. Enabling it lets the active Mac game tab substitute eligible PC Pokémon for Lv 100 trainees and fill empty slots. A locked trainee waits in the PC at Lv 100 and remains visible for Rank Up. It gets its slot back on the next eligible check after ranking up. The reservation ends at Rank V, Lv 100. Rotation alone spends no items.
- As in Mega Alakazam 5.1.15, returning locked copies take priority. For substitutes the preview tries destryyy’s S, A and B entries in guide order, then the numbered lists, then the remaining listed Pokémon and finally other eligible PC Pokémon. Matching shiny copies take precedence within the same entry, followed by rank and Lv. Exact forms matter. An unavailable copy or one reserved elsewhere cannot fill a second slot.
- Outside the Giant Chasm exception, keep the Mac game visible on Map or Team with SeaL paused or off. Rotation waits during special battles and while the tab is hidden. A team change outside Training, a competing remote action, Auto Hatch, a failed swap or a game reload can stop rotation. Check the team's current state before enabling it again. SeaL has previously warned of possible account penalties for automation. Current enforcement is unverified.
- **Level Up** previews the maximum spend for one trainee at a time. It counts partial XP, rank and regional XP. Exp. Candy order is S, M, XL and Big, then Rare at Lv 97, 90, 84, 78, 72 or 66 for Unranked through Rank V. A large candy may cross the line. The plan stops at Lv 100 or available stock. Each preview uses the current Bag independently. Confirm the shown counts before spending. The bridge checks stock after each use and may stop partway if the screen, stock or Lv changes or a batch takes too long. Earlier uses remain spent. Refresh before continuing.
- **Rank Up** replaces Level Up at Lv 100 through Rank IV. It opens the game's gem choices for that copy. Choose the exact split when two types are available. Confirm the total for one rank. The game returns the Pokémon to Lv 5 and ranking can prevent further evolution. **Cancel** closes the choice without spending.

The bridge uses the visible English game controls checked against v0.6.421. It never writes the save directly. Each request is tied to the current tab, report and exact copy. Neither the server nor the phone receives the game's permanent Pokémon identifiers. Validate swaps, gems, stock and returns on-device before relying on unattended rotation.

### Finding Other Pokémon

To look up Lv 100 copies too, open **Mega → More → Battle Draft** with an empty draft and use **Search Your Pokémon**. The results include your PC and Team. Searching alone leaves the team and draft unchanged. **Mega → More → Away** lists Pokémon in Day Care and Underground.

## Incubator

Open **Timers → Day Care**. Each occupied nest has one deadline. Twins share a species and a timer, and can have different shiny results. The count includes both Pokémon. If both look the same, **×2** keeps the row compact. When their marks differ, the two names appear separately.

Mac Bridge 0.8.0 uses the same laid egg records and twin grouping as [SeaL’s Incubator in PokéCatch Tools 6.18.5](https://github.com/SeaL773/pokecatch-tools/blob/b156a0b61be81a2aa9b5e4ec0106bfe5cee44364/src/180-drops-eggs.js#L342-L382). Species and form names work with the panel closed. A ✦ marks a reported shiny or a matching visible shiny prediction under **Shiny → Eggs**. If the panel closes, only results in the current local records remain. An unmarked Pokémon may still have an unknown shiny result. Final outcomes are confirmed in the game.

Only the species number and up to two shiny results per nest accompany the countdowns. The bridge checks any visible prediction against the individual egg number and name on the Mac. No egg number, unique identifier, unlaid egg or future draw is shared. Older bridges retain their timers. Missing or malformed nest details keep their place in the list and fall back to the timer alone. Viewing this screen never enables Auto Hatch.

## Day Care Auto Hatch

**Account risk.** SeaL previously warned that automation could result in a save reset or permanent ban. The newer Discord rules cover sharing or discussing cheats there. Current in-game enforcement for Auto Hatch is unverified. This preview is disabled by default. Opening **Timers** alone reads status. Only **Timers → Day Care → Auto Hatch** followed by confirmation enables automatic actions in the current Mac tab. **Pause** stops new requests. An action already sent can finish.

When enabled, Mega opens the Day Care on the Mac once. The Mac can keep working after the iPhone page closes. Keep Chrome awake with the game tab visible. If you leave the Day Care screen, it waits for you to return. A hidden tab, a blocking window or a game prompt can pause work. If a new Pokémon card stays open, review it on the Mac. Mega does not click through that card.

1. Hatch visible ready nests individually. The scheduled time and the nest must both match. Check that the game removed the previous egg and allow about 15 seconds for the hatch animation before tapping a second ready egg.
2. With space to lay an egg, use a stored Ditto charge first. With no charge and Belue in the Bag, give Ditto one Belue. Belue affects the next egg laid. It cannot change an incubating egg.
3. Spend Oran until depleted, then Pecha. There is no reserve. Recheck whether another charge is needed after every action. Keep hatching and feeding without Belue if the Bag runs out. Stop feeding when the unlocked nests are full. Resume when space becomes available. Only the game's natural progress continues during waits.
4. Mega never selects Sitrus. The game's own support Pokémon can feed berries separately. The native support order can differ from Mega's priority. Concurrent changes can stop a run when the stock count differs from the expected count.

The Mac server approves one action per successful report. An unconfirmed action stops the run after a 20-second check window. Pause, a new game tab, a service restart, an update or a report gap over 15 seconds ends the session. Other remote controls that navigate the Mac also end the session. Updates can proceed while nests are full or feeding stock is exhausted. Re-enable deliberately after a restart.

Both the server and bridge need 0.7.1 or later for this control. The older bridge continues reporting timers. This preview uses visible controls from the v0.6.421 Day Care layout. It sends aggregate stock and charge counts, run status and action counts over the existing private connection. Incubator summaries were added separately in 0.8.0. The game handles its own inventory and save changes.


## Mega Sim

Tap **Sim** in the bottom bar. Pick **Legend**, **Elite** or **Mega Raid**, choose a boss and tap **Calc**. Mega tries teams from the Mac collection in a separate worker. You can keep playing. Gray Pokémon count toward the displayed chance while Underground. **Ready Now** searches without them.

Open **Custom Simulation** to test rank, likes and dislikes. **Find What to Train** checks upgrades and selected replacements. **Try** previews one suggestion. **Reset** restores the calculated team. **Winning Fight** averages victories and **Per Win** includes time spent losing. The numbers are estimates for the boss stage. Sim never applies a team, starts a fight or predicts catch draws. The existing **Battles** controls still use SeaL.

An older Mac Bridge can supply a basic list. Use 0.7.1 or later for taste, move, loan, shiny bonus and speed data. A loan in a report is a preview. Confirm eligibility in the game. See [Mega Sim notes](../sim/README.md) for assumptions, attribution and tests.

## Completed Tiers

**Tiers** fades and blurs a row behind a centered green **COMPLETE** badge only when one matching shiny is both Lv 100 and Rank V. The row keeps its original position and height. Each new collection report updates the badge, including for Pokémon away from the PC.

## Shiny Progress in Tiers

**Tiers** shows the current level, rank and location of your preferred matching copy. Shinies come first, then higher rank, then higher level. A matching shiny in Day Care or Underground still takes priority. **Rank Up** waits for an available Lv 100 shiny if you have one. The community rankings and form requirements stay the same.

The dashboard uses existing Mac reports. No new permission or Mac Bridge update is needed for this display change.

## Rare and Uncommon Gems

**Tiers**, **Rank Up** and **Shiny** now use destryyy’s v0.6.41 chart for Rare and Uncommon gems. Each rarity has separate Underground and Elite V top eights. Rows show gem types and the other activity’s rank. Tyranitar and Rhyperior place in both top eights for their respective rarities. Gold text marks these results. The two combined top tens from Dec 25, 2026 are superseded. The other guides are unchanged.

The chart has no post date or link. The old Discord post remains in the source history. The updated rankings come with the dashboard and work with Mac Bridge 0.6.2. No new game data or permissions are required.

## Timers

With the dashboard and Mac Bridge on 0.6.2 or later, tap **Timers** in the bottom bar. Tap it again to return. Merely viewing the page leaves the Mac panel where it is. It works without Mega Dock. All times use your phone’s time zone.

- **Underground** shows the time left and return time for each unlocked bay. **All Back** gives the latest return when all deadlines are known. **Free** means empty. **Ready** means due for collection. The bridge uses the expedition end time, with SeaL’s displayed countdown and return status when available.
- **Day Care** lists the eggs already incubating in saved order. **Ready** means the scheduled hatch time has passed. Bridge 0.8.0 adds the Incubator details described above.
- **Training** shows Team Pokémon below Lv 100. The target comes from Tracker’s Rare Candy levels. **Ready** shows the Rare Candy count needed to finish, independent of your bag. Training estimates depend on future battles continuing at the recent pace.

The Mac measures partial XP separately for each copy over up to five minutes. It needs two increases spanning at least 30 seconds from the initial reading. A two-minute stall shows **Paused**. Removing the Pokémon, changing form or rank, reloading the tab or a long gap in reports starts a new measurement. The XP curve matches Tracker’s rank-zero table at the late-game multiplier. The calculation also accounts for earlier regions and the 1.5 multiplier per rank. Missing progress gives **Unavailable**.

The private timer report includes durations, statuses, bay labels and incubating Pokémon summaries. The XP samples stay in memory on the Mac. The phone hides the timers after 15 seconds without a fresh bridge report. Save delays and clock differences can shift the displayed times. The original 0.6.2 timer display is read-only. The optional 0.7.1 Auto Hatch control is described above.

The 0.6.2 preview passed 50 Node tests, a simulated install from 0.6.1 with restart and rollback, and Chromium checks with synthetic Mac and phone data. Timers was checked at widths of 320, 382, 430 and 844 CSS pixels. Live ETA accuracy and iPhone Safari verification are pending.

## Mining Floors and Start

In 0.6.0, the bridge passed the starting floor and only destinations marked ≈. The Mac and phone screenshots showed the four missing destinations. With both components on 0.6.1, **Mining → SeaL Teams** mirrors each visible current-round range, such as **Floor 150 → 373**. The second number is SeaL's projection in its displayed order. **≈** marks a sample average. Neither is a completed run. Starting in a different order can change the projections. Recalculate when the plan changes.

1. Choose **Apply** for one team. The team is saved separately from starting its expedition. Keep SeaL Off or Paused.
2. Tap **Open Underground** or **Expeditions** on that bay if offered. The game has to show the correct lineup, selected starting floor and enabled Start button. If a teammate is unavailable, wait for it to return.
3. Check the bay, starting floor and three Pokémon before confirming **Start**. This requests one press of the game's Start button and can spend one daily expedition. **Start Requested** confirms the button press only. Check the bay for the actual departure. Remote never retries.
4. If the game warns that Pokémon currently battling will return to the PC, choose **Cancel** or **Send Anyway**. Only a matching English warning opened by that Start can be answered from the phone, for up to 90 seconds. Other prompts need a Mac check.

The manual picker remains separate. The new Start control requires SeaL's Applied marker. No other team starts automatically. No new Tampermonkey permissions are needed.

Local checks for 0.6.1 passed with 47 automated tests, a simulated upgrade from 0.6.0 and rollback, and a Chromium test with SeaL’s 6.16.14 renderer and synthetic teams at widths of 320, 382, 430 and 854 px. Tested changed floors, stale offers, team mismatches, disabled controls and the party warning. Live Mac and iPhone confirmation is pending.

## Phone Layout

In 0.8.0 the bottom bar keeps **Mega**, **Timers**, **Sim**, **Hunt**, **Mining** and **Battles** in reach. The last three open their matching SeaL views on the Mac. The header shows connection status, the latest Mac activity and **Updates**.

**Mega** opens your collection. **Team** separates Lv and rank into columns. **Candy**, **Tiers** and **Bag** sit beside it. **Training** opens from Team or Leveling. **More** groups Away, Shiny, Leveling, Rank Up, Mining Teams and Battle Draft, with **Open SeaL Dex on Mac** at the bottom. The More button displays the selected tool name while you use it.

Through 0.5.5, Updates opened the launcher's recovery page in a new tab. **Updates** now shows versions, checks, reload controls and preferences in place. **Back** returns to your previous view and keeps your draft. Installing, rolling back or reloading the dashboard can reset drafts. The separate `/updates` recovery address still works.

## Mining With SeaL

Starting with 0.6.0, **Mining → SeaL Teams** reads the English Mining panel on the Mac. **Work it out** requests one calculation in SeaL. **Stop** is available during a job and **Again** requests a new calculation. A free bay can still have no runs left today. The disabled button and remaining count follow SeaL. **Waiting** can mean a bay is away or a Pokémon is unavailable.

For the current round, check the three Pokémon, bay and starting floor. **Apply** asks before requesting a single team change on the Mac. SeaL can save a new team and remove those Pokémon from other bays. Check the starting floor in Underground. Applying does not dispatch the team. If the plan changes, recalculate. The bridge checks the controls again on delivery. Requests expire after 15 seconds.

**Manual Setup** keeps the existing phone draft, historical suggestions and in-game picker separate. If SeaL Teams is unavailable, the manual tools stay visible.

SeaL previously warned that automation and reading draws in advance can cause a save reset or permanent ban. SeaL's planner can use advance information in some modes. Remote shows the floor ranges already on SeaL's Teams cards and omits future loot and later rounds. It does not determine the game's draws. The game's permission for using SeaL has not been verified.

## Use Current Team

0.6.0 extends the 0.5.5 Candy Factory workflow to Pokéblock Boss, Shiny Raids and the current weekly Mega Raid stage. **Use Current Team** appears only for a verified lineup marked Best or Applied. The Mac rechecks the current event, stage, saved copies and raid allies before offering a start. **Start Fight** still needs its own confirmation.

## Candy Factory

Version 0.5.4 required a fresh **Apply** to offer event navigation. SeaL can show only **Now** after a recalculation when the current team is already best. That left no button under the team on iPhone.

With Dashboard and Mac Bridge 0.5.5, tap **Use Current Team** under the Candy Factory lineup. This verifies the selected team without applying it again or starting a run. **Calc Done** means the simulation finished. **Average Floor** is an estimate. Check the game for actual results and remaining attempts.

The Mac checks SeaL's Best or Applied marker, today's event, and the saved Pokémon in order, including forms, shiny status, levels and ranks. If the team changes or the day rolls over, tap **Recalc**. A run in progress must finish first. The bridge checks the game's portraits and enabled start button before offering **Start Fight**.

## Start an Event Fight

The [0.5.3 release](https://github.com/Murillo0211/mega-remote/releases/tag/mega-remote-v0.5.3) added event calculations and team setup. The [0.5.4 release](https://github.com/Murillo0211/mega-remote/releases/tag/mega-remote-v0.5.4) added individual event starts.

1. In **Battles → Events**, calculate the fight. If SeaL offers **Apply** on the Best team, confirm the team change. This saves the team without starting the fight.
2. For an already selected team, tap **Use Current Team** if offered. Keep SeaL Off or Paused. Follow the buttons under the team. **Open Events on Mac** opens the game's Event tab. **Back to Events** closes another recognized event panel. Open the named event.
3. Check the opponent and team before confirming **Start Fight**. This can spend an attempt. **Fight Requested** means Chrome pressed the game's button once. Check the game for the result. The remote never retries a fight.

Supported paths are Shiny Raids, weekly Mega Raids at the game's current stage, Pokéblock Boss, a new Candy Factory run from floor 1, World Boss attacks and World Boss capture. Battle Tower remains a simulation. Previews, resumed runs and active fights are excluded. World Boss still requires a fresh **Apply** from the phone.

The offer lasts up to three minutes and requires the same SeaL result and saved team. Pokémon copy IDs stay on the Mac. **Check Mac Event** means the bridge could not verify the expected event, lineup or controls. After expiry, use **Apply** or **Use Current Team** when available. Pending requests expire after 15 seconds. The Mac rechecks the controls before each tap.

The user confirmed both 0.5.4 versions on their devices and reported that the Candy Factory workflow worked from iPhone with 0.5.5. The 0.5.5 regression tests used synthetic Pokémon and game controls in Chromium. Check the game's current rules before using any controls.

## Battles → Events

The dashboard and Mac Bridge both need at least 0.5.3 for Events. Bridge 0.5.2 can still run Hunt while Tampermonkey checks for updates. Moving Rayquaza above Zekrom in the Hunt queue was verified on iPhone with 0.5.2.

- Choose **Battles → Events** in the SeaL panel. **Open Events on Mac** opens the game's Event tab when its button is available. **Open Shiny Raids** opens the raid list when the game offers it. If SeaL still shows a loading message, check the game on Mac. Draws and rerolls are excluded.
- Tap **Calc** for one fight. The Mac runs SeaL’s simulation. Results are estimates. Shiny Raid tries count attempts made. **Yours** and **Allies** separate the team. The Pokéblock Boss comparison fits up to ten Pokémon on each side.
- Candy Factory and Battle Tower show average floors. World Boss shows damage per attack and a separate chance during the capture phase. Weekly Mega Raid buttons select the capture, Elite or shiny stage for simulation. A check marks a completed stage. **Preview** identifies an upcoming raid.
- **Custom Simulation** follows SeaL’s controls for weekly Mega Raids and World Boss capture when available. **Apply** asks before changing the live team on Mac. Upcoming previews, stale results and ambiguous raid teams have no Apply control. Event move bans are excluded.
- Development checks used synthetic teams, SeaL 6.16.10 card rendering and Chromium at 320, 382 and 430 px. Live event availability, game navigation, team changes, Safari and the 0.5.3 automatic update still need device verification.

## Automatic Updates

Upgrade from [0.6.0](https://github.com/Murillo0211/mega-remote/releases/tag/mega-remote-v0.6.0) once a release is available. Keep your Mac login item, Chrome and Tailscale running. Open **Updates** for the new controls. The original launcher and its recovery page stay in place.

- **Automatic Updates** is off by default. Enabling it authorizes future Mega Remote releases from this repository to run on your Mac. The active server checks every 10 min while the game tab reports, using the private Tailscale HTTPS address. **Mac Check OK** confirms the Mac reached the updater. **Using Phone While Open** means the dashboard can retry while visible. If both fail, use **Updates** to check or roll back. GitHub or network errors can also cause fallback.
- **Check & Update** checks immediately and asks before installing a server update. An automatic server switch can reset the current phone drafts. Refresh the dashboard when prompted. The previous working build stays available under **Updates → Update History**. Returning to an older build that understands the new settings pauses automatic installs and reloads. Turn them off before rolling back to a pre-0.5.0 release if you want them to stay off upon returning.
- **Automatic Safe Reload** is off by default. It requires an active 0.5.0 or later bridge. Future dashboard changes using the same bridge capabilities need no game reload. When a higher capability level is required, the Mac can attempt one reload per release after 30 min. Open the game map, close the SeaL panel with its activity off or paused, and leave the game idle for 2 min. The bridge checks for game activity and prompts again immediately before reloading. These checks cannot guarantee all progress has been saved.
- **Automatic Continue** defaults to on for remote reloads. With it off, stay at the title screen. The old recovery page still uses its original confirmation text.
- Tampermonkey schedules its own GitHub downloads. The running tab cannot verify a pending installation. For the first upgrade from 0.4.x, wait for Tampermonkey, then use **Reload Game on Mac** from the phone when safe. An unchanged bridge version after a reload may require another wait or a Mac check. No downloaded JavaScript is injected into the game.

### Maintenance

Keep the fixed launcher package file list. Increment the bridge level in both server and userscript only for changes that require a new browser capability. Build the GitHub feed before release. Preferences and ten recent history entries live beside the installed builds in automatic.json. No settings file is added to a release. A background check uses the normal Serve endpoint, never a supplied identity header. No game data goes to GitHub.

## Mac Bridge Updates

Use **Updates** on your iPhone to install the server release. Check the active Mac Bridge on the same screen. The original 0.3.0 launcher’s separate Updates screen compares version numbers only. Its different-versions notice can appear even when all features are available.

- **Compatible** means the game tab can keep running. The minimum for this release is 0.3.2. Team Candy now uses the dashboard’s current rules and team data even if the active tab uses older estimates.
- **Current** means the active tab has reported the offered version.
- **Update Needed** means some features need a newer version. **Newer** may appear after rollback.
- **Waiting** means there is no recent version report.

Tampermonkey on the Mac checks for script updates on its own schedule. In its Dashboard open Settings, check the script update interval and enable automatic checking for Mega Remote · Mac Bridge. Keep Chrome and the Mac service running. Existing 0.3.2 installations check the full local script URL. Starting with 0.3.3 the version check uses a separate local metadata file. Both paths support cache-busting queries. No new browser permissions are requested.

The phone shows when the local server received a version-file or full-script request since startup or a server update. Other local requests can also appear. A request does not confirm installation. Reload Game on Mac when safe after Tampermonkey installs an update. Reloading does not force an extension check. If nothing changes after a full check interval, use Tampermonkey’s Check for userscript updates on the Mac and look for approval prompts. Keep browser security protections enabled.


## Reload and Continue

With both the server and active Mac Bridge on 0.3.2 or later, confirming **Reload Game on Mac** also requests one press of **Continue** or **Continuer** on the title screen. The request expires after 90 seconds and requires the same browser tab to present a one-use reload ID to the server. The bridge leaves New Game, conflicting saves and login prompts to the player. A normal browser reload does not request Continue.

Open Dashboard to see the latest command result. Title Closed means the title screen disappeared after the click. It does not verify offline progress or that the game finished loading. A reload started with the old bridge may leave you on the title screen. After verifying the active version, use Reload Game on Mac again when safe.

## Battles Preview

For an existing 0.3.0 installation use Updates when the release is available. No login item changes are needed. The old bridge provides text results. Bridge 0.3.1 adds portraits, reported run counts, times and calculation status. Expand gives the battle panel more space. Try previews a training suggestion in SeaL. Apply still requires confirmation and changes the live team.

SeaL battle portraits come from the battle sprites already loaded on the Mac. The bridge sends them over Mac loopback and the dashboard retrieves them through its owner-only route when the set changes. Other screens load portraits through the Mac as described under Privacy and Verification. Unavailable images fall back to names. A recalculation that returns identical results between polls may remain Waiting when the bridge cannot verify completion.

## Upgrade From 0.2.1

1. Keep your existing folder. Stop the old Terminal server with Control-C. Leave Tailscale connected.
2. Extract the whole new ZIP. In Terminal type `cd `, drag the new **remote** folder into the window and press Return. Run `node install.mjs` with Node 24 or later. This copies the host into `~/Library/Application Support/Mega Remote` and registers your login item. No administrator privileges are needed.
3. Allow background operation in System Settings if prompted. Wait about 30 seconds. In Mac Chrome update [Mac Bridge](http://127.0.0.1:47321/mega-bridge.user.js) in Tampermonkey once. Check automatic script updates are enabled. Keep one game tab open and reload it.
4. Refresh your existing iPhone bookmark. Open **Updates** and verify both versions match the installed release. You can close Terminal. Chrome, the game tab, Tailscale and a logged-in Mac still need to be running.

## From Your iPhone

- **Updates** opens in place. **Check & Update** checks GitHub immediately. **Update History** includes rollback when a previous build exists. Bookmark the same private address with `/updates` for recovery even if the dashboard breaks.
- Installation checks the downloaded package against the GitHub release asset digest and switches the server, dashboard and locally offered bridge. The dashboard reopens. Close any older dashboard tabs. Wait for a new report. Drafts live in the browser tab and may reset. Avoid updating during a pending command.
- Tampermonkey controls bridge installation. It checks the configured feed on its own schedule. Current builds use GitHub. After installation, use **Reload Game on Mac** when safe. Reload interrupts play and may lose unsaved progress. It does not force a Tampermonkey check. The version shown is the running tab. If it stays behind, check Tampermonkey on the Mac and manually update using the link above. Permission changes or blocked local update URLs can require Mac approval.
- **Roll Back** switches the server and dashboard to the prior working installation. Tampermonkey will not automatically downgrade. If needed, reinstall the bridge from the local link on the Mac. No updates change SeaL, Gear, Node, Chrome or Tailscale. Changes to the launcher itself require a Mac installation.
- If the Mac is offline, no phone controls can reach it. Confirm Tailscale and the login item are running. To stop the login item and retain installed builds, run `node install.mjs --stop` from the extracted remote folder. Use `node start.mjs` for foreground troubleshooting only after stopping the login item. To return to 0.2.1, stop the login item, run the previous folder's server and reinstall its bridge.

## Publishing Updates

Routine releases use the public GitHub repository Murillo0211/mega-remote. A branch push alone never triggers an update. After review and approval, set the server version and bridge metadata and running version together. Keep minimumBridge at the lowest tested build supporting all required commands. Run the tests below, then run `node remote/package.mjs` from the project root. Attach the generated mega-remote.json to a published GitHub Release tagged mega-remote-vX.Y.Z. If attachments are unavailable, publish the release with a separate plain text line `Mega-Remote-Source COMMIT sha256:DIGEST` using the full lowercase commit SHA and the generated JSON SHA-256. The updater reconstructs the same package from the fixed list of files at that commit and checks its digest. Use a new version for each release. Keep bridge protocol compatibility across adjacent versions. Do not commit the generated file.

The updater considers the 30 most recent public releases, skips drafts and prereleases and selects the highest eligible version. It accepts only the fixed file list and verifies the SHA-256 digest provided by GitHub before loading the package. This trusts the repository's release publishers to run code as your Mac user. A digest does not protect against a compromised publisher. Protect repository access. Only public metadata and release files are requested. No game data or GitHub credentials are sent. Update controls require the same Tailscale owner, host and origin as the dashboard.

## First-Time Foreground Setup


1. Use the same personal Tailscale login on the Mac and iPhone. Check MagicDNS, HTTPS certificates and Serve are enabled for your tailnet. Your tailnet access policy must allow your iPhone to reach TCP port 8443 on the Mac. Use an untagged Mac on a trusted single-user account. Tailscale HTTPS certificates make the machine and tailnet DNS name visible in public certificate transparency logs. Choose a non-sensitive device name.
2. Install Node.js 24 LTS from [nodejs.org](https://nodejs.org/) if needed. Use Chrome with Tampermonkey and PokeCatch Tools. Mega Dock is optional and can be disabled on the Mac. SeaL's author previously warned that automation and reading future draws can cause resets or bans. SeaL's Apply changes and saves your team. The game has not been verified to permit this feature.
3. In Terminal type `cd ` followed by a space, drag the extracted **remote** folder onto Terminal and press Return. Run `node start.mjs`. Alternatively open **Start Mega Remote.command** from Finder if allowed by macOS. Review any Tailscale Serve prompt. Stop if you see an unexpected public sharing request.
4. Once the host starts, open [Mac Bridge](http://127.0.0.1:47321/mega-bridge.user.js) in Mac Chrome. Install **Mega Remote · Mac Bridge** in Tampermonkey. Only allow the bridge to connect to 127.0.0.1. If the script opens as text, use Tampermonkey's Install from URL with that same local link.
5. Reload the game and leave a single tab open with SeaL enabled. The bridge can open the SeaL panel on request.
6. In iPhone Safari, open the private https address printed in Terminal, including :8443. Add to Home Screen if desired. Test on cellular with Wi-Fi off and Tailscale on. Confirm the team matches, then tap Tiers and verify the Mac stays on its current screen. Tap Battles and verify SeaL opens on the Mac and the phone reports Confirmed.

## Everyday use

Keep the Mac plugged in and the lid open. The display may sleep. The launcher asks macOS to prevent idle system sleep only while the process runs. Exempt the game from Chrome Memory Saver. Background tabs can still be throttled. The login item restarts the host when you log in. For foreground use only, restart manually and leave Terminal running. Control-C ends the session, including its foreground Serve command. Verify with `tailscale serve status`. The launcher does not reset other routes. If port 8443 is already configured it stops before making changes.

- Tap the connection status to poll the host. **Refresh** requests a report on the next bridge poll. **Mega → More → Open SeaL Dex on Mac** selects the Mac Pokédex.
- **Battles** opens the Mac panel. Choose a supported category and region, then tap **Calc** for a single fight. SeaL runs its own simulation. Calculation Requested confirms dispatch only. Check the reported scores and teams once the Mac finishes. A recalculation may show the prior result until the panel updates.
- **Apply** appears beside eligible Best results. Confirm the fight and team to request one click on the Mac. This changes the live team through SeaL and invokes the game save. It does not apply bans or start battle. The request expires after 15 seconds if undelivered. Applied reflects SeaL’s visible acknowledgment, not server sync. If uncertain, check the Mac before retrying.
- **Hunt** opens SeaL’s Hunt tab and displays up to 200 pending targets in priority order. Use the arrows while Off or Paused to move one position on the Mac. SeaL may skip unavailable targets. The state and order come from the next report. Commands expire after 15 seconds or when the list or mode changes.
- **Play Hunt Queue** requests a single press of SeaL’s existing power control after confirmation. It starts automated gameplay. SeaL historically warned of a possible save reset or permanent ban. The Remote leaves SeaL’s own warning untouched. Play is unavailable when that warning is displayed. **Pause Hunt Queue** uses SeaL’s global pause. Resuming can restart other paused SeaL tasks too. Remote never starts or resumes a queue on its own.
- **+ Hunt** requires Bridge 0.5.1 and SeaL Auto off. On Elite ✦ catch cards, confirm the Pokémon to add it to the Mac Hunt queue. **Hunt Requested** means the button was pressed. **In Hunt** confirms SeaL reports queue membership and prevents toggling the Pokémon back out. The remote never enables Auto or starts a hunt. Turning Auto on separately can cause repeated battles and risks a game account reset or ban.
- **Start Fight** on the map requires Mac Bridge 0.4.1 or later. For Events, see **Start an Event Fight** above. After a confirmed Best team Apply, use **Open Map**, **Select Region** and **Select Opponent** as needed. The button changes to **Start Fight** once the game shows the matching opponent, tier, team and enabled fight control. Verify the confirmation before starting. **Fight Requested** means the game button was pressed. It does not verify that the game accepted the fight. Check the game rules before using remote controls.
- Available for standard Legendary Zones, Elite I–V and Elite League I–V. The offer expires in three minutes or on a changed team or closed panel. **Check Mac Map** means the game controls or team could not be verified. Gyms, special tiers and other modes are excluded. There are no retries or automatic battles.
- **Custom Simulation** opens SeaL’s trial editor where available for Events, Elite and Leagues. Select a slot, swap Pokémon using the paged picker or try rank, Lv 100, shiny and taste changes. SeaL recalculates the trial. Find What to Train searches for upgrades. Stock Only changes the SeaL preference on the Mac. Clear Trial empties only the simulated team. Apply targets the original Best row only. Trial edits do not change the live team.
- **Mining** opens SeaL. For a phone draft, choose **Manual Setup** or **Mega → More → Mining Teams**. Select the area shown in the bay. **Suggest Team** fills empty slots using Tracker’s historical solo references, Lv and rank. **Drop** changes the phone draft. **+ Team** starts a separate draft, reserving each copy once. Drafts clear on reload. Battle Draft is separate.
- Mac Bridge 0.4.0 adds free bays, daily usage and manual team editing. If the saved day differs from today in Paris, check availability in the game. Unknown usage can leave used copies in suggestions. The game picker determines which copies are selectable.
- Tap **Open Underground** if offered, then **Edit Bay** on an idle bay. **Set** and **Remove** each ask before changing one Pokémon on Mac. These actions use the game's picker and may save immediately. The phone can only edit a picker it opened. If the game hides a control or filters a Pokémon, it can be unavailable. **Close Picker** leaves the current team in place. The manual picker cannot dispatch an expedition. Use the applied SeaL team to start one. Check current game rules before using remote controls.
- **Battle Draft** is a phone scratchpad for six Pokémon. Verify availability separately.
- **Leveling** budgets known inventory across Team and PC. **Rank Up**, **Shiny** and **Tiers** use the bundled community lists. Drafts reset when you reload the dashboard or restart the bridge.
- **Connected** means the bridge has reported within 90 seconds. It doesn't guarantee that the game is progressing. The status next to the open view reflects SeaL's status indicator. A missing list can indicate an unsupported save format. Reports are normally sent every five seconds. Commands expire after 30 seconds. Chrome throttling can make a request time out. Try once the game tab is active.
- Team shows current members. Candy shows individual requirements for those members only. It shows each Pokémon’s needs independently of inventory. Away lists Pokémon currently assigned to Underground or Day Care. Open **Timers** for return and hatch times.
- If the phone cannot connect, check whether another VPN displaced Tailscale on iOS. Test the private address in Safari on the Mac. Check the same Tailscale login, Serve status, hostname, port and access rules. Do not expose either loopback port to the LAN or internet.

## Privacy and verification

The host binds only to IPv4 loopback. Port 47321 serves the bridge and accepts limited reports. Port 47322 is for Tailscale Serve. The dashboard requires the configured hostname and Serve's owner identity header. Any permitted device signed in as that owner can use it. This assumes a trusted Mac, including other local processes that can contact loopback and supply headers. Never put an untrusted proxy in front of these ports. Use Tailscale Serve only.

Reports contain grouped Bag quantities, training slots and locks, proposed candy costs, native gem choices, names, session-specific copy numbers, locations, visible battle controls and results, current Mining bay labels, current-round team summaries, visible floor ranges and controls, daily use and eligible picker copy numbers, collection totals, current team, away members, rank, Lv, shiny, candy counts and estimates, bay, egg and training timers, species and shiny results for incubating eggs, active panel and a fixed status code. For Sim, reports also include species and form numbers, taste values, excluded moves, regional shiny bonus steps, game speed, Auto Switch and limited stats for saved loans. Raw saves and Pokémon unique IDs remain in the browser. Reports and pending actions live in memory. No external analytics. The bridge remains installed when the host stops. Disable it in Tampermonkey to stop local connection attempts.

The phone requests portraits through its own dashboard. On a cache miss the Mac fetches the game's public PNG for the species or form and shiny variant. The game asset host can see the requested image and the Mac’s network address. These requests contain no account details, cookies, roster or inventory. Missing artwork falls back to the text. The Mac caches up to 320 images in memory.

Development checks from the project root use `node remote/updates.test.mjs`, `node remote/server.test.mjs` and optionally `python remote/browser_test.py` with Playwright and Chromium. 0.6.0 Mining was also checked against [SeaL 6.16.14's renderer](https://github.com/SeaL773/pokecatch-tools/blob/6cad15708ca99ef71acc057654e7e030d58b20cc/src/370-view-mining.js) with synthetic inputs. Run `MEGA_PHONE_WEBKIT=1 python remote/browser_test.py` with Playwright WebKit installed to exercise the phone in WebKit. Both modes use a Chromium Mac fixture, simulated identity headers and synthetic data. Navigation checks cover 320, 382, 430 and 844 CSS pixels. They exercise controls and layout. They do not measure real battle or expedition outcomes. Mac CLI, Tampermonkey permissions, actual Tailscale Serve headers, Safari, cellular and overnight operation require device verification.


## Optional GitHub Bridge Feed

For a reviewed release, `node remote/build-feed.mjs` generates the complete userscript and matching metadata in remote/. Publish both together on dev/mega-remote only after approval. Never install bridge.js directly. The default Mac installer continues using local URLs. A GitHub installation uses the same script identity and keeps reports on loopback. Tampermonkey polls GitHub independently of server releases, so the bridge can get ahead of the dashboard. Local request counters cannot see GitHub checks. Verify the active build after reloading. Switching sources may require a one-time Tampermonkey update on Mac.
