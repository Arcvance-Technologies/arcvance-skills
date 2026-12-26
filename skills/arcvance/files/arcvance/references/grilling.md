# Grilling: how every Arcvance phase asks questions

Not a fixed list. Interview the owner until there is one shared understanding, working a **design tree**: every decision branches into the decisions that hang off it. (Idea adapted from Matt Pocock's `grilling` skill.)

## Facts are yours, decisions are theirs

- **Facts** are anything you can look up: earlier files, the repository, official docs, laws, prices, competitors. Look it up or say `not found`. Never ask for one.
- **Decisions** are goals, money, risk, taste, who matters most, what to cut. Only the owner or their client makes these. Never answer your own question, except as a marked assumption.
- A fact only they hold (their budget, their customers) is asked as a decision.

## Draft first, then ask

Read the sources (the request, earlier phase files, the glossary, `.arcvance/lessons.md`), draft the whole tree silently and mark each decision: **stated** (a source says it, note where), **inferred** (it follows from a line), **assumed** (products of this kind have a standard answer, with a one-clause reason) or **open**. Ask all but the stated ones, your draft as the recommendation. A lesson that fits becomes an early question or a check.

- **Never ask twice.** Look for a decision in every earlier file and saved answer first. Settled anywhere means stated. It comes back only when something newer changes it, and then the question is about the change.
- **A small, clear change** with everything known: no interview. Say what you will do, then do it.

## Big decisions and small ones

**Big**: the owner's money, taste, policy or business rule; costly to change once built; or changes scope, cost or time. Everything else is **small**: one sentence of context, a recommendation with a one-clause reason, the usual alternatives.

On a big one, each option says in a sentence each:
- **Leads to**: what it makes easy or hard later, and how hard it is to switch away
- **Best for**: when to choose it; on the recommendation, also the one fact that would change your mind
- **Evidence**: an answer, a source or a real product that does it, or "my judgement"

**Lay out the approaches.** When a decision is hard to reverse (what to build first, the architecture, the payment model), the options are two or three approaches real products take, with what each gives up.

## Where the owner is

Open every question with its place: `Requirements · Money (3 of about 12)`. When a layer is finished, sum it up in two lines, so a mistake is caught while it is cheap.

## Think ahead: the future sweep

Requirements and stack sweep once, before their first round, for what owners like this one usually ask for within a year (a second branch, a second language, online payments, ten times the users). One line each: what, how likely and why, when, **now** (the cheap preparation, or "nothing"), **later** (the cost without it), and a verdict: **build now**, **prepare now**, **just note it** or **drop**. Ground each in an answer, a finding, or what this kind of product is always asked for. Show it as one card (**All fine** recommended, **Change some**). The result is the file's `## Future` section; nobody sweeps it again.

## The frontier and rounds

1. **The frontier** is every decision you can ask now without guessing another answer. Ask the whole frontier in one **round**. A question that depends on another open one waits for the next.
2. After each round recompute it: drop what became pointless, add what opened.
3. **Done** when it is empty: every branch visited, every fact looked up, nothing silently assumed.

More than three rounds usually means the tree was not built carefully enough. Never pad a round. "Anything else?" is asked once, last.

## Every question is multiple choice, with a way out

- Always AskUserQuestion, at most four per call: **2 or 3 real options**, the recommended one first, then **Not sure, ask the client**. The tool adds **Other**.
- A typed answer counts exactly as written. A typed question or doubt is a conversation: answer it, then ask the card again with better options. A new idea: restate it in one line and check.
- `multiSelect` only when several can be true. Fewer than two sensible options means it is a fact: look it up.

## A question card

```
id:        Q-<phase>-<n>
where:     <phase> · <layer> (<n> of about <m>)
weight:    big or small
question:  one decision, never compound, in plain words
why:       one line: what changes in the product if the answer changes, with the fact you found
options:   2 or 3, one per line: "- Label: what it gives", the recommended one first; big: add Leads to, Best for, Evidence
recommend: which option, and the reason in one line
default:   required: what is assumed if they skip it or don't know
needs:     ids that must be answered first, or none
```

- Plain English a client understands, each technical word explained in the question, an example from their own field.
- Worded so "yes" accepts the recommendation, ending with "Or choose Other to type your own."
- Options are real alternatives with consequences, never vague labels.

## Not sure, or skipped: carry on

For a person who replied. No response at all is different: save nothing, repeat the question, end the turn.

- Record `@unsure` (Not sure, don't know) or `@skip` (left out, "you decide"); their words may follow a colon. `ARC` saves the card's `default` as the assumption and puts the question in the client's report. So choose a default that is cheap to change, and for money, law, personal data or anything hard to undo, the safest one.
- Build on it, marked "(assumed, answer N)", with the client as its owner. Never ask it again.
- Approvals, and permission to spend, publish, push, delete or send, are never assumed.
- The client's reply: `ARC client <number> "<answer, or @yes>"`. If it differs, `ARC impact <number>` shows what to redo.

## Push back once: check every answer

Their words are the base: keep and extend them, never replace them. Check each answer against the **facts** you found, **every earlier answer** in every phase, the **numbers** (does the budget cover the price, is the date possible?) and the **goal**. One that looks wrong comes back as a card with the evidence: **Keep my answer**, **Use the fix**, Other. If they keep it, record it with their reason and add the risk. A technology they name is asked why once: a real constraint stays one, otherwise it is a candidate. When an answer is fine, move on without praise.

After the obvious questions, try two or three concrete scenarios on the answers ("the tutor cancels an hour before: who is told, who pays?"). Vague answers become numbers.

A fuzzy word ("account", "session") gets one precise term, confirmed, and written into `05-glossary.md`. Later phases use only those words.

## When a new answer undoes an earlier one

Check it the moment it is given. `ARC answer` prints `CHECK answer N against earlier answers` as a hint; look yourself too. If they disagree, stop: `ARC conflict <new> <earlier> "<why, in one line>"` prints the prompt. Ask it as one card quoting both word for word: **Keep answer <earlier>**, **Switch to answer <new>**, **Change both**, Other. Then `ARC resolve <id> earlier|newer|both "<reworded answer>"`, and if a phase was already written from it, `ARC impact <n>`. Never settle it yourself.

## Confirm every 15 answers

`REVIEW DUE`: stop asking and run `ARC review`. Show number, question and answer as a short table, never card ids, with the conflicts and gaps you found. Ask R1 of `standard-questions.md`. Each change is `ARC revise <number> "<new answer>"`, then `ARC review done "<the owner's choice, and what changed>"`, and the round goes on.

## Record

- `ARC ask <phase> "<card>" ...` before asking, the whole round, each card whole; `ARC answer "<reply>" ...` after each call, one per card in its order. A wish or change along the way: `ARC intent "<their words>"`. Only the idea's owner answers.
- A decision that is hard to reverse, surprising and a real trade-off gets `adr/NNNN-<slug>.md`: the choice, what was not taken, the reason, what would reopen it.
- Never ask for passwords, keys or tokens.
