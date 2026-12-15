---
name: arc-stack
description: Choose a tech stack that fits the BRD, using official libraries, after asking. Normally run by /arcvance.
disable-model-invocation: true
---

# Stack

Choose boring, well-supported technology that fits this product and this team. Write `06-stack.md`. Source: sections 4 to 11 of `05-brd.md`.

## Ask

1. What does the team already know well? This usually matters more than anything else.
2. Anything already in place: code, a cloud account, a database, contracts?
3. Monthly running budget at launch.
4. Who looks after it later: the same team, a client's team, nobody full time?
5. One codebase for web and mobile, or the best feel on each? Only when the BRD needs mobile.

Existing code settles most of this. Read its manifests instead of asking.

## Decide

List what the BRD really demands, such as real-time updates, payments, offline use, search or heavy reports. Then choose for each layer that is needed, and leave out the rest:

frontend · mobile · backend · database · sign-in · payments · files · messages (email, SMS, push) · background jobs · hosting · monitoring · testing

For each: the choice, the reason tied to a requirement ID or an answer, the runner-up and why it lost, the official package with its current version and licence, what it costs, and how hard it is to leave.

- Look versions, prices and support dates up on official pages today. Don't recall them. Prefer long-term support releases.
- Fewer parts win. One relational database covers most products, search and queues included, until numbers show otherwise.
- Buy what is risky to get wrong: payments, sign-in, sending messages.
- Check that payments and messaging work in the first country.
- Don't add AI, microservices or a blockchain unless a requirement needs it.

Compare two whole stacks in one table (fit with the team, launch speed, monthly cost, ease of hiring, ease of leaving), then recommend one clearly.

## File

Recommendation in three lines · What drives it · Layer table · The two stacks compared · What this stack is bad at · Official docs links · Cost at launch.

Ask for approval. The user may swap any layer: say what that changes, then respect it.
