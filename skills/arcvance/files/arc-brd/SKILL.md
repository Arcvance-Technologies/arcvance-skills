---
name: arc-brd
description: Plan an idea and write its Business Requirements Document after asking what matters. Normally run by /arcvance.
disable-model-invocation: true
---

# Requirements (BRD)

Interview first, then write the document everyone agrees on before any technology is chosen: `05-brd.md` and `05-glossary.md`.

Read `references/grilling.md` (how to ask) and `references/probes.md` (what to ask) in the arcvance skill folder first.

## 1. Classify and read

1. Read the request, discover, market and `04-ideas.md`. The ideas the owner chose are in scope; note every doubt the verdict raised and every `not found` a decision depends on.
2. Choose the probes: the base probes plus each conditional probe the idea triggers. Say which, and why, in your first line.
3. Look up every fact the probes need that you can find: the rules in the target country (official regulator pages), typical prices, what competitors do. Write each as `[fact]` with its link, or `not found`.

## 2. Build the tree, then ask in rounds

Draft the whole tree first (`grilling.md`). Then:

1. **Inventory.** List every capability the request, the chosen ideas and the probes need. Each one must end as a requirement, a rule, a later-version item, or "not doing" with the reason. One with no home is still open.
2. **Future sweep** before the first round (`grilling.md`, "Think ahead"), for the product only; technical futures belong to the stack.
3. **Size.** The first round includes card B1 of `standard-questions.md`, word for word, with `id: Q-brd-size` (not on the feature track). Smallest useful means one journey from start to end that a real person can use: at most 8 must requirements, everything else in "later" with its reason. Being safe and legal is never what is cut.
4. **Rounds**, as `grilling.md` describes: big decisions first. First round: who matters most, the success number, the first version's edge, the money model. Later: the rules that follow, and the scenarios. Sum up each finished layer in two lines.

Never ask about a technology or to pad.

Stop when the frontier is empty. A decision the user leaves to you takes your recommendation and is listed under assumptions with an owner.

## 3. Glossary and decisions

While asking, settle the product's words in `05-glossary.md`: one line per term, no technology, plus "not to be confused with" where two words are close (account and user, lesson and session). Use only these words from here on.

Any decision that is hard to reverse, surprising without context and a real trade-off becomes `adr/NNNN-<slug>.md`.

## 4. Write

```markdown
# <Name>: Business Requirements
Version · Date · Status: draft

## 1. Summary            what, for whom, why, in half a page
## 2. Goals              each with a number and a date
## 3. Users              each with what they need most; who matters most at launch
## 4. Scope              first version / later / not doing, each with a reason
## 5. Journeys           J1, J2...: numbered steps, then what happens when it goes wrong
## 6. Requirements
| ID | Requirement | Priority | Done when | From |      IDs are F1, F2...; priority is must, should or could
## 7. Business rules     R1, R2...: exact numbers, no "reasonable time"
## 8. Quality            speed, availability, users at once, privacy, accessibility, languages
## 9. Money              how it earns, prices, fees, refunds
## 10. Laws and data     personal data held, why, how long, who may see it, the rules that apply with links
## 11. Plan              milestones, smallest useful version first
## 12. Risks             including the verdict's doubts from 04-ideas, each with an answer
## 13. Assumptions and open questions   each with an owner ("client" for every answer waiting for them)
## 14. Questions asked   every question, the options, the recommendation, the answer (copy from the state tool's record)
## 15. Future           each future: what, how likely, when, now, later, verdict (build now / prepare now / note / drop)
```

- **From** points to where a requirement came from: the question id (`Q-brd-3`), the chosen idea (`idea 2`), or a discover or market finding. A requirement with no origin is cut or asked about. `ARC why` and `ARC impact` follow these ids from code back to evidence, so write them exactly. A rule that came from an answer names its id too: `R2: ... (Q-brd-5)`.
- **Done when**: something a person checks by using the product.
- Priorities: must, should, could. Over about 60% must: push back and cut. The state tool refuses more than 8 musts when version one is Smallest useful.
- A requirement or rule that rests on an assumed answer says "(assumed)" after its text, and keeps its question id in **From**.
- No technology names, except a real limit such as an existing system.
- Section 14 makes the interview auditable: a reader can see what was asked and what was assumed.
- Section 15 lists every future with all six parts, a dropped one too, because its later cost is why it was dropped. A **prepare now** item becomes a requirement or rule here.

## 5. Check, then hand over

- Does every journey have its failure path? Does every must have a check? Does anything contradict the glossary or another rule?
- Does every probe you chose, and every inventory line, show up as a requirement, a rule, a later item or an assumption? One with no trace was skipped: go back.
- Does every chosen idea appear as requirements, and every doubt in the verdict appear under risks, each with an answer?

Fix, then return the scope, rules, assumptions and open questions, not the file. An independent spec check (`arc-spec`) then reads it back as stories and flags anything vague, missing or contradictory; apply the answers to its flags until it is clear. Set the status to approved when you finish. A later change raises the version and adds a line on what changed.

The state tool refuses `done brd` unless the 15 sections, at least one F and one R id, the status line and `05-glossary.md` exist.
