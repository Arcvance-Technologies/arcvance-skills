---
name: arc-ideas
description: Invent what no product we studied offers, score it, and give an honest build, change or don't-build verdict. Normally run by /arcvance.
disable-model-invocation: true
---

# Ideas and verdict

Two jobs, in this order: find what nobody offers yet, then say truthfully whether the whole thing is worth building. Write `04-ideas.md`. Read the summaries of `01-discover.md`, any `02-reverse-*.md` and `03-market.md` first; open details only when an idea needs them.

## Ask what only the owner knows

Follow `references/grilling.md` (in the arcvance references): draft first, and ask only what no earlier file or answer settles. One round, each card multiple choice with a recommended option drawn from the evidence so far ("Recommended: a salon chain's own project, since the request names three branches"):

1. The goal: a business, a client's project, a feature in an existing product, or learning. The track usually settles it already: then it is stated, not asked.
2. Money and months they can put in before it must earn.
3. What they have that others don't: customers, partners, data, a place, skill in the field.
4. How the first hundred customers will hear about it.
5. Who has committed to use it for real: a trial with real bookings or orders, a deposit, a signed yes. Liking the idea is not a commitment. Options: one or two have committed (type who), some like it but nobody committed, nobody asked yet.

The goal sets the test. A learning project needs no market and skips card 5; a client project needs a paying client more than a new idea.

**A client project** (track `client`: there is no `03-market.md`): ask only the second card (money and months), with the goal taken as "a client's project". Write 3 to 5 ideas, drawn from the gaps in discover and the client's own words, and score the verdict on pain, can be built, and timing and law; mark reason to change (unless the client's customers must switch), difference, reaching customers and money per sale `n/a: client build`. The verdict asks whether it is worth building for this client, not whether it is a business.

## New ideas

Start from evidence, not imagination. Sources, in order of strength: complaints counted in discover, gaps in the comparison table, what the reverse engineering showed is hard or missing, a country or group market found under-served, and a way another industry solved the same problem.

Write 5 to 8. For each:

- **The idea** in one sentence a user would understand.
- **From**: the complaint, gap or number it comes from, with the source.
- **Who wants it** and what they do today instead.
- **Why nobody does it yet**. There is often a good reason (law, cost, a two-sided start); find it. An idea whose reason is fatal is dropped and listed under "Dropped, and why".
- **Value** and **effort**, each 1 to 5, and **how hard to copy** (low, medium, high).
- **Cheapest test**: what to show or fake before building, its cost, and the result that means stop.

Rank by value, then by how hard it is to copy, then by effort. Mark the top two or three as **recommended for the first version**. Ideas without evidence go in a separate "Untested ideas" list. Say "none of the products we studied", never "no one in the world".

## Verdict

Score each 0 to 5 with one line of evidence. No evidence means 2 at most, and say so.

| | 0 | 5 |
|---|---|---|
| Pain | Nice to have | People already pay or struggle to solve it |
| Reason to change | What they do today (WhatsApp, a call, paper) is good enough | Everyone who must change, the end customer too, gains at once |
| Difference | Same as the leaders | The new ideas give a reason to switch that is hard to copy |
| Reaching customers | No plan | A channel they already own |
| Money per sale | Loses on each | Healthy after all costs |
| Can be built | Needs partners or licences they can't get | Within their money and skills |
| Timing and law | Blocked | Clear and helpful |

A 0 or 1 in pain, reason to change, reaching customers or money per sale sinks a business whatever the rest says. When nobody has committed to use it for real, the verdict is at most **Not proven**, and the cheapest test is a trial with one or two real customers. Then argue against it as a sceptical investor: the three likeliest ways it dies, and what the top-rated product does the week after launch.

Write one decision on the first line (the state tool reads it: **Don't build it** and **Change it** wait for the owner's choice; the others carry on): **Build it**, **Change it** (name the narrower customer, place or feature), **Don't build it** (two sentences, unsoftened), or **Not proven** (the one unknown, and the cheapest test that settles it). Add how sure you are, and what would change your mind.

## File

Decision · Why, in three points · `## New ideas` (ranked, recommended marked) · Untested ideas · Dropped, and why · Scores · How it could fail · What would change our mind · Cheapest first test · What we assumed.

Arc Pilot asks the owner which ideas go into the product (multiSelect cards of at most four options each, the recommended ones on the first, Other to type their own). The chosen ones are inputs for the requirements interview.

When you report, say the decision in plain words ("worth building as planned", "worth building if narrowed to ...", "not worth building", "not proven yet"), not just its label.

This is advice from public information, not financial or legal advice.
