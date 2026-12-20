# Phase 4 • Field notifications, employee invitations and Android size

This is a release candidate. No live systems are configured by checking out this branch. Keep production on the existing version until all earlier migrations and the phone checks below pass. Do not distribute different builds with code 40.

## What staff will see

* Under Settings → My settings → Notifications, enable push, permit Android notifications, choose individual categories and save. Reopen that panel to see the device registration status. The separate in-app summary and the team's existing phone alert pause remain available.
* Low stock alerts are triggered when a count crosses below a positive minimum. One transaction is grouped by van. Admins use watched locations. Other staff use their selected van or all locations. Team and direct messages omit the sender. Only the recipient gets private message alerts. The phone notification does not contain the message body.
* Task creation offers an account picker. Only newly assigned tasks with a selected account generate assignment alerts. Old names remain unchanged. A shared first name includes a short identifying suffix. If the directory is unavailable the app labels the manual name field as unable to send alerts.
* Tools currently held and due back today are checked from 8 AM Central onward. The due date and tool tag identify each reminder. This uses America/Chicago for the Texas office. Inspections and maintenance retain their existing in-app reminders.
* The invite email opens the Android app when installed and verified. Otherwise it opens an installation page. After installing, reopen the email. If another app intercepts the link, use Copy private invitation and paste it into Accept invitation in HQ. The token is carried in the URL fragment and removed from the visible fallback URL. Opening the page never consumes the invitation.

## Staging and production checklist for the maintainer

1. Deploy the previous phases to staging, back up the schema and review [Phase 4 SQL](security/HQ-phase4.sql). Apply it before the APK. Keep the existing hq-invite function and its admin checks. The migration caps new pending memberships at 24 hours and adds verified-email, active-creator and expiry checks. Existing activation consumes a matching invitation in a transaction. The board migration checks the existing function body and preserves role restrictions. New visibility and completion rights apply to the assigned technician's task. Device and event tables are private. Only the service role can lease or acknowledge events.
2. Register com.firstrate.parts.estimates as an [Android Firebase app](https://firebase.google.com/docs/cloud-messaging/android/get-started) and enable the FCM HTTP v1 API. Set Supabase Edge secrets HQ_FIREBASE_PROJECT, HQ_FIREBASE_SENDER, HQ_FIREBASE_APP_ID and HQ_FIREBASE_ANDROID_KEY from the Firebase Android project configuration. Use an Android key restricted to this package and its signing certificate, with the Firebase APIs needed for registration enabled. The signed-in app obtains only client configuration at runtime. It keeps it in app-private preferences for process restarts. No service account material goes to the phone.
3. Use a dedicated, least-privilege Firebase messaging sender. Set HQ_FCM_SERVICE_ACCOUNT to its JSON credential in the server secret store only. Generate a long random HQ_DISPATCH_SECRET. Deploy [hq-push](supabase/functions/hq-push/index.ts) with JWT verification enabled. [FCM server authorization](https://firebase.google.com/docs/cloud-messaging/auth-server) uses short-lived OAuth credentials. Do not commit key files, paste them into chat, or log FCM registration tokens.
4. Set Vault values hq_project_url (without trailing slash), hq_anon_jwt (project legacy anon JWT accepted by the Edge gateway), and hq_dispatch_secret (same private scheduler secret). Apply [the separate scheduler](security/HQ-phase4-schedule.sql) using the [Supabase scheduling guidance](https://supabase.com/docs/guides/functions/schedule-functions). It runs once per minute, up to 40 device deliveries per batch, with bounded retries, expiring leases and removal of unregistered tokens. FCM acceptance does not guarantee immediate phone delivery. Registration refreshes on sign-in and while active. After Android force-stop, launch HQ again.
5. Serve [assetlinks.json](hosting/.well-known/assetlinks.json) at https://1stratehq.com/.well-known/assetlinks.json over HTTPS with application/json and no redirect. Its SHA-256 fingerprint matches the existing APK certificate. Serve [the fallback](hosting/invite/index.html) and fallback.js under /invite/ on that same host. Publish the approved signed APK at /download/1st-Rate-HQ.apk with its Android APK MIME type. Keep existing site routes intact. Avoid third-party scripts, analytics and link tracking on invite pages. Check [Android App Links verification](https://developer.android.com/training/app-links/configure-assetlinks).
6. Set the Supabase Invite user template to [invite.html](hosting/email/invite.html) for this HQ project. Verify that no unrelated app shares the template. Disable email click rewriting. Set the Supabase email OTP lifetime to at most 86,400 seconds. The shorter of the membership and Auth expiry wins. See [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates). Test with a fresh staging invite after publishing the site. Existing emails are not rewritten.
7. Verify with a device using adb shell pm verify-app-links --re-verify com.firstrate.parts.estimates followed by adb shell pm get-app-links com.firstrate.parts.estimates. Require verified status for 1stratehq.com. Test an invite on a phone without HQ, then on one with HQ. Test expired, cancelled and repeated links. Confirm a new employee gets just their invited role.
8. Test all four notifications while HQ is backgrounded on a real phone with Google Play services. Check another account, location filtering, category opt-out, disabled users, logout and notification permission denial. Verify inventory, tool returns, chat and board saves with push disabled as well. Run the [ten release checks](PHASE-1.md) before publication.

## Reproducible build

With Node 24 and Chrome, run these in the repository root.

```powershell
npm ci --prefix android/pdf --ignore-scripts
npm ci --prefix tests --ignore-scripts
npm test --prefix tests
```

The tests use a simulated Android bridge, synthetic users, local PostgreSQL, mock FCM transport and local Chrome. They do not send email, contact staff, change live estimates or modify production.

Use a private copy of the 1.38 wrapper with the original Android files, zxing.jar and assets. From that folder, with HQ_CHECKOUT set to the checkout's absolute path, run the following once. For a Phase 3 candidate replace apply.cjs with assemble.cjs. For later rebuilds rerun assemble.cjs and prepare.cjs. Gradle 9.6.0, JDK 17, Android SDK 37.2 and Build Tools 36 were used. This replaces the older standalone android.ps1 compile step.

```powershell
node "$env:HQ_CHECKOUT/android/apply.cjs"
node "$env:HQ_CHECKOUT/android/field/compress.cjs"
node "$env:HQ_CHECKOUT/android/field/prepare.cjs"
gradle assembleRelease
```

Sign build/outputs/apk/release/hq-release-unsigned.apk using the existing private keystore and verify with apksigner. Do not create a replacement key. Preserve the R8 mapping privately for diagnostics. The original PNG stays outside the packaged assets. The optimized build keeps the JavaScript bridge methods, enables unused code and resource removal, and uses a 91,260-byte WebP. The largest remaining asset is the bundled PDF viewer. Supplier capture.js and the PDF license are still required.
