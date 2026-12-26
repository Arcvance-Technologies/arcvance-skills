---
name: arc-accept
description: After each milestone, check the running product against every requirement story by story, and list exactly what is missing, instead of "the tests pass". Run by /arcvance in the implement phase.
disable-model-invocation: true
---

# Acceptance review

Tests passing proves the code does what the developer understood. This proves the product does what the owner asked. Run it when a milestone's last ticket is done, and before the build is called finished. Write `11-acceptance.md`, one section per milestone, newest at the top. The state tool reads the newest row for each story, so a gap fixed later is cleared by a newer `pass` row **with the same story, word for word**; leave the old row as history.

Sources: `05-spec-check.md` (the stories and their pass rules), `05-brd.md`, `08-design.md`, `tickets/` and the running product. You did not build it: take nobody's word for anything.

## 1. Start the product

Start it the way the project's README or `10-implement.md` says, with its demo data. If it does not start, stop: that is the first finding, with the command and its output.

## 2. Check every story

For each story of this milestone's requirements (and, at the end, all of them), do what the story says in the running product, as that user, with real example data. Use the browser tool if there is one, otherwise the API with the requests a screen would send.

| Req | Story | Result | What was done and seen |
|---|---|---|---|
| F4 | A receptionist can move a booking to another stylist | pass | moved booking 12 from Asha to Ravi; shows under Ravi; one SMS in the log |
| F7 | A customer can cancel up to 2 hours before | partial | cancel works; the 2-hour limit is not enforced (cancelled 10 minutes before) |

- **Result** is one word alone: `pass`, `partial`, `missing`, or `deferred` (it needs a real device or account nobody has here; say who checks it and how in the last column). Anything else, such as "pass, but slow" or "not tested", is refused.
- One row per story, and at least one for every must requirement; its id in the first column.
- **What was done and seen** is the evidence: the steps and what the screen or response showed. "Looks fine" is not evidence.
- Check the failure path of each journey too, and the exact words the approved screens show (`design/screens/`).
- Also list anything built that no requirement asked for.

## 3. What is missing

Under the table: every `partial` and `missing` as a short list, each with the requirement, what is wrong, and the smallest ticket that fixes it, written as `arc-tickets/references/template.md` says. The state tool refuses `done implement` while the newest result of any story is not `pass` or `deferred`.

Return the counts (pass, partial, missing, deferred), the list of what is missing with the proposed tickets, and anything built that nobody asked for. Change no code.
