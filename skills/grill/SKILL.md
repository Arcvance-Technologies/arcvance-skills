---
name: grill
description: "Interview me about any plan, idea or decision until we share one understanding. Quick by default; \"deep\" looks up facts first. Use /grill to stress-test your thinking outside the phases."
argument-hint: "What plan or decision should I grill you on? Start with deep for research"
disable-model-invocation: true
---

# Grill

Find the decisions behind a plan and settle them with the person who owns it. It works anywhere, also for things that have nothing to do with software.

The topic: $ARGUMENTS

If it starts with `deep`, go to "Deep". Otherwise stay quick.

## Quick

Right here in the chat: no agent, no web search, no other guide to read. The first questions come within seconds.

1. **Look first, briefly.** Only files the topic is about, and the active idea's glossary and `adr/` when `.arcvance/` exists. Nothing there: ask straight away. Never ask what a file answers. A fact only the web can settle is marked "not checked", never stated as known.
2. **Draw the tree silently**: every decision, and what each depends on. The **frontier** is every decision you can ask now without guessing another answer. Unless settled, these belong on the tree, each in the round where it can be asked:
   - **Why**: whose problem, how do they know it is real, and which existing product or simpler way would do. **Why change**: what people do today (WhatsApp, a call, paper, nothing), and why each side, the end customer too, would leave it for this. Always asked when others must use it
   - **Them**: have they done this before, how many hours a week, what may they lose, who else must agree, which town and country. Who has committed, not just liked the idea: a trial with real orders, a deposit, a date
   - **What**: exactly what is offered first, to whom, where, at what price, and what waits. **Proof**: the cheapest real test, the number that means go (real and repeat use, agreed with the people in the test), by when, and what happens below it
   - **Running it**: who does the work, who sets up each new customer, who looks after it later, what it may cost a month, who pays whom and when. **The bad day**: who confirms, cancels, fails to pay, falls ill; the date to stop or change course
3. **Ask the whole frontier in one round**, the one that could change everything first. Use AskUserQuestion, at most four per call, the next call right after. Each question is one decision with 2 or 3 real options, the recommended one first with its reason in a few words, then **Not sure**. When pop-ups are not possible, ask as numbered text, worded so "yes" takes your recommendation. A number, place or name only they know is asked for outright.
4. **Use every answer.** One that contradicts another, or cannot work (the money, the date), comes back first, with the reason, once. Then their decision stands. "Yes" to a recommendation often opens the next question: a test needs its number, a price its first offer. Ask those as the next round, numbered on.
   **After round one, judge it** in one line: go on, or prove it first. When the need, the reason to change or a real commitment is missing, say so and make the next round about getting that proof, not about building. They may still choose to go on.
   **Before you stop**, walk from today to the goal in your head, week by week. Wherever you would have to guess what they do, sell, spend or decide, ask it. It ends when nothing is left to guess. Never pad it: leave out a question whose answer changes nothing. No reply is not an answer: wait.

## Deep

`deep` is slower and costs more: an agent looks up facts (competitors, prices, laws) before it asks. Start the `arcvance-grill` agent with the topic, this folder, the skills folder `${CLAUDE_SKILL_DIR}/files` and the answers so far, with the `modelThink` of `.arcvance/me.json` as its `model` when that is set. It returns question cards (`${CLAUDE_SKILL_DIR}/files/arcvance/references/grilling.md`), one round at a time. Ask them as in step 3, send the answers back to the same agent with SendMessage, and repeat until it returns `frontier empty`.

## End

- Restate the shared understanding in six lines or fewer, what was not checked included. Sort what is still open into **before building** and **before launch**. Then ask: **That is right** (recommended), **Something is missing**. If a fact nobody checked could change the plan, name it and offer `/grill deep`.
- Build, plan and write nothing until they confirm. With `.arcvance/`, settled terms go to `05-glossary.md` and hard-to-reverse decisions to `adr/`. A question they cannot answer alone: offer `/questionnaire`.

## Agents in this skill

The agents named here (`arcvance-grill`) are files in this skill, not installed agents. To start `arcvance-<name>`: use the Agent tool with `subagent_type` `general-purpose`, the `model` this skill names for it, or else the `model` at the top of its file, and a prompt that begins with exactly this, then what the step says to pass on:

> Read `${CLAUDE_SKILL_DIR}/files/agents/arcvance-<name>.md` first: it is who you are and how you work. Use only the tools it lists. The skills folder is `${CLAUDE_SKILL_DIR}/files`.

Send it later messages with SendMessage, as with any agent.
