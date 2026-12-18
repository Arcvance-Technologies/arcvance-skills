# What Arcvance learned from the most-used skill collections

Arcvance's skills were reviewed against the agent-skill repositories that developers use most (star counts from GitHub search, 2026-12-16). Nothing is copied: each idea is rewritten for Arcvance's phases. Check each repository's own licence before reusing its text.

| Repository | Stars | What it teaches | Where it landed in Arcvance |
|---|---|---|---|
| multica-ai/andrej-karpathy-skills | about 241k | Four habits: think before coding, simplicity first, surgical changes, goal-driven execution with a check per step | `references/engineering-rules.md` sections 1 to 4; `agents/implement.md` step 0 |
| nextlevelbuilder/ui-ux-pro-max-skill | about 164k | UI rules in a priority ladder (accessibility first), a query contract, design tokens, a pre-delivery checklist | `references/ui-rules.md`; `arc-design` |
| obra/superpowers | not read from the API here | Ask only what you do not know; lay out approaches; no claim without fresh evidence; test first; fresh subagent per task with a two-pass review; rulings instead of stalls; root-cause debugging | `grilling.md` (what do you know, approaches); `engineering-rules.md` sections 5 to 9; `agents/review.md` two passes; `arc-implement` evidence gate and continuous mode |
| mattpocock/skills | not read from the API here | Grilling in rounds on a design tree with a recommended answer; glossary and decision records; design it twice and deep modules; throwaway prototypes; tracer-bullet tickets with blocking edges; research from primary sources | `grilling.md`, `probes.md`, `arc-brd`, `arc-system`, `arc-design`, `arc-stack`, `arc-tickets` |
| rea-agents (REA) | npm package | Route by target first; keep an evidence ledger; stop rules; recovery ladders; progressive disclosure through reference files | `arc-reverse` ledger and stop rules; short SKILL.md files with `references/` |

## Matt Pocock's skills, one by one

| Skill | Idea | In Arcvance |
|---|---|---|
| grilling, grill-me, grill-with-docs | Interview on a design tree, a whole frontier per round, a recommended answer for each, facts looked up by sub-agents, docs written as you go | `references/grilling.md`, `/arcvance-skills:grill`, glossary and `adr/` in the requirements phase |
| to-questionnaire | Grill the send, not the subject; hand a document to the person who knows | `/arcvance-skills:questionnaire` |
| wait-what | Re-pitch the last message in simple language with the glossary | `/arcvance-skills:explain` |
| domain-modeling | Glossary and decision records, updated the moment a term or decision settles | `05-glossary.md`, `adr/` |
| to-spec, to-tickets, wayfinder | Tracer-bullet tickets with blocking edges; map of decision tickets for huge work | `arc-tickets`; the verdict and requirements phases |
| tdd | Seams agreed first; red before green; anti-patterns (tautological, mock drift, horizontal slicing) | `engineering-rules.md` section 5 |
| diagnosing-bugs | The feedback loop is the skill | `engineering-rules.md` section 7 |
| code-review | Two axes, Standards and Spec, in fresh contexts | `agents/review.md` and section 10 |
| implement, implement-spec | Fresh context per ticket; review after each | `arc-implement` |
| retro | Fix the environment, not only the code; mechanical mistakes become checks | `/arcvance-skills:retro` |
| writing-for-agents | Context pointers, progressive disclosure, avoiding sprawl | Short SKILL.md files with `references/`, a size test |
| handoff, teach, ask-matt | Handoff documents, a learning workspace, a router over skills | Not adopted: Arcvance saves state in `.arcvance/` and the conductor is its router |

## Patterns that repeat across them

1. **Small entry file, details on demand.** A short `SKILL.md` and reference files read only when needed. Arcvance does the same.
2. **Interview before building**, but only about what is unknown. Never ask what can be looked up.
3. **Evidence before claims.** A tool run in this turn, not a belief.
4. **Fresh context per unit of work**, and an independent reviewer who is not told the developer's opinion.
5. **Decide small things, stop only for the dangerous ones.**
6. **Checklists and priority ladders** so effort goes where users are hurt most.

## Not adopted, on purpose

- Whole-process frameworks that own the workflow. Arcvance keeps its own state tool and approvals so the user stays in control.
- Large rule databases (hundreds of style rows). The design phase asks the user and uses a short ladder instead.

## A team's own delivery-pipeline collection (reference only, December 2026)

The team shared a large internal collection of delivery skills to read for ideas, not to copy. Nothing from it is copied here; these are the ideas it confirmed, and what Arcvance does differently to stay small.

| Idea it confirmed | Arcvance's own version |
|---|---|
| A conductor that works out the next step from what is on disk, never from memory | `arc.mjs next`: one `NEXT` line computed from `state.json` and the discover file; the conductor runs the loop with no "shall I go on?" between phases |
| A half-finished interview survives a cleared conversation | Open question cards are saved whole with `ask`; `answer` takes one reply per card; `status` and `next` show them again |
| Interviews checked against earlier decisions | Every answer is checked against facts, earlier answers and numbers; a clash comes back as a card with the evidence and a fix, and the owner keeps the last word |
| Personal settings kept out of git | `me.json` and each idea's `activity.jsonl` trail are git-ignored |

Where it was heavy, on purpose not followed: about 50 pipeline skills and 11,000 lines of skill text, a separate scan sub-agent per scope, model tiers to configure, and guardrail hooks to install. Arcvance has 11 phase skills under 80 lines each, one script that holds the rules (so the model does not have to remember them), and checks that refuse incomplete work instead of long instructions asking for it.

Added in 0.6.0 because the owner asked: a worldwide "does it exist?" check before anything else, the top-rated product as the default reverse-engineering target, an ideas phase for what nobody offers, a single owner per idea, and a review every 15 answers.
