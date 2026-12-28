Gaia Story Realm 0.0.43 — Website 5.5 bridge revision
Derived from Gaia_Story_Server_v43_Companion2_Persistence.zip.
Only website-integration.mjs, website-bridge.mjs, server health integration version,
package test script and test/docs changed. Gameplay, wire protocol, account storage,
session format, existing codes, passwords and persistence implementation preserved.
New POST /website-privacy requires the existing secret GAME_BRIDGE_TOKEN and an
existing verified link_id. It only permits the linked account's own character,
persists distinct publication and equipment choices, and honors explicit opt-out
over legacy Railway allowlists. It does not publish login, private inventory, tokens,
currency, positions or private messages. Existing realm version remains 0.0.43;
health websiteIntegration is 3. Existing game and launcher need no source changes.
Before deploy: back up Railway /data and source, preserve volume and secrets.
Do not create fresh world data. Existing server package-lock remains compatible.
Local module-level privacy, companion integration and persistence tests passed.
Full network tests still require npm ci (ws dependency) and the user's staging realm.

v44 note: this original Website 5.5 bridge revision is retained without
schema or privacy changes. The active health release is now 0.0.44 and
motion version 3; the exploration geometry remains version 7.
