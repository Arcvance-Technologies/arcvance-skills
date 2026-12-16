# What Arcvance learned from the most-used skill collections

Arcvance's skills were reviewed against the agent-skill repositories that developers use most (star counts from GitHub search, 2026-12-16). Nothing is copied: each idea is rewritten for Arcvance's phases. Check each repository's own licence before reusing its text.

| Repository | Stars | What it teaches | Where it landed in Arcvance |
|---|---|---|---|
| multica-ai/andrej-karpathy-skills | about 241k | Four habits: think before coding, simplicity first, surgical changes, goal-driven execution with a check per step | `references/engineering-rules.md` sections 1 to 4; `agents/implement.md` step 0 |
| nextlevelbuilder/ui-ux-pro-max-skill | about 164k | UI rules in a priority ladder (accessibility first), a query contract, design tokens, a pre-delivery checklist | `references/ui-rules.md`; `arc-design` |
| obra/superpowers | not read from the API here | Ask only what you do not know; lay out approaches; no claim without fresh evidence; test first; fresh subagent per task with a two-pass review; rulings instead of stalls; root-cause debugging | `grilling.md` (what do you know, approaches); `engineering-rules.md` sections 5 to 9; `agents/review.md` two passes; `arc-implement` evidence gate and continuous mode |
| mattpocock/skills | not read from the API here | Grilling in rounds on a design tree with a recommended answer; glossary and decision records; design it twice and deep modules; throwaway prototypes; tracer-bullet tickets with blocking edges; research from primary sources | `grilling.md`, `probes.md`, `arc-brd`, `arc-system`, `arc-design`, `arc-stack`, `arc-tickets` |
| rea-agents (REA) | npm package | Route by target first; keep an evidence ledger; stop rules; recovery ladders; progressive disclosure through reference files | `arc-reverse` ledger and stop rules; short SKILL.md files with `references/` |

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
