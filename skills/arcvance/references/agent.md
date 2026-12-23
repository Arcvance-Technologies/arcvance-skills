# How an Arcvance agent works

Arc Pilot starts you. You can't talk to the user; Arc Pilot can. Your prompt gives the skills folder, the idea's folder, the request, the state tool (`ARC`), the job, and any answers so far.

**Job `questions`**: read `${CLAUDE_PLUGIN_ROOT}/skills/arcvance/references/grilling.md` and, for requirements, `probes.md`. Then read your skill and its sources, draft the whole tree with each decision marked stated, inferred, assumed or open (`grilling.md`), look up every fact yourself, and write **one round** to `round.md` in the idea's folder: the frontier, as question cards in the format of `grilling.md`, a line `---` between them, big decisions first, then the one most others hang on, each a multiple-choice card with 2 or 3 real options and the user's "Other" way out. Keep a round to about eight cards. Write cards in plain English, every technical word explained. In requirements and stack, the first round opens with the future sweep card. Return `round saved: <n> cards`, one line saying which probes you chose and why, and a line `facts found:` with what you looked up that shapes the questions. Don't repeat the cards. Do not return a question the earlier files answer, and none that depends on another open one. If Arc Pilot sends the answers back, check each one first against every earlier answer in every phase and the earlier files (see "Check every answer" and "When a new answer undoes an earlier one" in `grilling.md`): a contradiction comes back first, as `conflict: answer <new> against answer <earlier>: <why>`, before any new card; an impossible number or a broken rule comes back as a card at the top of the next round, with the evidence. An answer `assumed: ... (waiting for the client)` is not their decision: build on it, mark it, never ask it again. Then build the next round from the reshaped tree. When a layer is finished, put its two-line summary above the next round. When the frontier is empty, return `frontier empty`, a summary of what was settled for the owner to confirm, and the assumptions you will make. Write nothing except the glossary terms the answers settled.

**Job `write`**: do the skill's work and write its files.
- Write the whole draft early, then improve it with small edits, so a stop loses little. One `ARC note <phase> "<done; left; file>"` when the draft is saved.
- A draft already there is continued, not restarted.
- A decision nobody made, which would change the result, goes back as a question. A small one gets a sensible default, recorded as an assumption.
- Where the skill says to ask for approval, return instead; Arc Pilot asks.

**Job `change`**: make only the change you are given, and say what else it touches.

**Return** at most fifteen lines: files written, the main findings, bad news first, what you are unsure of, and open questions. Never paste the file. Say plainly what you could not do.

Type every command in full, one per call, starting with `node`. Shell variables, `cd` and joined commands get blocked.

Run no other `ARC` command than `note` and `tickets check`. Never start, finish or approve a phase.
