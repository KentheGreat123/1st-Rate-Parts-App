# Phase 3 • Estimates and manuals

This review branch includes the earlier phases. It does not enable production access by itself. The APK is a local candidate using the same 1.39 build code as earlier phase candidates. Install over 1.38 on a test device only after the server is ready. Do not distribute multiple candidates under the same version.

## Using HQ

* Authorized HCP administrator — Choose a part, select Estimate, and search by number, customer, or HCP record ID. Number lookup can continue through older groups of 75. Choose the option, review existing lines and new amounts, type the displayed number, then confirm. A review alone never sends an estimate change. Price Book saves still have their own confirmation.
* Admin — Open Admin → Service manuals. Set brand, model and title or revision. Choose a PDF or paste an approved, direct HTTPS link. Save after checking the model tag. Uploaded documents remain in private storage. Links require a connection to the original site. Use only files you have permission to share.
* Technician — Home → Model → enter or scan a model. Select the brand and revision. Change pages, jump by page number and zoom. Search ignores letter case and spaces, preserves punctuation and matches model prefixes. The first 100 results are ordered with exact models first. Narrow broad searches by entering more characters.
* A model tag is entered by an administrator. The reader does not infer compatibility or interactive hotspots from a PDF. Existing verified interactive parts references are retained as [catalog data](android/data/catalog.json). The viewer still checks revision, model, page titles and part numbers before attaching artwork to that data. Other documents open as plain pages.

## Server rollout for the maintainer

1. Use a staging copy of the existing project. Back up data and deployed function versions. Review and apply [Phase 1](security/HQ-phase1.sql) first. Its comments describe the older deployment. [Phase 3 SQL](security/HQ-phase3.sql) supersedes its estimate gate. Edge source in [supabase/functions](supabase/functions) supersedes the historical comments.
2. Check existing storage policies for broader access before applying Phase 3. Stop submissions during migration and reconcile any legacy pending transactions. Apply Phase 3 SQL as database owner. It creates a private PDF bucket, metadata, access checks, separate submission records and a replacement service-only gate. Existing business rows and past receipts remain. See [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control).
3. Set the server secret HQ_HCP_ADMIN_ID to the previously authorized administrator's Supabase user ID. Retain PARTS_ESTIMATE_HCP_KEY only in server secrets and the existing platform-provided Supabase variables. No owner file is needed. This release preserves the configured administrator restriction. It expands eligible estimates without expanding employee privileges.
4. For links set HQ_MANUAL_ORIGINS to a comma-separated list of exact trusted public HTTPS origins with no trailing slash. Leave empty for uploads only. Use only trusted public DNS and hosts under reliable control. No redirects, query tokens, credentials or nonstandard ports. The proxy fetches only approved origins, with no caller credentials forwarded. Both PDF paths enforce 25 MB. The viewer retains its bundled worker, disabled eval, WebAssembly, XFA and font face loading, and its image-size ceiling. Android navigation rules and content security policy are unchanged.
5. Deploy parts-estimates, parts-pilot and manual-pdf together with JWT verification enabled. Confirm an active administrator can review, and unauthorised accounts cannot. A review supersedes an older unsubmitted review for the same estimate. Tickets expire in five minutes. Each submission must match the reviewed company, estimate, number, option and fingerprint. A pending or uncertain write blocks that estimate until an operator reconciles it against Housecall Pro. Do not retry automatically. Legacy pending or uncertain attempts also block the affected estimate.
6. Confirm staging role checks, PDF access and real phone behavior before a production rollout. Keep the 50-line verified update limit, open option checks and existing restrictions on unsupported line types. If reverting, suspend submissions and reconcile unresolved attempts before restoring previous functions and gate. Preserve receipts, manual records and private files.

## Build and test

Use Node 24 and Chrome. From the checkout root run the following.

```powershell
npm ci --prefix android/pdf --ignore-scripts
npm ci --prefix tests --ignore-scripts
npm test --prefix tests
```

The tests use temporary PostgreSQL tables, mocked Housecall Pro requests, simulated storage and a generated two-page PDF. No external records are changed. Use the [private Android build steps](PHASE-2.md) after installing the dependencies above. Both apply.cjs and assemble.cjs rebuild the PDF bundle in the private Android wrapper. The Phase 2 identical-source comparison applied only to that refactor. No PDF, private configuration or APK is committed.

## Short staging checklist

1. Find a recent and an older estimate. Test a wrong number, denied access and an offline lookup.
2. Review and cancel. Check that no line changed and a wrong number cannot enable confirmation.
3. With a designated staging estimate, confirm once and verify existing lines, tax and exactly one addition.
4. Upload an authorized two-page PDF and try a trusted link. Verify wrong files and unapproved links are rejected.
5. Search as a technician, open both pages, zoom, and verify the technician cannot publish.
