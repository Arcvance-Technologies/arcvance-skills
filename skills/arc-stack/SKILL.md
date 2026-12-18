---
name: arc-stack
description: Choose a tech stack that fits the BRD, using official libraries, after asking. Normally run by /arcvance.
disable-model-invocation: true
---

# Stack

Choose boring, well-supported technology that fits this product, this team and this budget, and prove each choice from primary sources. Write `06-stack.md`. Source: `05-brd.md`, `05-glossary.md` and `adr/`.

Read `references/grilling.md` in the arcvance skill folder before asking anything.

## 1. Expected usage, before any question

Before the first question, work out how much the product must carry, from `03-market.md` (or the market facts in discover), the BRD's quality section and the answers so far. Write it as the `## Expected usage` section of `06-stack.md` and return it at the top of your first round, so the owner sees it before choosing anything:

| | At launch | After one year | At peak |
|---|---|---|---|
| Users (signed up / active in a month) | | | |
| People using it at the same moment | | | |
| Requests a second, at the busiest minute | | | |
| Data stored, and files (photos, documents, video) | | | |
| Messages sent a month (email, SMS, push) | | | |
| Monthly running cost, and at ten times the load | | | |

Label every number `[fact]` with its source or `[guess]` with what it came from, as `rules.md` says, and keep it simple enough for a non-technical owner. Then one line on what it means: for example "a single small server and one database carry this for the first two years". Your first question card confirms the users at launch and after a year (recommended: your estimate; the other options lower and higher), because the stack depends on it.

The state tool refuses `done stack` without a `## Expected usage` heading.

## 2. Read the demands

List what the requirements really demand, citing ids: real-time updates, payments and payouts, sign-in for children or adults, offline use, search, heavy reports, file uploads, message sending, scheduled jobs, data residency. Mark each `must` or `nice`. This list, not fashion, decides the layers.

## 3. Ask: the constraints only the user knows

Build the tree and ask in rounds as `grilling.md` says, with a recommended option each. Skip what existing code or accounts already settle (read their manifests instead). The decisions to cover:

- What the team already knows well. This usually outweighs everything else.
- What is already in place: code, cloud account, database, contracts, a bank or payments account.
- Monthly running budget at launch, and the limit at ten times the load.
- Who looks after it later: the same team, a client's team, nobody full time.
- One codebase for web and mobile, or the best feel on each. Only when the requirements need mobile.
- Hosting and data location rules from the laws section (for example UK or EU data only).
- Any tool, vendor or licence that is required or banned.

## 4. Research from primary sources

For each layer that is needed, and only those: frontend · mobile · backend · database · sign-in · payments · files · messages (email, SMS, push) · background jobs · hosting · monitoring · testing

1. Find two real candidates. Prefer the vendor's own SDK or the package the framework's own documentation recommends.
2. Read the **official** docs, pricing page, licence and support or release page for each, today. Never recall a version, price or limit from memory.
3. Check that it works for the first country and the requirements (for example, a payment provider must support marketplace payouts in that country).
4. Where a risky layer cannot be judged on paper (marketplace payouts, identity checks, video), propose a one-day spike as its own ticket instead of guessing.

Do this in a fresh context where you can: reading is the expensive part and the conversation does not need it.

## 5. Decide

For each layer: the choice, the reason tied to a requirement id or an answer, the runner-up and why it lost, the official package with its current version and licence, the cost, and how hard it is to leave.

- Fewer parts win. One relational database covers most products, search and queues included, until numbers show otherwise.
- Buy what is risky to get wrong: payments, sign-in, sending messages.
- Don't add AI, microservices or a blockchain unless a requirement needs it.

Compare two whole stacks in one table (fit with the team, launch speed, monthly cost, ease of hiring, ease of leaving), then recommend one clearly. Where a choice is hard to reverse and a real trade-off, write `adr/NNNN-<slug>.md`.

## 6. File

Recommendation in three lines · Expected usage · What drives it · Layer table · The two stacks compared · What this stack is bad at · Spikes proposed · Cost at launch and at ten times · Decisions · **Verification**.

**Verification** is a table with one row per package or service: name, version, licence, price, the official URL, the date you read it, and `verified` or `unverified` with the reason. Not only code packages: every Docker image tag (from its official image page or registry), the database and server versions (from their release or support pages, with the end-of-support date), and any runtime such as Node or Python. Anything you could not reach is `unverified` and its cost is a `[guess]`. A stack with unverified rows is not ready to build on; say so at the top.

The state tool refuses `done stack` without a `## Verification` heading. Return; the conductor reports it and carries on. The owner may swap any layer at any time: say what that changes, then respect it.
