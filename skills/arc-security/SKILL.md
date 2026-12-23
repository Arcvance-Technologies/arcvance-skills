---
name: arc-security
description: Test every role against what it may and may not see and do, from the permissions table in the system design, plus the basics every product must get right. Run by /arcvance in the implement phase.
disable-model-invocation: true
---

# Security and permissions check

A staff member who can see another branch's takings, or a customer who can open someone else's booking by changing a number in the address, is the kind of mistake tests written by the developer rarely catch. Run this with the acceptance review, after each milestone and before the build is called finished. Write `12-security.md`, one section per run, newest at the top: the state tool reads the newest row for each check, so a fixed failure is cleared by a newer `pass` row with the same words, never by editing the old one.

Sources: the `## Permissions` table in `07-system.md` (every role against every action, allow or deny), `05-brd.md` section 10 (personal data), and the running product with its demo accounts, one per role. Test only this product, on this computer, with the demo accounts: never another system, and never real people's data.

**A feature added to an existing product**: the tables hold what the feature adds, changes or makes worse. A weakness that was there before and is no worse goes under `## Already there`, with who could do what and the smallest fix, never as a `pass`. The owner is always told about it and decides; it does not hold up the feature.

## 1. Every role against every action

For each cell of the permissions table, try the action as that role, through the API the screens use, and compare with what the table says:

| Role and action | Expected | Result | Request made and response |
|---|---|---|---|
| Stylist sees another branch's bookings | deny | pass | GET /branches/2/bookings as stylist of branch 1 → 403 |
| Receptionist refunds a payment | deny | fail | POST /payments/7/refund as receptionist → 200, refund made |

- Try the denied actions the way a curious user would: change an id in the address, call the API directly, reuse another user's link.
- `Result` is one word alone, `pass` or `fail`; the state tool refuses anything else. A cell you could not test is `fail`, with the reason in the last column, never left out.

## 2. The basics

One row each, in a second table with the same columns (`| Check | Expected | Result | What was tried and seen |`), `pass` or `fail` with evidence: sign-in required on every private page and API; passwords never stored or logged in plain text; no secret in the code or the repository history; input checked on the server (try a quote, a very long text, a script tag); a user's data deleted or exported when the BRD says it must be; too many sign-in attempts slowed or stopped; personal data only shown to the roles the BRD allows.

## 3. Result

Under the tables: every `fail`, most dangerous first, with who could do what to whom, and the smallest ticket that fixes it. The state tool refuses `done implement` while the newest result of any row, a basic included, is not `pass`.

Return the counts, the failures with their proposed tickets, and anything the permissions table itself is missing (an action no row covers). Change no code.
