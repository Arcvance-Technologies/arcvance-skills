# Grilling: how every Arcvance phase asks questions

A phase that "asks" does not read out a fixed list. It interviews the user until there is a shared understanding, working a **design tree**: every decision branches into the decisions that hang off it. (Idea adapted from Matt Pocock's `grilling` skill.)

## Facts are yours, decisions are theirs

- **Facts**: anything you can look up. Prior phase files, the repository, official docs, laws, prices, competitors. Look it up, or say `not found`. Never ask the user for a fact you could find.
- **Decisions**: goals, money, risk appetite, taste, who matters most, what to cut. Only the user can make these. Ask, and wait. Never answer your own question.
- A fact the user alone holds (their budget, their team's skills, their existing customers) is asked as a decision.

## First: what do you already know?

Before building the tree, check what the request, the earlier files and the repository already answer.

- **Everything that matters is known** (a small, clear change): do not interview. Say what you will do and the defaults you chose, then do it.
- **Something non-trivial is missing**: interview, but only about that.
- **Look before you ask.** Read the files and code the user pointed at, and keep reading until you can explain how things work today. Never ask what the project already answers, and never reopen what was decided.

## Lay out the approaches

When a decision is hard to reverse (what to build first, which architecture, which payment model), do not ask an open question. Offer **two or three approaches**, each with what it costs and gives up, and recommend one. This is an ordinary question card whose options are the approaches.

## The frontier and rounds

1. **Build the tree first.** From the idea, the earlier files and `probes.md`, list every decision this phase needs, and what each one depends on. Do this silently.
2. **The frontier** is every decision whose prerequisites are settled: what you can ask now without guessing at answers you have not heard. Ask the whole frontier in one **round**.
3. A question whose answer depends on another open question in this round belongs to a later round.
4. After each round the answers reshape the tree. Recompute the frontier, drop questions the answers made pointless, add the ones they opened.
5. **Done** when the frontier is empty: every branch visited, every fact looked up, nothing silently assumed. What was left on a safe default is written down as an assumption with its owner.

Four questions fit one AskUserQuestion call, so a bigger frontier becomes two calls in the same round. More than three rounds usually means the tree was not built carefully enough.

## Every question is multiple choice, with a way out

- **Always use the AskUserQuestion tool.** Never ask a decision as plain prose in chat, and never as a free-text-only question.
- Each question has **2 to 4 real options**, the recommended one first and marked "(Recommended)". The tool adds a last choice, **Other**, where the user types anything. Tell them so in the question text: "Pick one, or choose Other to type your own answer."
- The options are your best guesses, not a cage. If none fits, the user types their own answer; it counts as the decision exactly as written, so record it word for word.
- **Typed answers are read, not forced into an option.** If the typed text is an answer, take it and reshape the tree (it may unlock or remove questions). If it is a question, a doubt or "let's talk about this", have the conversation: answer it using what you looked up, then ask the same card again, now with better options. If it is a new idea, restate it in one line, check you understood, and ask it again as a card.
- Use `multiSelect` only when several options can all be true (for example, which countries). Otherwise one answer.
- A question with fewer than two sensible options is a fact: look it up instead of asking.

## A question card

Each question you return to the conductor is one card:

```
id:        Q-<phase>-<n>
question:  one decision, one idea, never compound, in plain words
why:       one line: what changes in the product if the answer changes
options:   2 to 4 concrete choices, the recommended one first, each with its consequence
other:     always allowed (the tool's "Other"): the user types their own answer, or starts a chat about it
recommend: which option, and the reason in one line
default:   what you will assume if the user says "you decide"
needs:     ids of the questions that must be answered first, or none
```

- Word each question so "yes" accepts the recommendation, and end the question text with "Or choose Other to type your own."
- Options are real alternatives with consequences ("Web only: cheapest, no app-store review"), never vague labels.
- Include an example from the user's own domain, not a cinema or any other stock example.
- Facts you already found go in the `why` line ("Sutton Trust: 29% of 11 to 17s have had a tutor"), so the user decides with the evidence in front of them.

## Stress-test with scenarios

After the obvious questions, invent two or three concrete scenarios that probe the edges of the answers so far, and ask what should happen. "A parent books a lesson, the tutor cancels an hour before, the child has an exam tomorrow. Who is told, who pays, what is offered?" Vague answers become numbers here.

## Sharpen the language

When the user uses a fuzzy or overloaded word ("account", "student", "session", "booking"), propose one precise term and ask them to confirm. Write each settled term into `05-glossary.md` immediately, in the project's own words, with no technology in it. Later phases use only glossary terms. If the user's wording contradicts the glossary, say so at once.

## Record as you go

- `ARC ask <phase> "<question card, whole>"` before asking and `ARC answer "<reply>"` after, as the conductor already does. Save the card whole, so a new session can ask it again word for word.
- A decision that is hard to reverse, surprising without context and a real trade-off gets a short decision record in `adr/NNNN-<slug>.md`: the choice, the options not taken, the reason, what would reopen it. If any of the three is missing, skip it.

## Never

- Never ask "anything else?" before the tree is built. Ask it last, once.
- Never ask for passwords, keys or tokens.
- Never ask what a competitor does, what a law says, or what a library costs. Look it up.
- Never pad a round to reach four questions.
