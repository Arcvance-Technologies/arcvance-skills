---
name: explain
description: Stop, that did not land. Re-explain the last message in simple words with the project's own terms. Use /arcvance:explain when something was too technical or unclear.
argument-hint: "What should I explain again? (optional)"
disable-model-invocation: true
---

# Explain again

The user did not understand where things have got to. Re-pitch it: $ARGUMENTS

1. Say in one line what the thing is for and what question or decision it is about, as context for someone who just walked in.
2. Explain in short sentences of plain words, in the saved language and script (`ARC status` shows them; default English). One idea per sentence. No jargon: if a technical word is needed, say it once and explain it in a few words.
3. Use only the terms in `05-glossary.md` when it exists. If you used a word that is not there, define it.
4. Give one concrete example from the user's own product.
5. End with what they need to decide, if anything, as a multiple-choice question with a recommended answer and an Other way out.

Do not repeat the same text more simply by deleting words. Re-think it.
