# Gaia Story — Online World & Animated Frontend 1.0
## Alpha v0.0.15 — developer / closed-alpha build

### Included in this release

- Native GameMaker YYZ (separate download), based on the uploaded Alpha v0.0.14.
- Animated fantasy title scene using the existing project sprites and soundtrack: layered scenery, sun/sky tint, clouds, flowing waterfalls, swaying trees/foliage, lights, particles and periodic rain.
- Main menu with Continue, Local Characters, Online Alpha, Settings, Patch Notes, Game Guide, Community, Credits and exit confirmation. Up/down/Enter navigation on the title menu. Existing local character roster, wardrobe, tutorial, quests, 15 specializations, skills, inventory and maps remain in local play.
- Settings: resolution, fullscreen, texture smoothing, reduced-motion treatment, weather/particles, original/classic motion, master/music/effects volume, mute, display/audio defaults. Settings and server address persist locally. Existing saved characters are not migrated, erased or re-used online.
- Online: invitation-only account creation, password hashing, short-lived server sessions, three persistent online characters per account, one shared zone (Crystal Glade), synchronized movement/jump/attack, nameplates, appearances, realm chat, shared Mosslings, server-owned combat cooldowns, respawning enemies, XP and gold. All classes share the basic combat test. Server cap 25 concurrent players, not a proven capacity.

This is a **multiplayer vertical slice**, not yet the full MMORPG conversion. Online and offline characters are intentionally separate. Existing offline maps, gear, specializations, quests and shops have not been migrated to the server. Parties, friends, private chat, trading, guilds, shared quests, online gear, account recovery, moderation tools and full anti-cheat are future stages. The same test realm is shared by all connected players, not separate channels. No remote server is included or automatically provisioned.

### Step 1 — start your local test server (Windows)

1. Download and install Node.js 24 LTS from https://nodejs.org/ if not present. No npm packages are required.
2. Extract the server ZIP to its own folder. Double-click `Start_Local_Server.cmd`.
3. Leave the server window open. It listens only on your PC at `http://127.0.0.1:8787`.
4. Open the generated `local-invites.txt` with Notepad. It contains five comma-separated invitation codes. Use one code per new account. Never publish these codes.
5. Optional health check: open http://127.0.0.1:8787/health in your browser. You should see a JSON status with `ok: true`.

Linux/macOS manual local launch (also works in PowerShell with appropriate environment syntax):
```sh
export GAIA_INVITES="$(node -e "console.log(Array.from({length:5},()=>require('node:crypto').randomBytes(18).toString('hex')).join(','))")"
# save the value privately if you need to issue unused codes later
echo "$GAIA_INVITES"
node server.mjs
```
The default bind is loopback. No ports should be forwarded for this local test.

### Step 2 — import and run the native GameMaker project

1. Back up your v14 YYZ and existing Windows save folder before testing.
2. Open GameMaker and import the Alpha v0.0.15 YYZ as a new project. The existing v14 project is not overwritten by the new archive.
3. Run the project with Windows VM. Check the animated title and Local Characters first.
4. Click Online Alpha. Enter server address `http://127.0.0.1:8787`.
5. Enter a unique username (3–16 letters/numbers/underscore), a password of at least 8 characters, and one invitation. Click Create account.
6. Choose an empty online slot. Create an online character. Click Enter Crystal Glade.
7. A/D or arrows move; Space jumps; Z attacks near a monster; Enter opens/sends chat; Esc cancels chat or returns to character selection. The Leave World button also returns to the roster.

### Step 3 — verify two players

Export a Windows ZIP from GameMaker, extract it to its own folder, and launch the executable twice (or run the IDE build and one exported executable). Use separate online accounts and unique character names. Register each with a different invitation. On the same PC, both use the same loopback URL.

- Both clients should show the same players and realm population.
- Walk/jump in one client and check movement in the other.
- Chat and confirm the message appears in both clients.
- Walk east to the Mosslings; press Z near one to damage it. Both clients should see shared enemy damage/respawn. The final hit receives XP/gold. Level progression is saved on the server.
- Leave and re-enter or restart the server, then sign in to check persistent XP/gold.
- Turn off the server to test disconnect and return-to-roster handling.
- Test offline separately: character load/create, existing quest, inventory, talent trees, map transitions, settings, save/return, exit.

### Step 4 — internet multiplayer (not necessary yet)

Itch.io is the client distribution service, NOT the world host. Do not distribute the server ZIP, invitation list, or data folder as a game download. The hosted client needs the correct online endpoint.

After local testing, choose a private VPS with Node.js 24 LTS; use a real DNS domain that you control and a valid HTTPS certificate. Keep the Node process bound to 127.0.0.1:8787 behind a TLS reverse proxy; use a non-root service account and a process manager. The sample Caddyfile illustrates a reverse proxy on the same machine. Set GAIA_DATA to a persistent private directory and GAIA_INVITES to a comma-separated private list of random codes (minimum 16 characters). Only send one code to each approved player. Provide the real `https://...` hostname to testers. They can enter and save it in the client. Plain HTTP remote addresses are deliberately rejected.

Do not expose port 8787 directly. Firewall the host, allow only intended TLS web traffic, maintain OS/Node updates, restrict data file access, create encrypted backups, and set up monitoring. Use the service manager's private environment configuration; avoid committing keys or account data. No hosted server, domain, admin interface, external database, or TLS certificate was provisioned here. Before opening access outside a small group, have the deployment/security reviewed, implement account recovery and moderation/abuse controls, verify TLS, and perform load tests. Authentication throttling behind proxies is deliberately conservative and may limit simultaneous registration bursts. Chat is public in the test world. There is no chat moderation interface in this version.

### Operation & backups

The single-process server uses an atomic JSON file (`data/world.json`), not PostgreSQL. Never run multiple server processes on the same data file. Close the server before making a consistent backup. Account passwords are salted and hashed using scrypt; invitation hashes and character progress are persisted. Session tokens are in memory and lost on restart. The server removes inactive players after 12 seconds. Online credentials are not saved in the client INI.

Add random invitations by generating more with:
```sh
node -e "console.log(require('node:crypto').randomBytes(18).toString('hex'))"
```
Add these to the comma-separated list and restart the server. Consumed invitation hashes remain in world.json and cannot be used again. No account-recovery workflow is implemented.

### Validation status

Run `node test.mjs` to exercise the real API with two simulated clients on localhost. Tests validate access control, invitation reuse rejection, character creation, shared movement, chat, server-owned rewards, ignored forged position/currency, logout, hashed password storage and persistence across a restart. It starts its own server at port 18787, creates temporary data and cleans up afterwards.

The server test suite was run successfully in the build environment. The native project archive was structurally checked for file integrity, resources and GML delimiter balance; GameMaker IDE/runtime is not installed in the build environment, so the client has NOT been compiled or exercised with actual GameMaker windows. Perform the local tests above before uploading a new executable to itch.io. No verified claim is made about multiplayer performance at 25 concurrent players.

Frontend settings are limited to implemented configurations. Advanced key remapping, loading screen designs, separate ambient audio, fully dynamic day/night gameplay, server news feed, update manifest and full account recovery are not implemented. Community link is entered by the user because the actual itch.io game page URL was not provided. No third-party art or music was fetched; the existing project assets are used.
