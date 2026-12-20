# Phase 2 • Android code and repeatable tests

## Run the checks

Install Node.js 24 and Chrome. From the repository root on Windows, run these commands in PowerShell.

```powershell
Set-Location tests
npm ci --ignore-scripts
npm test
```

On subsequent runs in that directory, use `npm test`. If Chrome is installed elsewhere, set `$env:CHROME_PATH` to the full path of the Chrome executable first. Tests stop at the first failing suite. No phone, sign-in credentials, APK or live database are required.

| Command from tests | Coverage |
| --- | --- |
| `node inventory.cjs` | Source assembly and file coverage, role controls, stock visibility, quoted CSV fields, leading zeros, invalid input, truck and bin rows, simulated 1,539-row Encompass export and 2,000-row limit |
| `node security.cjs` | Phase 1 SQL in disposable PostgreSQL, simulated accounts, private messages, database permissions, stock adjustments, existing and new transfer locations, stale counts, failed second writes and CSV rollback. Includes stock.cjs. |
| `node update.cjs` | Chrome with a simulated Android bridge and release service, optional and required prompts, offline behavior, update links and invalid destinations |

The database fixture uses synthetic records and simplified tables. Chrome simulates the download action. Physical installation, Android permissions, the live database and staff download access still require the [release checklist](PHASE-1.md).

## Where changes go

[android/src](android/src) is the source of the Android application logic. The existing web site at the root is independent. Edit the feature files and rebuild. Changes to generated HTML alone are overwritten on the next build.

| Directory | Responsibility |
| --- | --- |
| inventory | Stock, CSV, transfers, location lists, minimums and ledger |
| tools | Tool assignments, checks and equipment |
| parts-catalog | Catalog, unstocked entry, photos, history and symptoms |
| work-board | Tasks, requests and calendar |
| inbox | Private threads, team chat and badge |
| invites | Employee creation, pending invitations and acceptance |
| housecall-pro | Service calls, estimate search, cart, Price Book and confirmation |
| diagrams | Existing manual and diagram viewer |
| settings | Personal and company options, admin, suppliers, sounds and idle handling |
| shared | Navigation, permission predicates, synchronization, offline data, scanner and common UI |
| auth and home | Sign-in, lookup, Chip, shop and greeting |

The release check stays in android/update.js. The historical name canAdjust controls team actions too. Inventory editing uses canCreate. Database roles remain authoritative.

## Build with the private Android wrapper

From a clean private 1.38 build folder run `node <checkout>/android/apply.cjs` once to add the Phase 1 native bridge and assemble the feature files. From a folder already prepared for Phase 1 run `node <checkout>/android/assemble.cjs` instead. Use this second command after feature edits. Follow the existing android.ps1 build and private signing procedure. Keep generated HTML, credentials, APKs and signing material outside this public repository.

The assembler keeps the wrapper's HTML, CSS, vendor library and existing client configuration. It joins files in [order.json](android/order.json) into the original single script scope and keeps the greeting in its own script. The order preserves event registration, shared variables and startup timing. Add new files to the manifest. The assembler checks for duplicates, omissions and syntax errors.

Run `node <checkout>/android/assemble.cjs --compare` from an untouched Phase 1 build directory to compare every nonblank line with the refactored output, ignoring line endings and blank spacing. This comparison is for this refactor only. Functional changes in later phases should produce a difference.

This is a local verification build with the same candidate version as Phase 1. No new public release, live data change or signing-key change is part of this phase.
