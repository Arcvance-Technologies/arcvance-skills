# Standard questions: the same words every time

These questions come up in every project. Ask them exactly as written here, with these options in this order, so two projects never word them differently and the record reads the same. The tool's **Other** is always there to type anything else. Only the questions of an interview (`grilling.md`) are written fresh for each project.

## Setup (once per project)

**S1. Where should tickets go?**
- Files in this project (Recommended): nothing to connect, can be sent to a tracker later
- Jira
- GitHub Issues
- Linear

Other covers GitLab, Trello, Azure DevOps, ClickUp and the rest. Saved as `tracker`.

**S2. How should I explain things?**
- Simple words (Recommended): plain English, no jargon
- Technical detail: names the tools and the trade-offs

Saved as `style`.

When `ARC new` prints `REUSED SETUP`, these two were answered for an earlier idea. Do not ask them again: say in one line "Using the setup from <idea>: tickets go to X, explanations in Y words. Say if you want to change either." and change one only on their word, with `ARC config`.

## The idea (once per idea)

**S3. Is this a new product, a project for a client or team, or a feature in this codebase?**
- A new product (Recommended when the folder has no code): checks the market and invents what nobody offers
- A project for a client or our own team: no market to size, a short ideas phase
- A feature in this codebase (Recommended when the folder has code): skips market and ideas

`--track product`, `client` or `feature`. Recommend what `ARC doctor` suggests.

## Size of version one (once per idea, tracks product and client)

**B1. How big should version one be?** The requirements agent returns it in its first round, as a card with `id: Q-brd-size`.
- Smallest useful (Recommended): the one journey people come for, about 5 tickets. Everything else waits for version two
- Fuller: all the main journeys, often 10 to 20 tickets, so more time and more AI use

`default: Smallest useful`. The state tool reads this answer: with Smallest useful it refuses more than 8 must requirements and more than 6 tickets.

## Before the first ticket (once per idea)

**I1. Where should the code go?**
- `<the folder doctor found, or ./app>` (Recommended)
- A new folder next to the plans
- Another folder (type it in Other)

**I2. May I commit each finished ticket on its own branch? Pushing, merging and deploying always need a separate yes.**
- Yes, one branch per ticket (Recommended): easy to undo
- Ask me each time
- Never commit: I will commit myself

**I3. Nobody has promised to use this for real yet. What first?** Only on the product track, when no saved answer names someone who committed to a trial.
- Find one or two real users first (Recommended): the plan is saved, and I write the message to send them
- Build now: I know nobody has promised to use it
- Someone has committed: type who, and what they will bring

`Find one or two real users first`: write a short message they can send (what the trial is, how long, what it costs them, the real bookings or orders you ask for, the numbers that would make it a success for both sides, a date to answer by) as `pilot-message.md` in the idea's folder, show it, then `ARC stop`. When they come back, ask who committed before the first ticket.

Saved as `codeFolder` and `commitMode` (`per-ticket`, `ask`, `never`). Record them: `ARC ask implement` with the cards, then `ARC answer`.

## The 15-answer review

**R1. Are these answers still right?**
- All correct, continue (Recommended)
- Change some: say which numbers
- Stop here: everything is saved

## Approving a waiting phase

**A1. Approve <phase>?**
- Approve (Recommended)
- Change something
- Stop here

## A conflict between two answers

**C1. Earlier you said "<answer N>"; now "<answer M>". Which holds?** The question text quotes both questions and answers word for word, with their numbers (`ARC conflict` prints them).
- Keep answer N (Recommended when the evidence supports it): answer M is reworded to fit
- Switch to answer M: answer N changes, and what was built on it is rechecked
- Change both: type how
