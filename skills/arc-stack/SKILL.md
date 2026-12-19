---
name: arc-stack
description: Choose a tech stack that fits the BRD, using official libraries, after asking. Normally run by /arcvance.
disable-model-invocation: true
---

# Stack

Choose boring, well-supported technology that fits this product and this budget, and prove each choice from primary sources. Write `06-stack.md`. Source: `05-brd.md`, `05-glossary.md` and `adr/`.

Read `references/grilling.md` in the arcvance skill folder before asking anything.

## 1. Expected usage, before any question

Work out how much the product must carry, from `03-market.md` (or discover), the BRD's quality section and the answers so far. Write it as `## Expected usage` in `06-stack.md` and return it at the top of your first round:

| | At launch | After one year | At peak |
|---|---|---|---|
| Users (signed up / active in a month) | | | |
| People using it at the same moment | | | |
| Requests a second, at the busiest minute | | | |
| Data stored, and files (photos, documents, video) | | | |
| Messages sent a month (email, SMS, push) | | | |
| Monthly running cost, and at ten times the load | | | |

Label every number `[fact]` with its source or `[guess]` with its basis (`rules.md`), in plain words. Add one line on what it means ("one small server and one database carry this for two years"). The first card confirms it: your estimate (recommended), lower, higher.

The state tool refuses `done stack` without a `## Expected usage` heading.

## 2. Read the demands

List what the requirements really demand, citing ids: real-time updates, payments and payouts, sign-in for children or adults, offline use, search, heavy reports, file uploads, message sending, scheduled jobs, data residency. Mark each `must` or `nice`. This list, not fashion, decides the layers.

## 3. Research first, from primary sources

Research comes before the questions, so every card offers checked choices. Budget, data location, licences, lifetime and who looks after it come from the BRD, `adr/` and earlier answers: read them; ask one only if it is missing and would change a pick. Existing code, accounts or contracts settle their layer: read the manifests and say so.

For each layer the demands need, and only those:

1. Find three real candidates, preferring the vendor's own SDK or what the framework's docs recommend.
2. Read each one's **official** docs, pricing, licence and release or support page today. Never recall a version, price or limit from memory.
3. Check it fits the first country, the data-location rule, the licence rule and the budget (a payment provider must support the payouts the BRD needs there).
4. A risky layer that cannot be judged on paper (marketplace payouts, identity checks, video) gets a one-day spike ticket instead of a guess.

## 4. Ask: one card per stack choice

Ask the owner to choose each layer, in rounds as `grilling.md` says: hosting, database and backend first, because the others depend on them. Never ask what the team knows, likes or has used; that is not a stack choice. Ask only the layers this product needs, with these questions:

| Layer | Question |
|---|---|
| Hosting | Where should it run? |
| Database | Which database should it use? |
| Backend | Which backend language and framework? |
| Frontend | Which frontend framework? |
| Mobile | Which way to build the mobile app? (only if the BRD needs one) |
| Data access | How should the code talk to the database? |
| Sign-in | How should people sign in? |
| Files | Where should uploaded files be kept? |
| Background jobs | How should scheduled and background jobs run? |
| Messages | Which service sends email, SMS or push? |
| Payments | Which payment provider? |
| Backups and monitoring | How should it be backed up and watched? |

Each card has three real options, the recommended one first, then **Not sure, ask the client**. Each option names the product and its current version, and says in a few words why, what it costs a month and its licence: "PostgreSQL 17 (Recommended): free, PostgreSQL licence; handles bookings and reports with room to grow, runs in Docker beside the app". The `why` line names the requirement or usage number behind the pick. Layers that go together (Next.js for frontend and backend) share one card. The Expected usage card comes first.

## 5. Decide

For each layer: the owner's choice, the reason (a requirement id or answer), the runner-up and why it lost, the package with version and licence, the cost, and how hard it is to leave.

- Fewer parts win. One relational database covers most products, search and queues included, until numbers show otherwise.
- Buy what is risky to get wrong: payments, sign-in, sending messages.
- Don't add AI, microservices or a blockchain unless a requirement needs it.

Then show the whole stack in one table (layer, choice, monthly cost) with its total at launch and at ten times. Where a choice is hard to reverse and a real trade-off, write `adr/NNNN-<slug>.md`.

## 6. File

Recommendation in three lines · Expected usage · What drives it · Layer table with the owner's choices · The whole stack and its cost · What this stack is bad at · Spikes proposed · Decisions · **Verification**.

**Verification** is a table with one row per package or service: name, version, licence, price, the official URL, the date you read it, and `verified` or `unverified` with the reason. Not only code packages: every Docker image tag (from its official image page or registry), the database and server versions (from their release or support pages, with the end-of-support date), and any runtime such as Node or Python. Anything you could not reach is `unverified` and its cost is a `[guess]`. A stack with unverified rows is not ready to build on; say so at the top.

The state tool refuses `done stack` without a `## Verification` heading. Return; Arc Pilot reports it and carries on. The owner may swap any layer at any time: say what that changes, then respect it.
