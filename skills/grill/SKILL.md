---
name: grill
description: Interview me about any plan, idea or decision until we share one understanding. Quick by default; "deep" looks up facts first. Use /arcvance-skills:grill to stress-test your thinking outside the phases.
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
2. **Draw the tree silently**: every decision, and what each depends on. The **frontier** is every decision you can ask now without guessing another answer. Check that these are on it unless already settled: why do this at all, and which existing product or simpler way would do; who has really agreed to use it or pay for it; what counts as done, and by when; how much money, who does the work, and who looks after it later; who pays whom, and when; the everyday exception that breaks it: who confirms, cancels, forgets, does it twice.
3. **Ask the whole frontier in one round**, usually 5 to 9 questions, the one that could change everything first. Use AskUserQuestion, at most four per call, the next call right after. Each question is one decision with 2 or 3 real options, the recommended one first with its reason in a few words, then **Not sure**. When pop-ups are not possible, ask as numbered text, worded so "yes" takes your recommendation.
4. **Use every answer.** One that contradicts another, or cannot work (the money, the date), comes back first, with the reason, once. Then their decision stands. Ask the next round only for what the answers opened. More than three rounds is rare.
5. No reply is not an answer: wait.

## Deep

`deep` is slower and costs more: an agent looks up facts (competitors, prices, laws) before it asks. Start the `arcvance-skills:grill` agent with the topic, this folder, the skills folder `${CLAUDE_SKILL_DIR}/..` and the answers so far, with the `modelThink` of `.arcvance/me.json` as its `model` when that is set. It returns question cards (`${CLAUDE_SKILL_DIR}/../arcvance/references/grilling.md`), one round at a time. Ask them as in step 3, send the answers back to the same agent with SendMessage, and repeat until it returns `frontier empty`.

## End

- Restate the shared understanding in six lines or fewer, what was not checked included, and ask: **That is right** (recommended), **Something is missing**. If a fact nobody checked could change the plan, name it and offer `/arcvance-skills:grill deep`.
- Build, plan and write nothing until they confirm. With `.arcvance/`, settled terms go to `05-glossary.md` and hard-to-reverse decisions to `adr/`.
- A question they cannot answer alone: offer `/arcvance-skills:questionnaire`.
