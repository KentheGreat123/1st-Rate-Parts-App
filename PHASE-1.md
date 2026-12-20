# 1st Rate HQ • Phase 1

Review branch only. The existing Android project and credentials are private. This branch contains the new code, the complete SQL review and repeatable local checks. The web app at the repository root stays unchanged.

## What the rules do

[The single SQL review and migration](security/HQ-phase1.sql) lists every reviewed application table, all function definitions, all client grants and the three Edge handlers. It includes both versions where older clients can still call them. Existing bodies outside this change appear as comments so they cannot overwrite newer work. The two changed functions check for source drift before applying. The final section reproduces the deployed Edge checks with the administrator ID and customer names replaced by labels. These comments are for inspection only.

* The 20 existing parts_hq tables and new android_release have no client policies. Row security denies access by default and the app roles have no schema or table rights. The sole public application table, parts_signal, grants signed-in users read access to their own refresh counter only. No client can write any of these tables directly. The Supabase-managed auth.users directory is read inside trusted functions, never granted to clients by this migration. This review covers HQ application objects only.
* parts_live and parts_transfer_v1 previously allowed technician stock changes. Both now require office or admin. parts_csv_v1 checks the same roles and passes each change through parts_live. parts_places_v1, parts_minimum_v1 and parts_photo_v1 require office or admin for edits. parts_tools_v1 and v2 restrict assignments and edits to those roles.
* parts_hq_v1 reserves catalog changes for office or admin and team controls for admins. Technicians can still request parts and manage their own tasks. parts_preferences_v1 permits personal settings and restricts team changes to admins. parts_history_v1 and v2 restrict recording to admins. Office staff and admins can record outcomes in v2.
* parts_live requires admin for role changes. parts_staff_v1 requires admin to list, create or cancel invitations. Activation uses the verified signed-in email, unexpired invitation, stored role and current administrator membership of the inviter. It cannot overwrite an existing member. hq-invite calls this check with the caller's token before sending an email.
* parts_hub_v1 and v2 constrain private threads to the signed-in person and selected peer. They use the session identity for sending and only the recipient can mark messages seen. parts_hq.given is an internal name helper. parts_team_chat_v1 is shared by admins, office staff and technicians. Shared chat is separate from private mail.
* parts-estimates requires the configured administrator and a live admin role. parts-pilot verifies the configured account, with admin checks at the server gates. parts_price_gate and parts_pilot_gate are service-only. No Housecall Pro credentials are included. The existing estimate pilot is unchanged.
* parts_release_v1 returns one release record for an active member. Only the database operator can publish. The Android check compares integer build codes on startup with a saved session and on initial live data load after login. It blocks the app for a known mandatory update, remembers it offline, and allows retry. A device that has never obtained a requirement cannot discover it offline. This is an app prompt, not server-side minimum-version enforcement. Previously installed 1.38 has no update checker. Install the first compatible update manually.

## Apply and test

1. Back up the database and compare the current grants, policies and routines against the review. Test the SQL on a staging copy as the database owner before production. Keep the default private schema private. The transaction preserves business rows. Review all later schema changes separately. [Supabase function permissions](https://supabase.com/docs/guides/database/functions) and [row security](https://supabase.com/docs/guides/database/postgres/row-level-security) explain why both privilege checks are necessary.
2. Publish one verified release row with the SQL below after substituting the real staff-accessible URL, version code and display name. Use false by default. Change to true only after a successful staff download and installation. Set it back to false to lift a requirement, keeping a valid row so previously blocked devices can refresh. The app accepts Google Drive file view links and APK releases from this repository. Never put a credential or signed access token in the link.

```sql
INSERT INTO parts_hq.android_release(singleton,version_code,version_name,download_url,required)
VALUES (true,39,'1.38','https://drive.google.com/file/d/REPLACE_WITH_FILE_ID/view',false)
ON CONFLICT(singleton) DO UPDATE SET
 version_code=excluded.version_code, version_name=excluded.version_name,
 download_url=excluded.download_url, required=excluded.required
WHERE excluded.version_code >= parts_hq.android_release.version_code;
```

3. From a clean copy of the private 1.38 Android build folder containing the bundled assets, run `node <checkout>/android/apply.cjs` once. Run the existing android.ps1 and existing private signing process. This targets 1.39 code 40. Reserve a different, higher build code for any subsequent build. Do not publish a parallel build under the same number.
4. For the local checks, install Node 24 and run `npm install --no-save --package-lock=false @electric-sql/pglite@0.6.3 playwright-core@1.66.1` in a disposable checkout. Set CHROME_PATH if Chrome is outside its standard Windows path. Run `node tests/security.cjs` and `node tests/update.cjs`. The first uses in-memory PostgreSQL with synthetic identities, simplified tables and the reviewed function bodies. The second uses Chrome and a simulated Android bridge. Neither touches live business data. Verify real gateway, Android and account behavior separately.

## Ten checks before every release

Schedule one release window per day at most. Batch routine fixes together. Only urgent fixes get another release that day. Record the reason, tester, build code, certificate, download link and rollback plan.

1. Verify the package ID, higher build code, same signing certificate and absence of secrets in public files.
2. Install over the previous version on a test phone. Check saved data, preferences and return from switching apps.
3. Sign in as each role. Check disabled accounts and test invitation expiry, activation and reuse with staging accounts.
4. Repeat direct permission tests. Check that technicians and viewers cannot change counts, prices, roles or invitations.
5. As office staff, adjust and transfer test inventory. Check CSV differences, minimum alerts, locations and ledger totals.
6. Test part and model scans, typed lookups, diagrams, Chip and offline saved results.
7. Assign and return a tool. Check maintenance dates, tasks, work board and notifications.
8. Send test chat and private messages in staging. Check delivery, persistence and exclusion of a third account.
9. Review a test estimate and Price Book change using a mock service. Cancel and check that no real write occurred.
10. From a staff phone, test download access, optional dismissal, mandatory retry, offline reopening and clearing the prompt after installing. Check the small-screen layout and Android Back behavior.
