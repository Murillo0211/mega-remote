# Mega Remote 0.1.0 · Mac preview

Keep this folder and its sibling dock and tracker folders together. This is a private dashboard for your own Mac. No public website, router port forwarding, or Tailscale Funnel is required.

## One-time Mac setup

1. Use the same personal Tailscale login on the Mac and iPhone. Check MagicDNS, HTTPS certificates and Serve are enabled for your tailnet. Your tailnet access policy must allow your iPhone to reach TCP port 8443 on the Mac. Use an untagged Mac on a trusted single-user account. Tailscale HTTPS certificates make the machine and tailnet DNS name visible in public certificate transparency logs. Choose a non-sensitive device name.
2. Install Node.js 24 LTS from [nodejs.org](https://nodejs.org/) if needed. Use Chrome with Tampermonkey and your existing Mega Dock 0.2.2 and PokeCatch Tools. SeaL's author warns that automation and reading future draws can cause resets or bans. This preview supplies no gameplay controls.
3. In Terminal type `cd ` followed by a space, drag the extracted **remote** folder onto Terminal and press Return. Run `node start.mjs`. Alternatively open **Start Mega Remote.command** from Finder if allowed by macOS. Review any Tailscale Serve prompt. Stop if you see an unexpected public sharing request.
4. Once the host starts, open [Mac Bridge](http://127.0.0.1:47321/mega-bridge.user.js) in Mac Chrome. Install **Mega Remote · Mac Bridge** in Tampermonkey. Only allow the bridge to connect to 127.0.0.1. If the script opens as text, use Tampermonkey's Install from URL with that same local link.
5. Reload the game and leave a single tab open with the Tools panel expanded. If the panel is closed, reporting can continue and remote view changes will say Check Mac Panel.
6. In iPhone Safari, open the private https address printed in Terminal, including :8443. Add to Home Screen if desired. Test on cellular with Wi-Fi off and Tailscale on. Confirm the team matches, then open Mac Controls and tap Tiers. Verify the Mac switches and the phone reports Confirmed.

## Everyday use

Keep the Mac plugged in and the lid open. The display may sleep. The launcher asks macOS to prevent idle system sleep only while the process runs. Exempt the game from Chrome Memory Saver. Background tabs can still be throttled. Start the host again after reboot or logout. Leave Terminal running. Control-C ends the session, including its foreground Serve command. Verify with `tailscale serve status`. The launcher does not reset other routes. If port 8443 is already configured it stops before making changes.

- **Check Now** polls the host. **Mac Controls → Refresh** requests a new report on the next browser poll. Other controls select Mega panels or SeaL's Pokédex. No remote shell, generic input, queue controls or save writes.
- **Connected** means the bridge has reported within 90 seconds. It doesn't guarantee that the game is progressing. The status next to the open view reflects SeaL's status indicator. A missing list can indicate an unsupported save format. Reports are normally sent every five seconds. Commands expire after 30 seconds. Chrome throttling can make a request time out. Try once the game tab is active.
- Team shows current members. Candy shows individual requirements for those members only. It does not allocate inventory or sync local Prep marks. Away lists Pokémon currently assigned to Underground or Day Care. No predictions of rewards or timers.
- If the phone cannot connect, check whether another VPN displaced Tailscale on iOS. Test the private address in Safari on the Mac. Check the same Tailscale login, Serve status, hostname, port and access rules. Do not expose either loopback port to the LAN or internet.

## Privacy and verification

The host binds only to IPv4 loopback. Port 47321 serves the bridge and accepts limited reports. Port 47322 is for Tailscale Serve. The dashboard requires the configured hostname and Serve's owner identity header. Any permitted device signed in as that owner can use it. This assumes a trusted Mac, including other local processes that can contact loopback and supply headers. Never put an untrusted proxy in front of these ports. Use Tailscale Serve only.

Reports contain collection totals, current team, away members, rank, Lv, shiny, candy counts and estimates, active panel and a fixed status code. Raw saves and Pokémon unique IDs remain in the browser. Reports and pending actions live in memory. No external analytics. The bridge remains installed when the host stops. Disable it in Tampermonkey to stop local connection attempts.

Development checks from the project root use `node remote/server.test.mjs` and optionally `python remote/browser_test.py` with Playwright and Chromium. Tested with simulated identity headers, synthetic game data and isolated Chromium at 320, 382 and 430 pixels. Mac CLI, Tampermonkey permissions, actual Tailscale Serve headers, Safari, cellular and overnight operation require device verification.
