---
name: arc-tickets
description: Cut the approved plan into complete tickets, all at once, with QA cases and connected areas. Normally run by /arcvance.
disable-model-invocation: true
---

# Tickets

Cut the whole plan into tickets in one go, so the team sees everything before work starts. Write the index `09-tickets.md` and one file per ticket in `tickets/`. Sources: the approved BRD, system and design files.

## Cut

- **Slices, not layers.** "Customer can hold a seat" goes through screen, API and database. "Create all tables" is not a ticket.
- **First ticket**: the thinnest working path, deployed, with automatic checks running.
- Then the riskiest part early. For reservations, that is two people wanting one seat.
- One ticket is at most about a day's work and one review. Bigger ones are split.
- Number tickets 1, 2, 3 in the order to build them. A ticket never waits for a later number. Keep waiting chains short.
- Things only a person can do, such as opening a payment account, are `task` tickets and start early, because approvals take time.
- Each milestone ends with one `qa` ticket: the full journeys, on real devices, in every supported language.

## Write them all

1. Write the index first, with every ticket in it. That is the moment to fix the order, gaps and overlaps.
2. Then write all the ticket files, several Write calls per message. Don't stop halfway to ask whether to go on.
3. Follow [references/template.md](references/template.md) exactly. The state tool checks it.
4. Run `ARC tickets check`, and fix everything it lists.

The index holds: totals by milestone, a table of all tickets (id, title, type, priority, size, needs), a dependency diagram (mermaid), a table showing which tickets cover each requirement, and an area map: for each area, the tickets that touch it.

## Publish

Return for approval, showing the table of titles, the number of QA cases, and anything uncertain. For `tracker: local`, approval finishes the phase.

For any other tracker, the conductor follows [references/trackers.md](references/trackers.md).
