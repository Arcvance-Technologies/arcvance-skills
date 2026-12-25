# Ticket format

File: `tickets/NN-short-name.md`.

```markdown
---
id: 4
title: "[Booking] Customer can hold a free seat for 8 minutes"
type: feature
priority: must
area: Booking
milestone: 1
size: M
status: todo
needs: [1, 3]
connects: [5, 9]
covers: [F3, R1]
screens: [S2]
external:
---
## Why
As a <who>, I want <what>, so that <why>.

## What
Behaviour, screens, states and the exact words shown. Link the sections of the BRD, design and system files.

## Done when
- [ ] Something a person can check, failures included

## Connected areas
| Area | What this ticket touches | What could break | Check with |
|---|---|---|---|
| Payment (5) | Reads the hold's end time | Paying after the hold ended | QA-4.5 |

## How
Files or modules and what each is responsible for, the exact names and signatures that other tickets rely on, tables and API, the official package with its docs link, and the checks as steps, each with a result you can read:
1. Write the test for QA-4.1 → verify: it fails because the hold does not exist yet
2. Write the least code that passes → verify: the test passes
3. Run the whole suite and the build → verify: exit 0

## QA testing
| ID | Type | Start with | Steps | Expected | Run | Result |
|---|---|---|---|---|---|---|
| QA-4.1 | normal | Seat A1 free | 1. Open the show 2. Tap A1 | A1 is held, timer starts at 8:00 | auto | |
| QA-4.2 | failure | A1 held by someone else | Tap A1 | "This seat was just taken", seat turns grey | auto | |
| QA-4.3 | edge | Two customers, A1 free | Both tap at the same moment | Exactly one gets it | auto | |
| QA-4.4 | edge | Slow network | Tap A1 twice quickly | One hold only | manual | |
| QA-4.5 | regression | A hold that has ended | Try to pay | Payment refused, seat free | auto | |

## Not included
What a reader might expect here, and the ticket that has it.
```

## Rules

- **Title**: `"[Area] Who can do what"`, in quotes, up to 90 characters. It says the result, not the work: "Customer can pay by UPI", not "UPI integration". No ticket numbers or words like "fix" and "improve" on their own.
- **type**: `feature`, `setup` (foundations), `task` (a person does it), `qa` (end of a milestone). **priority**: `must`, `should`, `could`. **size**: `S`, `M`, `L`.
- **screens**: ids from `design/design.json` that look and work as approved when this ticket closes. Every screen is in one ticket, the one that completes it; an earlier ticket that only starts it says so in **What**. The developer gets the pictures, and the ticket closes only after the built screen was compared with them. Leave it out when there is none.
- **needs** must be finished first. **connects** are tickets that share a screen, table, API or rule, with no fixed order. Both hold numbers.
- **Connected areas**: go through screens, API, database tables, other tickets, outside services, messages sent, reports, permissions, languages. List the ones really touched. "None" needs a reason.
- **QA testing**: exact starting state, steps and expected result, so a tester who has never seen the product can do it. Real example data, no "works correctly".
  - `type` is `normal`, `failure`, `edge` or `regression`.
  - A feature has at least one normal and one failure case. A ticket that needs or connects to others has at least one regression case, taken from its connected areas.
  - Every "Done when" line is proven by at least one case.
  - Think of: wrong input, no permission, double tap, two people at once, slow or lost network, time running out, long names, other languages, small screens.
  - `Run` is `auto` (a test in the code) or `manual` (a person looks).
  - `Result` stays empty until it is run; then `pass`, `fail`, or `deferred` (a `manual` check nobody could run here, left for a person before real users).
- **Done when** lines are goals a developer can check alone (what a test or the screen shows), never the steps to get there; the steps go in **How**.
- **How** is detailed enough to build the ticket from it alone: the steps in order, each naming the module it touches. Settle every small job it needs (a date format, rounding money, a slug) in this order and stop at the first fit: what the project already has (the language, the framework, a package already installed); a small package, with its licence, last release and open security advisories looked up today and named, or written `unverified`; otherwise "write it", in a line or two.
- **Make the change easy first**: when existing code is in the way, the first step tidies it without changing behaviour.
- **Existing code** (the feature track): before changing behaviour others rely on, tests pin what the code does today, wrong-looking results included. In a small feature that is the first step of the first ticket; in a bigger plan it is one early ticket, and every ticket that changes that code needs it. A bug they reveal is reported, not fixed there.
- A `task` has the steps for the person, and one case that proves it worked.
- Write `|` inside a cell as `\|`.
