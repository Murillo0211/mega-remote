# Mega Remote 0.2.1 · Private Preview

Keep this folder and its sibling dock and tracker folders together. This is a private dashboard for your own Mac. No public website, router port forwarding, or Tailscale Funnel is required.

## Updating From 0.1.0 or 0.2.0

Stop the old server with Control-C. Keep the old folder for rollback. Run the new server from the new remote folder, update Mac Bridge at the same local address and reload both tabs. Version 0.2.0 still supports the original battle calculations. New controls need Bridge 0.2.1.

## One-time Mac setup

1. Use the same personal Tailscale login on the Mac and iPhone. Check MagicDNS, HTTPS certificates and Serve are enabled for your tailnet. Your tailnet access policy must allow your iPhone to reach TCP port 8443 on the Mac. Use an untagged Mac on a trusted single-user account. Tailscale HTTPS certificates make the machine and tailnet DNS name visible in public certificate transparency logs. Choose a non-sensitive device name.
2. Install Node.js 24 LTS from [nodejs.org](https://nodejs.org/) if needed. Use Chrome with Tampermonkey and PokeCatch Tools. Mega Dock is optional and can be disabled on the Mac. SeaL's author warns that automation and reading future draws can cause resets or bans. SeaL's Apply changes and saves your team. The game has not been verified to permit this feature.
3. In Terminal type `cd ` followed by a space, drag the extracted **remote** folder onto Terminal and press Return. Run `node start.mjs`. Alternatively open **Start Mega Remote.command** from Finder if allowed by macOS. Review any Tailscale Serve prompt. Stop if you see an unexpected public sharing request.
4. Once the host starts, open [Mac Bridge](http://127.0.0.1:47321/mega-bridge.user.js) in Mac Chrome. Install **Mega Remote · Mac Bridge** in Tampermonkey. Only allow the bridge to connect to 127.0.0.1. If the script opens as text, use Tampermonkey's Install from URL with that same local link.
5. Reload the game and leave a single tab open with SeaL enabled. The bridge can open the SeaL panel on request.
6. In iPhone Safari, open the private https address printed in Terminal, including :8443. Add to Home Screen if desired. Test on cellular with Wi-Fi off and Tailscale on. Confirm the team matches, then tap Tiers and verify the Mac stays on its current screen. Tap Battles and verify SeaL opens on the Mac and the phone reports Confirmed.

## Everyday use

Keep the Mac plugged in and the lid open. The display may sleep. The launcher asks macOS to prevent idle system sleep only while the process runs. Exempt the game from Chrome Memory Saver. Background tabs can still be throttled. Start the host again after reboot or logout. Leave Terminal running. Control-C ends the session, including its foreground Serve command. Verify with `tailscale serve status`. The launcher does not reset other routes. If port 8443 is already configured it stops before making changes.

- **Check Now** polls the host. **Refresh** requests a report on the next bridge poll. **SeaL Dex** selects the Mac Pokédex.
- **Battles** opens the Mac panel. Choose a supported category and region, then tap **Calc** for a single fight. SeaL runs its own simulation. Calculation Requested confirms dispatch only. Check the reported scores and teams once the Mac finishes. A recalculation may show the prior result until the panel updates.
- **Apply** appears beside eligible Best results. Confirm the fight and team to request one click on the Mac. This changes the live team through SeaL and invokes the game save. It does not apply bans or start battle. The request expires after 15 seconds if undelivered. Applied reflects SeaL’s visible acknowledgment, not server sync. If uncertain, check the Mac before retrying.
- **Custom Simulation** opens SeaL’s trial editor where available for Events, Elite and Leagues. Select a slot, swap Pokémon using the paged picker or try rank, Lv 100, shiny and taste changes. SeaL recalculates the trial. Find What to Train searches for upgrades. Stock Only changes the SeaL preference on the Mac. Clear Trial empties only the simulated team. Apply targets the original Best row only. Trial edits do not change the live team.
- **Mining** shows active bays with visible Pokémon and status. A day with no remaining expeditions may have no active bays. No future rewards or expedition dispatch controls are provided.
- **Mining Draft** and **Battle Draft** are separate phone scratchpads for up to three and six Pokémon. They do not validate every activity restriction, reserve Pokémon across drafts, feed SeaL calculations or apply teams. Verify availability manually.
- **Leveling** budgets known inventory across Prep, Team and PC. **Rank Up**, **Shiny** and **Tiers** use the bundled community lists. Prep marks and drafts reset when you reload the dashboard or restart the bridge.
- **Connected** means the bridge has reported within 90 seconds. It doesn't guarantee that the game is progressing. The status next to the open view reflects SeaL's status indicator. A missing list can indicate an unsupported save format. Reports are normally sent every five seconds. Commands expire after 30 seconds. Chrome throttling can make a request time out. Try once the game tab is active.
- Team shows current members. Candy shows individual requirements for those members only. It does not allocate inventory or sync local Prep marks. Away lists Pokémon currently assigned to Underground or Day Care. No predictions of rewards or timers.
- If the phone cannot connect, check whether another VPN displaced Tailscale on iOS. Test the private address in Safari on the Mac. Check the same Tailscale login, Serve status, hostname, port and access rules. Do not expose either loopback port to the LAN or internet.

## Privacy and verification

The host binds only to IPv4 loopback. Port 47321 serves the bridge and accepts limited reports. Port 47322 is for Tailscale Serve. The dashboard requires the configured hostname and Serve's owner identity header. Any permitted device signed in as that owner can use it. This assumes a trusted Mac, including other local processes that can contact loopback and supply headers. Never put an untrusted proxy in front of these ports. Use Tailscale Serve only.

Reports contain names, session-specific copy numbers, locations, visible battle controls and results, active Mining bay labels, collection totals, current team, away members, rank, Lv, shiny, candy counts and estimates, active panel and a fixed status code. Raw saves and Pokémon unique IDs remain in the browser. Reports and pending actions live in memory. No external analytics. The bridge remains installed when the host stops. Disable it in Tampermonkey to stop local connection attempts.

Development checks from the project root use `node remote/server.test.mjs` and optionally `python remote/browser_test.py` with Playwright and Chromium. Checked against SeaL source 6.16.10. Tested with simulated identity headers, synthetic game data and isolated Chromium at 320, 382 and 430 pixels. Mac CLI, Tampermonkey permissions, actual Tailscale Serve headers, Safari, cellular and overnight operation require device verification.
