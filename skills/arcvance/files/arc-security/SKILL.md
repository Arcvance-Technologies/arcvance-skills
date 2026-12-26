---
name: arc-security
description: Test every role against what it may and may not see and do, from the permissions table in the system design, plus the basics every product must get right. Run by /arcvance in the implement phase.
disable-model-invocation: true
---

# Security and permissions check

A staff member who can see another branch's takings, or a customer who can open someone else's booking by changing a number in the address, is the kind of mistake tests written by the developer rarely catch. Run this with the acceptance review, after each milestone and before the build is called finished. Write `12-security.md`, one section per run, newest at the top: the state tool reads the newest row for each check, so a fixed failure is cleared by a newer `pass` row with the same words, never by editing the old one.

Sources: the `## Permissions` table in `07-system.md` (every role against every action, allow or deny), `05-brd.md` section 10 (personal data), and the running product with its demo accounts, one per role. Test only this product, on this computer, with the demo accounts: never another system, and never real people's data.

**A feature added to an existing product** is judged by the access rules that product already has:

- It has sign-in or roles: a new route that skips them is a `fail`.
- It has none at all, for anyone: that is one entry, the first under `## Already there`, saying what a stranger can now do with the new routes as well. It is not a row for every route, and the sign-in basics are left out.
- Everything else that was there before and is no worse goes there too: who could do what, and the smallest fix. Never write it as a `pass`.

`## Already there` does not hold up the feature. The owner is always shown it and decides. The tables hold what the feature itself adds or breaks: its own rules, its input checks, data it shows that nobody could see before without need.

## 1. Every role against every action

For each cell of the permissions table, try the action as that role, through the API the screens use, and compare with what the table says:

| Role and action | Expected | Result | Request made and response |
|---|---|---|---|
| Stylist sees another branch's bookings | deny | pass | GET /branches/2/bookings as stylist of branch 1 → 403 |
| Receptionist refunds a payment | deny | fail | POST /payments/7/refund as receptionist → 200, refund made |

- Try the denied actions the way a curious user would: change an id in the address, call the API directly, reuse another user's link.
- `Result` is one word alone, `pass` or `fail`; the state tool refuses anything else. A cell you could not test is `fail`, with the reason in the last column, never left out.

## 2. The basics

One row each, in a second table with the same columns (`| Check | Expected | Result | What was tried and seen |`), `pass` or `fail` with evidence: sign-in required on every private page and API; passwords never stored or logged in plain text; no secret in the code or the repository history (`secure.mjs audit`, beside `arc.mjs`, reads every commit); input checked on the server (try a quote, a very long text, a script tag); a user's data deleted or exported when the BRD says it must be; too many sign-in attempts slowed or stopped; personal data only shown to the roles the BRD allows.

## 3. Result

Under the tables: every `fail`, most dangerous first, with who could do what to whom, and the smallest ticket that fixes it. The state tool refuses `done implement` while the newest result of any row, a basic included, is not `pass`.

Return the counts, the failures with their proposed tickets, and anything the permissions table itself is missing (an action no row covers). Change no code.
