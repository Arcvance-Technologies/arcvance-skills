---
name: arc-tickets
description: Cut the approved plan into complete tickets, all at once, with QA cases and connected areas. Normally run by /arcvance.
disable-model-invocation: true
---

# Tickets

Cut the whole plan into tickets in one go, so the team sees everything before work starts. Write the index `09-tickets.md` and one file per ticket in `tickets/`. Sources: the approved BRD, system and design files.

## Cut

- **Slices, not layers.** "Customer can hold a seat" goes through screen, API and database. "Create all tables" is not a ticket.
- **First ticket**: the thinnest working path, running on this computer, with its automatic checks. It never needs a deploy or an account nobody has yet, because every later ticket waits for it.
- **Going online** is its own `task` ticket, priority `should`, that no other ticket needs: deploying waits for the owner's yes, and must not hold up the build.
- Then the riskiest part early. For reservations, that is two people wanting one seat.
- One ticket is at most about a day's work and one review. Bigger ones are split.
- **Version one is "Smallest useful"** (answer `Q-brd-size`): at most 6 tickets, the final `qa` ticket and going online included, so usually 4 that build. Fold setup into the first slice and small helpers into the slice that needs them. It does not fit? The scope is too big: say which requirement to move to version two, never hide work in a huge ticket.
- **A small feature** of an existing product (feature track, at most 8 must requirements): 1 to 4 tickets, each about 600 words at most and each something a person can use afterwards. Tests that hold today's behaviour are the first step of the first ticket. No `qa` ticket unless it needs a real device, person or account: the milestone's checks run the full journeys anyway.
- Build against the data and API contract in `07-system.md`: name the tables, operations and permission cells each ticket uses. A ticket that would change the contract is not written; say so, and the owner decides whether to reopen the system design.
- Every screen of `design/design.json` is in the `screens:` of the ticket that completes it. Don't describe a look: the owner approved the pictures, and the developer builds from them.
- Number tickets 1, 2, 3 in the order to build them. A ticket never waits for a later number. Keep waiting chains short.
- Things only a person can do, such as opening a payment account, are `task` tickets and start early, because approvals take time.
- In a bigger plan each milestone ends with one `qa` ticket: the full journeys, on real devices, in every supported language. Checks that need a real phone, camera or printer go there, not in a ticket others wait on, so nothing is held up by a device nobody has yet. The same goes for an outside account: build against the vendor's test mode or a stand-in, and put the live check in its own ticket.

## Write them all

1. Plan the whole list first: titles, order, gaps, overlaps.
2. Then write all the ticket files, several Write calls per message. Don't stop halfway to ask whether to go on.
3. Short and complete: names, words, limits and cases, no code the developer would write anyway. 3 to 8 QA cases usually prove a ticket. A developer reads the ticket and little else, so copy in the few lines they need from the design and system files instead of linking whole files.
4. Follow [references/template.md](references/template.md) exactly. The state tool checks it.
5. Write `09-tickets.md` with only what the files don't say: the goal of each milestone, why this order, assumptions, open points.
6. Run `ARC tickets check`, and fix everything it lists. When all is complete it adds the tables to the index: progress, all tickets, order, requirements covered, areas. Don't write those by hand, and don't state counts in your own text.

## Publish

Return with the table of titles, the number of QA cases, and anything uncertain. Arc Pilot reports it in a few lines and goes straight on to building, ticket after ticket, without asking; the owner can stop or change it at any time. For `tracker: local` that finishes the phase.

For any other tracker, Arc Pilot follows [references/trackers.md](references/trackers.md). Sending tickets out of this computer always needs the owner's yes.
