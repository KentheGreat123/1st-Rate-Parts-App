# Scan to job • 1.40-test (41)

This is a test build. No release row, live database or Housecall Pro record is changed by uploading the APK. An APK uses the server configured in its private Android wrapper. Installing a test version does not isolate production data. Use a staging wrapper and accounts for the checklist.

## Setup

1. On a disposable copy with the earlier migrations through HQ-phase4.sql applied, run [HQ-scan.sql](security/HQ-scan.sql) as database owner. The transaction creates the assignment and audit tables, RPC and triggers, adds a stable stock row key for corrections and replaces the transfer and CSV functions. Check actual stock, moves and part_uses constraints with staging data. Older clients omit transfer and CSV reasons and will need updating before rollout.
2. In Inventory → Job assignments & mismatches, office or admin selects Assign job, enters the actual job number, selects an active technician and confirms the vehicle. Only pick a vehicle. Locations are legacy free text. The van name is the portion before “ · ”. Common warehouse labels are excluded. The office is responsible for classifying custom location names. One technician can have multiple active jobs on the same van. Close assignments before changing vans. A van rename or loss of technician access retires affected assignments.
3. These are HQ assignments. They do not import assignments from Housecall Pro or allow a technician to self-assign via settings or work-board tasks. Each number maps to an HQ history ID prefixed with hq:. No supplier orders, invoices or estimates are created.

## Phone checklist

* Use test van A with two units and a second van with the same SKU. Sign in as the assigned technician. Open Inventory → Scan to job online once. Confirm only the assigned job appears and adjustments, transfers and restocks are unavailable.
* Choose the job and enter a symptom. Scan one barcode, then tap Scan another and scan again. Check two history entries and a count of zero in A. The other van stays unchanged. Each scan uses one unit from the first positive bin in location order.
* Scan again at zero. Check the office mismatch and unchanged zero. Unknown SKUs also create a mismatch. Mark reviewed records a reason without changing inventory. Undo reverses the job use and restores only an actual deduction.
* Undo a deducted scan within ten minutes of server acceptance. Check the unit returns once. After ten minutes, verify only office or admin can undo by job number with a reason.
* In airplane mode with saved assignments, scan another unit. Reconnect with HQ open, refresh twice and verify one use. Queued scans are scoped to the signed-in account on this phone. Keep app data until synced. A closed assignment is refused, stays visible for office follow-up and never silently switches to the new van.
* Confirm manual changes, transfers and CSV restocks require reasons. Check Activity and job history after reopening HQ.

## Verification

Run npm ci --prefix tests --ignore-scripts and npm test --prefix tests with Node 24 and Chrome as in PHASE-4.md. The tests use local PostgreSQL fixtures, mocked camera frames and browser offline mode. No production data is required.

The private scan_events record retains the original technician, assignment, part, bin, server time, deduction flag, reviewer and undo actor/time/reason. Undo removes only the corresponding active part_uses entry. Read the historical job and van from scan_jobs using scan_events.assignment. Both tables deny direct client access. The screen lists pending mismatches, recent active uses and job-specific corrections. An audit query for the database owner follows.

```sql
select j.job,j.tech,j.van,e.request,e.sku,e.location,e.stamp,e.deducted,
       e.reviewed_at,e.reviewed_by,e.review_note,e.undone,e.undone_by,e.reason
from parts_hq.scan_events e join parts_hq.scan_jobs j on j.id=e.assignment
order by e.stamp desc;
```
