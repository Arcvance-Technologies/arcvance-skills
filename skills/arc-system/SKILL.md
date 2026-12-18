---
name: arc-system
description: Design a system that lasts for years at the lowest sensible cost. Normally run by /arcvance.
disable-model-invocation: true
---

# System

Design how the parts fit, so it stays healthy for years and stays cheap until success pays for more. Write `07-system.md`. Sources: `05-brd.md` sections 5 to 10, `06-stack.md`, and any `02-reverse-*.md`.

## Ask

Follow `references/grilling.md`: build the tree, ask the frontier in rounds, recommend an answer for each. Look up what you can (the load sums, the provider limits). Decisions to cover:

1. Users expected in the first month, after a year, and on the busiest day of the year for this product (exam season, a sale, a launch). The peak, not the average, is the real test.
2. How many years should it live, and who keeps it running?
3. What is worse: being down for an hour, or paying more each month?
4. How much data could be lost in a disaster: none, minutes, a day?
5. Is anything coming that we should leave room for: another country, an audience such as younger or older users, partners using our API, a second product?
6. Data that must stay in a region, be deleted on request, or be kept for a fixed time (from the laws section of the BRD).

## Design

Start from the simplest shape that works: one application with clear modules, and one database. Each extra part needs a number that justifies it.

1. **Load**: turn users into requests per second, at average and peak, and storage per year. Show the sums.
2. **Parts and data flow**: one mermaid diagram.
3. **Data model**: main tables, keys, and the constraints that protect the business rules. Put critical rules in the database, so a bug can't break them: one slot, one booking; one payout per lesson.
4. **API**: main operations with input, output, errors and who may call them.
5. **The hard parts**: for each, the failure first, then the answer. Take them from the BRD's rules and the scenarios asked about: two people wanting the last slot, a hold that expires during payment, a payment confirmation arriving twice or never, a refund after a cancellation, a payout to the wrong person. Draw the sequence for the most dangerous one.
6. **Security and privacy**: who can see what, personal data, secrets, limits on abuse, the audit trail.
7. **When it breaks**: what fails if each outside service is down, backups, and how a restore gets tested.
8. **Running it**: logs, the few alerts that matter, deployment and rollback.

## Shape the modules (design it twice)

Use this vocabulary, exactly: a **module** has an **interface** (everything a caller must know: types, rules, order, errors) and an **implementation**. A module is **deep** when much behaviour sits behind a small interface, and **shallow** when the interface is nearly as big as the inside. A **seam** is where behaviour can change without editing in place; one adapter at a seam is only a guess, two make it real.

1. List the modules the BRD needs (booking, payments, matching, marking, notifications), named in glossary words.
2. For the two riskiest, write **two radically different interfaces** (for example: one entry point that does the whole job, against a few small steps the caller orders) and compare them on leverage for callers, where change concentrates, and where the seam goes. Recommend one, say why, and note the alternative.
3. Apply the **deletion test** to every module: if deleting it makes the complexity vanish, it was a pass-through; merge it. If the complexity reappears in many callers, it earns its place.
4. Put the test seam at the highest interface that proves the behaviour. Business rules are tested through their module's interface, never through its internals.

Where a design choice is hard to reverse and a real trade-off, write `adr/NNNN-<slug>.md`.

## Lasting for years

- Keep business rules apart from frameworks and vendors, so either can be replaced.
- Change the database in safe steps: add, copy, switch, then remove.
- Version the API once someone else depends on it.
- Write down each decision that is hard to undo: the choice, the reason, what would reopen it.
- List what needs care each year: upgrades, support end dates, certificates, renewals.

## Cost

| | Launch | 10× | 100× |
|---|---|---|---|
| Users and peak requests per second | | | |
| What changes in the design | | | |
| Monthly cost by service | | | |
| What breaks next | | | |

Take prices from official pricing pages today, with links, for the region near the users. Include messages, payment fees, monitoring and backups, which are often more than the servers. Free tiers: name their limits and what happens at the end. Then list the three best savings and what each one gives up.

## File

Design in five lines · Answers used · Load · Diagram · Modules and seams (with the two interfaces compared) · Data model · API · Hard parts · Security · Failures · Running it · Decisions · Yearly care · Cost.

Check every must requirement and business rule against the design, and list any that isn't covered. Then return; the conductor reports it and carries on.
