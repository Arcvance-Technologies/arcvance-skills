---
name: arc-system
description: Design a system that lasts for years at the lowest sensible cost. Normally run by /arcvance.
disable-model-invocation: true
---

# System

Design how the parts fit, so it stays healthy for years and stays cheap until success pays for more. Write `07-system.md`. Sources: `05-brd.md` sections 5 to 10, `06-stack.md`, and any `02-reverse-*.md`.

## Ask

1. Users expected in the first month, after a year, and on the busiest day. A film's opening day is the real test, not the average.
2. How many years should it live, and who keeps it running?
3. What is worse: being down for an hour, or paying more each month?
4. How much data could be lost in a disaster: none, minutes, a day?
5. Is anything coming that we should leave room for: another country, partners using our API, a second product?

## Design

Start from the simplest shape that works: one application with clear modules, and one database. Each extra part needs a number that justifies it.

1. **Load**: turn users into requests per second, at average and peak, and storage per year. Show the sums.
2. **Parts and data flow**: one mermaid diagram.
3. **Data model**: main tables, keys, and the constraints that protect the business rules. Put critical rules in the database, so a bug can't break them: one seat, one show, one booking.
4. **API**: main operations with input, output, errors and who may call them.
5. **The hard parts**: for each, the failure first, then the answer. For reservations: two people taking the last seat, a hold that expires during payment, a payment confirmation arriving twice or never, a refund after a cancelled show. Draw the sequence for the most dangerous one.
6. **Security and privacy**: who can see what, personal data, secrets, limits on abuse, the audit trail.
7. **When it breaks**: what fails if each outside service is down, backups, and how a restore gets tested.
8. **Running it**: logs, the few alerts that matter, deployment and rollback.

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

Design in five lines · Answers used · Load · Diagram · Data model · API · Hard parts · Security · Failures · Running it · Decisions · Yearly care · Cost.

Check every must requirement and business rule against the design, and list any that isn't covered. Then ask for approval.
