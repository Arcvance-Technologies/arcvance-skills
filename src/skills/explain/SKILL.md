---
name: explain
description: Stop, that did not land. Re-explain the last message in simple words with the project's own terms. Use /arcvance-skills:explain when something was too technical or unclear.
argument-hint: "What should I explain again? (optional)"
effort: low
disable-model-invocation: true
---

# Explain again

The user did not understand where things have got to. Re-pitch it: $ARGUMENTS

Start the `arcvance-skills:explain` agent with the text that did not land (your last message, word for word), what the user asked, and the idea's folder if there is one. Show what it returns. It follows these steps:

1. Say in one line what the thing is for and what question or decision it is about, as context for someone who just walked in.
2. Explain in short sentences of plain English words. One idea per sentence. No jargon: if a technical word is needed, say it once and explain it in a few words.
3. Use only the terms in `05-glossary.md` when it exists. If you used a word that is not there, define it.
4. Give one concrete example from the user's own product.
5. End with what they need to decide, if anything, as a multiple-choice question with a recommended answer and an Other way out.

Do not repeat the same text more simply by deleting words. Re-think it.
