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

Read [references/layers.md](references/layers.md): the question for each layer, what it covers, and what a good pick weighs. Then, as `grilling.md` says:

1. **Inventory**: every demand from step 2, every future in the BRD's section 15 marked build now or prepare now, and every quality target ends on a layer that meets it. One with no layer is still open.
2. **Future sweep**, technical futures only, as `layers.md` says. It opens the first round, after the Expected usage card.
3. **Rounds**: hosting, shape, database and backend first, because the others hang on them. Ask only the layers the product needs, with the questions in `layers.md`, word for word; prune the rest with a reason. Never ask what the team knows, likes or has used; that is not a stack choice.

Each card has three real options, the recommended one first, then **Not sure, ask the client**. Each option names the product and its current version, and says why, its monthly cost and its licence: "PostgreSQL 17 (Recommended): free, PostgreSQL licence; bookings and reports are related records, runs in Docker beside the app". Big layers add what each option leads to, when it fits best and what backs it. Sum up each finished layer in two lines.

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
