# Grilling: how every Arcvance phase asks questions

A phase that "asks" does not read out a fixed list. It interviews the user until there is a shared understanding, working a **design tree**: every decision branches into the decisions that hang off it. (Idea adapted from Matt Pocock's `grilling` skill.)

## Facts are yours, decisions are theirs

- **Facts**: anything you can look up. Prior phase files, the repository, official docs, laws, prices, competitors. Look it up, or say `not found`. Never ask the user for a fact you could find.
- **Decisions**: goals, money, risk appetite, taste, who matters most, what to cut. Only the user, or their client, can make these. Ask. Never answer your own question, except as a marked assumption when they cannot (see "Not sure, or skipped").
- A fact the user alone holds (their budget, their team's skills, their existing customers) is asked as a decision.

## Draft first, then ask

Before the first question, read every source (the request, the earlier phase files, `adr/`, the glossary, the repository, and `.arcvance/lessons.md`, what earlier projects here learned too late) and draft the whole tree. A lesson that fits this phase becomes a question asked early or a check, never a silent assumption. Mark each decision:

- **stated**: a source already says it. Note the file and section. It is not asked.
- **inferred**: the sources imply it without saying it. Note the line it follows from.
- **assumed**: nothing says it, but products of this kind have a standard answer. Take it, with a one-clause reason ("every booking app this size sends a reminder the day before").
- **open**: no standard answer; it is a judgement call.

Inferred, assumed and open decisions are asked, each with your draft as the recommendation. Stated ones never are.

- **Never ask twice.** Before a decision joins a round, look for it in every earlier phase file and every saved answer (`ARC review` lists them). Settled anywhere means stated. It comes back only when something newer changes its meaning, and then the question is about the change, never the original question again.
- **A small, clear change** with everything known: do not interview. Say what you will do and the defaults you chose, then do it.
- **Look before you ask.** Read the files and code the user pointed at until you can explain how things work today.

## Big decisions and small ones

A decision is **big** when it is the owner's money, taste, policy or business rule; hard or costly to change once built; or would change the scope, cost or timeline. Everything else is **small**.

- **Small**: one or two sentences of context, a recommendation with a one-clause reason, and the usual alternatives.
- **Big**: every reasonable option side by side, the recommended one first. Each option's description says, in a sentence each:
  - **Leads to**: what it makes easy or hard later, for the product and its users, and how hard it is to switch away;
  - **Best for**: when to choose it; on the recommendation, also the one fact that would change your mind, so the owner knows what to check;
  - **Evidence**: what backs it (an answer, a source, a real product that does it), or "my judgement" when nothing does. Never dress a guess as a finding.
- **Look at real examples first.** Before recommending on a big decision, find three real products, case studies or official guides that take clearly different approaches, and say in the `why` line what you took from them.

## Where the owner is

Open every question with its place, so the owner always knows how far there is to go: `Requirements · Money (3 of about 12)`. Count only the decisions still to ask in this phase. When a layer of the tree is finished, sum up what it settled in two or three lines before the next layer, so the owner can catch a mistake while it is cheap.

## Think ahead: the future sweep

The requirements and stack phases sweep once, before their first round, for the futures the product should be ready for: what owners like this one usually ask for within a year (a second branch, a second language, online payments, an app, ten times the users). Each future gets one line: what, how likely (high, medium, low, with why), when (next version, within a year, someday), **now** (the cheap preparation that keeps the door open, with its cost in days, or "nothing"), **later** (the cost of adding it with no preparation), and your verdict: **build now**, **prepare now**, **just note it**, or **drop**.

Ground every future in something real: an answer, a finding in discover or market, or what this kind of product is always asked for. A guess that would fit any product is not ready. Show the sweep as one card (**All fine** recommended, **Change some**, plus Other to add futures the owner or client has in mind). A **build now** and a costly **prepare now** then become big decisions in the round. Write the result as the file's `## Future` section; later phases read it and never sweep it again.

## Push back once

- Two sources that disagree are a question of their own. Never settle it quietly.
- An answer that conflicts with a fact, an earlier answer or the standard for this kind of product gets your reason once ("Check every answer" below). Then their decision stands.
- A technology named in an answer ("we need Firebase") is asked why: if the reason is a real constraint (an existing system, a contract, a client rule), it is one; otherwise record the reason and keep the technology as one candidate.

## Lay out the approaches

When a decision is hard to reverse (what to build first, which architecture, which payment model), do not ask an open question. Offer **two or three approaches**, each with what it costs and gives up, and recommend one. This is an ordinary question card whose options are the approaches.

## The frontier and rounds

1. **Build the tree first.** From the idea, the earlier files and `probes.md`, list every decision this phase needs, and what each one depends on. Do this silently.
2. **The frontier** is every decision whose prerequisites are settled: what you can ask now without guessing at answers you have not heard. Ask the whole frontier in one **round**.
3. A question whose answer depends on another open question in this round belongs to a later round.
4. After each round the answers reshape the tree. Recompute the frontier, drop questions the answers made pointless, add the ones they opened.
5. **Done** when the frontier is empty: every branch visited, every fact looked up, nothing silently assumed. What was left on a safe default is written down as an assumption with its owner.

Four questions fit one AskUserQuestion call, so a bigger frontier becomes two calls in the same round. Save the whole round with one `ARC ask`; it prints which cards go in each call, and cuts a call short where the 15-answer review falls. A card has at most four options; with more choices, split it into two cards. More than three rounds usually means the tree was not built carefully enough.

## Every question is multiple choice, with a way out

- **Always use the AskUserQuestion tool.** Never ask a decision as plain prose in chat, and never as a free-text-only question.
- Each question has **2 or 3 real options**, the recommended one first and marked "(Recommended)", then **Not sure, ask the client** as the last one. The tool adds **Other**, where the user types anything. Tell them so in the question text: "Pick one, or choose Other to type your own answer."
- The options are your best guesses, not a cage. If none fits, the user types their own answer; it counts as the decision exactly as written, so record it word for word.
- **Typed answers are read, not forced into an option.** If the typed text is an answer, take it and reshape the tree (it may unlock or remove questions). If it is a question, a doubt or "let's talk about this", have the conversation: answer it using what you looked up, then ask the same card again, now with better options. If it is a new idea, restate it in one line, check you understood, and ask it again as a card.
- Use `multiSelect` only when several options can all be true (for example, which countries). Otherwise one answer.
- A question with fewer than two sensible options is a fact: look it up instead of asking.

## A question card

Each question you return to Arc Pilot is one card:

```
id:        Q-<phase>-<n>
where:     <phase> · <layer> (<n> of about <m>)
weight:    big or small
question:  one decision, one idea, never compound, in plain words
why:       one line: what changes in the product if the answer changes
options:   2 or 3 concrete choices, one per line starting "- ", the recommended one first: "- Label: what it gives"; on a big decision add Leads to, Best for and Evidence
other:     always allowed (the tool's "Other"): the user types their own answer, or starts a chat about it
recommend: which option, and the reason in one line
default:   required: what you will assume if the user skips it or does not know
needs:     ids of the questions that must be answered first, or none
```

- Write the card in plain English a client understands: it goes into their report.
- Word each question so "yes" accepts the recommendation, and end the question text with "Or choose Other to type your own."
- Options are real alternatives with consequences ("Web only: cheapest, no app-store review"), never vague labels. The label is short (a few words), so the owner can pick at a glance; the rest goes after the colon.
- Explain every technical word in a few plain ones, inside the question ("an ORM, the code layer that talks to the database").
- Include an example from the user's own domain, not a cinema or any other stock example.
- Facts you already found go in the `why` line ("Sutton Trust: 29% of 11 to 17s have had a tutor"), so the user decides with the evidence in front of them.

## Not sure, or skipped: carry on

The owner often cannot answer: only their client can. Never wait for it and never push.

This is for a person who replied. No response at all is different: nobody chose anything, so save nothing, repeat the question and end the turn. `ARC` refuses to save a guess until they reply.

- Record `@unsure` (they pick Not sure, or say they don't know) or `@skip` (they send the reply with this one left out, or say "you decide"). Their words may follow a colon: `@unsure: finance decides this`.
- `ARC` saves the card's `default` as the assumption and puts the question in the client's report. So choose a default that is cheap to change, and for money, law, personal data or anything hard to undo, the safest one.
- Build on the assumption, but it is not a decision. Mark it "(assumed, answer N)" wherever you use it, list it as an open question with the client as owner, and never ask it again.
- Approvals and permission to spend, publish, push, delete or send are not questions: they are never assumed.
- The client's reply goes in with `ARC client <number> "<answer, or @yes>"`. Check it like any answer. If it differs, `ARC impact <number>` shows what to redo.

## Stress-test with scenarios

After the obvious questions, invent two or three concrete scenarios that probe the edges of the answers so far, and ask what should happen. "A parent books a lesson, the tutor cancels an hour before, the child has an exam tomorrow. Who is told, who pays, what is offered?" Vague answers become numbers here.

## Sharpen the language

When the user uses a fuzzy or overloaded word ("account", "student", "session", "booking"), propose one precise term and ask them to confirm. Write each settled term into `05-glossary.md` immediately, in the project's own words, with no technology in it. Later phases use only glossary terms. If the user's wording contradicts the glossary, say so at once.

## Check every answer, then build on it

The owner's words are the base. Keep them, extend them, and never replace them with your own or redo what is decided. But don't take them blindly: check each answer as it comes, against

- **facts** you found: laws, platform rules, prices, what the competitors already do;
- **earlier answers**, in every phase, and the glossary: does it contradict something decided? Then follow "When a new answer undoes an earlier one" below;
- **numbers**: does the budget cover the price, do the counts add up, is the deadline possible?
- **the goal**: does it serve who the product is for?

When an answer looks wrong, say so in one line, with the evidence, and ask it as a card: **Keep my answer**, **Use the fix** (recommended only when the evidence is strong), **Other**. Never change it silently. If they keep theirs, record it as decided, with their reason, and add the risk where it belongs. When an answer is fine, move on without praise.

## When a new answer undoes an earlier one

Rework starts when answer 15 quietly contradicts answer 1 and both get built. So every answer is checked against **every earlier answer, in every phase**, the moment it is given, not at the next review:

1. `ARC answer` prints `CHECK answer N against earlier answers on the same subject` with the earlier questions and answers it found. It is a hint from shared words: read each one, and also look through the earlier phase files and the glossary yourself.
2. If they disagree (one branch at launch, then "every branch sees all branches"; no online payments, then "send a payment link"), stop asking right then: `ARC conflict <new> <earlier> "<why they don't fit, in one line>"`. It prints the prompt; `ARC ask` and `ARC answer` refuse until it is settled.
3. Ask it as one card, quoting both word for word, so the owner sees exactly what they said before: **Keep answer <earlier>** (the new one is changed to fit), **Switch to answer <new>** (the earlier one changes), **Change both**, plus Other. Recommend the one the evidence supports, with the reason.
4. `ARC resolve <id> earlier|newer|both "<reworded answer>"`. The old wording is kept in the record. If a phase was already written from the changed answer, run `ARC impact <n>` and reopen only what it lists.

Two answers that only look alike are fine: no conflict, move on. Never settle a conflict yourself, and never ask the earlier question again as if it were new.

## Confirm every 15 answers

Long interviews drift. When `ARC answer` prints `REVIEW DUE` (after exactly 15 answers, even in the middle of a round), stop asking and run `ARC review`. It lists each answer with its question in plain words: show the owner that as a short table (number, question, what they chose or typed), never the card ids, then your checks: conflicts, gaps, anything a later answer changed. Ask question R1 of `standard-questions.md`: **All correct, continue** (recommended), **Change some**, **Stop here**, plus Other. Each change is `ARC revise <number> "<new answer>"`. Then `ARC review done "<the owner's choice, and what changed>"`: it goes into the record. Ask the rest of the round, if any, then the next round straight away. `ARC ask` and `ARC answer` refuse until the owner has confirmed.

## Who answers

Only the idea's owner: the person signed in (their git identity) when the idea began, or whoever they handed it to with `ARC owner <email>`. `ARC` refuses `ask`, `answer`, `revise`, `review done`, `approve`, `skip` and `reopen` from anyone else. A teammate may read the files and the status, never answer for the owner.

## Record as you go

- `ARC ask <phase> "<card>" ["<card>" ...]` before asking (the whole round) and `ARC answer "<reply 1>" ["<reply 2>" ...]` after each AskUserQuestion call, one reply per card of that call in the same order. `ARC` refuses replies in the wrong order, and points out a typed reply so you can check it answers its question. Save each card whole, so a new session can ask it again word for word. `ARC ask` refuses a question already answered, so nothing is asked twice.
- Whatever the owner asks for or changes along the way: `ARC intent "<their words>"`. `ARC` writes all of it to `documents/record.md`; never edit that file.
- A decision that is hard to reverse, surprising without context and a real trade-off gets a short decision record in `adr/NNNN-<slug>.md`: the choice, the options not taken, the reason, what would reopen it. If any of the three is missing, skip it.

## Never

- Never ask "anything else?" before the tree is built. Ask it last, once.
- Never ask for passwords, keys or tokens.
- Never ask what a competitor does, what a law says, or what a library costs. Look it up.
- Never pad a round to reach four questions.
