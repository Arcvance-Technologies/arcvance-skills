---
name: arc-spec
description: Read the requirements back as plain "a user can..." stories with pass rules, and flag anything vague, missing or contradictory before any technology or code. Run by /arcvance at the end of the requirements phase.
disable-model-invocation: true
---

# Spec check

Most rework starts with a requirement that two people read two ways. Before anything is built on `05-brd.md`, an independent reader turns it into stories a tester could check, and stops on anything that cannot be checked. Write `05-spec-check.md`. You did not write the BRD: read it as a stranger would.

Sources: `05-brd.md`, `05-glossary.md`, the saved answers (`ARC review` lists them, with their question numbers), and `adr/`.

## 1. Stories

For every requirement, must first, write one or more stories:

| Story | From | Who | Passes when | Fails when |
|---|---|---|---|---|
| S4 A receptionist can move a booking to another stylist | F4, R2 | receptionist | the booking shows under the new stylist and the customer gets one SMS | it shows twice, or the old stylist still sees it |

- "Passes when" is something a person sees in the product, with real numbers and words, never "works correctly" or "quickly".
- Every must requirement and every business rule has at least one story; the state tool refuses the BRD otherwise.
- Use only glossary words. A word the glossary lacks is a flag.

## 2. Flags

List every problem, most dangerous first, each with where it is and why it matters:

- **Vague**: a word with no number or rule ("fast", "a few", "soon", "as needed", "etc.").
- **Missing**: a journey with no failure path; a role with no rule for what it may not do; data kept with no rule for how long; a number with no limit (how many branches, how many staff).
- **Contradicts**: two requirements, rules, answers or glossary terms that cannot both be true. Quote both, with their ids or answer numbers.
- **Cannot be checked**: a requirement with no story you could write.
- **Assumed**: a requirement that rests on an answer still waiting for the client, so it may change.

For each flag, propose the fix as a question card in the format of `arcvance/references/grilling.md`, the recommended fix first. A contradiction between two answers goes to the owner as a conflict (`grilling.md`, "When a new answer undoes an earlier one").

## 3. Result

The first line is `Result: clear` (the state tool reads the first `Result:` line) only when there is no flag left except **Assumed** ones, each listed with its owner. Otherwise `Result: flags`, then the flags and their cards. Arc Pilot asks the cards, the BRD agent applies the answers, and you run again on the new BRD until it is clear.

File: Result · Stories · Flags (with cards) · Assumed, waiting for the client.

Return the result line, the number of stories, and the flags with their cards. Never edit the BRD yourself.
