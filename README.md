# Arcvance Skills

[![CI](https://github.com/Arcvance-Technologies/arcvance-skills/actions/workflows/ci.yml/badge.svg)](https://github.com/Arcvance-Technologies/arcvance-skills/actions/workflows/ci.yml) [![npm](https://img.shields.io/npm/v/@arcvance-technologies/skills)](https://www.npmjs.com/package/@arcvance-technologies/skills) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

A set of Claude Code skills that takes a product idea from one sentence to working, tested code.

Say what you want to build, in plain English. Arcvance checks whether it already exists anywhere in the world, takes apart the top-rated product, sizes the market, invents what nobody offers yet, tells you honestly whether it is worth doing, interviews you until the product is clear, then the tech stack, then the design, creates the tickets and builds them one by one.

You need only one command:

```
/arcvance movie reservation
```

It runs from one step to the next on its own and keeps going until you say stop. It pauses only for your answers and your confirmation every 15 answers, carries on when you say you don't know an answer, never answers for you when you are away, and saves everything, so you can stop at any time and continue later. Only the person who started the idea answers its questions.

**Contents:** [Website](#website) · [Install](#install) · [Quick start](#quick-start) · [The flow](#the-flow) · [Step by step](#step-by-step) · [SEO, AEO and GEO](#seo-aeo-and-geo) · [Check, launch and look after](#check-launch-and-look-after-a-product) · [When you don't know](#when-you-dont-know-an-answer) · [How it works inside](#how-it-works-inside) · [Stop and resume](#stop-and-resume) · [What you can say](#what-you-can-say) · [Files it creates](#files-it-creates) · [Tokens](#tokens) · [Limits](#limits) · [Problems](#problems) · [Development](#development) · [License](#license)

## Website

**[skills.arcvance.in](https://skills.arcvance.in)** explains how Arcvance works and every skill step by step.

## Install

You need [Claude Code](https://code.claude.com/docs) and [Node.js](https://nodejs.org) 18 or newer.

```bash
npx @arcvance-technologies/skills@latest
```

Run it in your project folder (or anywhere inside its git repository). It asks which skills you want: everything, or only the ones you mark.

```
Mark the skills you want:
  [ ] arcvance       Build a product from an idea, start to finish
  [x] seo            Be found in Google and Bing
> [x] geo            Be named by ChatGPT, Claude, Gemini and Perplexity
  [ ] secure         Find leaked keys in every commit, and open doors
```

Know what you want already? Name it:

```bash
npx @arcvance-technologies/skills@latest add seo aeo geo
```

| Name | What it is for |
|---|---|
| `arcvance` | Build a product from an idea, start to finish: Arc Pilot, its 14 steps, retro, explain and questionnaire |
| `seo` `aeo` `geo` | Be found in search, be the direct answer, be named by AI assistants |
| `secure` `audit` `launch` `care` `access` | Check a project, put it online, look after it |
| `content` `quote` | Write website pages, write a quotation |
| `fix` `grill` `explain` `questionnaire` | Fix a bug, test a plan, explain simply, ask somebody else |

The files go into the project itself, so you can see, edit and commit every one. With everything installed:

```
your-project/
  .claude/
    skills/arcvance/SKILL.md      Arc Pilot, plus its scripts and references
    skills/arc-brd/SKILL.md       one folder per skill, 30 in all
    agents/arcvance-brd.md        one agent per skill, 30 in all
    settings.json                 the hooks that keep a run going (your own settings are kept)
    arcvance-skills.json          the list of files it added, for update and uninstall
    arcvance-backup/              your edited files, if an update ever replaced any
```

Nothing is installed for your whole computer. Commit `.claude/` and everyone who opens the project gets the same skills. Restart Claude Code in the project folder itself (not a folder below it: Claude Code loads the hooks only from the folder it is opened in), then run `/arcvance your idea`.

| To | Run |
|---|---|
| Choose and install | `npx @arcvance-technologies/skills@latest` |
| Install everything, no question | `npx @arcvance-technologies/skills@latest --all` |
| Add skills later | `npx @arcvance-technologies/skills@latest add secure fix` |
| Take skills out | `npx @arcvance-technologies/skills@latest remove fix` |
| See all skills and which you have | `npx @arcvance-technologies/skills@latest list` |
| Update the ones you have | `npx @arcvance-technologies/skills@latest update` |
| Remove all from this project | `npx @arcvance-technologies/skills@latest uninstall` |
| Install into another folder | `npx @arcvance-technologies/skills@latest --dir path/to/project` |
| See the installed version | `npx @arcvance-technologies/skills --version` |
| See every option | `npx @arcvance-technologies/skills --help` |

Update replaces only the files it added. If you had edited one, it says so and keeps your version in `.claude/arcvance-backup/`. A skill or agent of the same name that did not come from here is never overwritten (`--force` replaces it). Uninstalling removes only the files it added and its hooks, and never touches your `.arcvance` folder.

Without a terminal (a script or CI) nothing is asked: a new project gets everything, an existing one keeps its choice.

> Use this command, not `npx skills add`: the skills work with their own agents and shared scripts, which only this installer puts in place.

> Up to 0.1.1 this was installed as a plugin for the whole computer. Running 0.1.2 or later removes that plugin, so the commands are not listed twice.

> **Use `npx`, not `npm install`.** This package is an installer for Claude Code skills, not a library to import into your code. `npm install @arcvance-technologies/skills` only adds it to `node_modules`; it does not set up the skills.

> The package was called `arcvance` before. That name is deprecated: if you used `npx arcvance`, run the command above once and it switches over.

| Optional | Needed for |
|---|---|
| Web search in Claude Code | The discover and market phases |
| [REA](https://rea.tools), set up with `npx rea-agents setup` | Deep reverse engineering of websites, apps and built folders |
| Your tracker's official tool, such as `gh` or the Jira or Linear connector | Sending tickets to that tracker |

## Quick start

1. Open Claude Code in your project folder. An empty folder is fine.
2. Run `/arcvance` with your idea, for example `/arcvance movie reservation`.
3. Answer the short setup: where tickets go and how to explain things. It checks Node.js and your git identity first (`doctor`).
   Then say whether it is a new product, a project for a client or your own team, or a feature in this codebase.
4. It runs every step by itself. Answer its multiple-choice questions (choose Other to type your own, or Not sure to ask your client later). Every 15 answers it shows what you chose or typed and asks you to confirm before the next questions. Otherwise it never asks "shall I go on?": it moves straight to the next phase and the next ticket.
5. Say **stop** whenever you like, or ask for a change to anything it made. `/arcvance` carries on from where it stopped.
6. Repeat until the code is built. Run `/arcvance` any time to continue.

`/arcvance` is the only command you need to build a product. Every other skill and agent is run for you by Arc Pilot.

Already have a project? Start with `/arcvance-secure`: it finds keys in old commits. See [Check, launch and look after](#check-launch-and-look-after-a-product).

Already have a website? `/arcvance-seo`, `/arcvance-aeo` and `/arcvance-geo` check it on their own: see [SEO, AEO and GEO](#seo-aeo-and-geo).

## The flow

```mermaid
flowchart TD
  A["You: /arcvance your idea"] --> S["Setup, once per project"]
  S --> D["1. Discover: does it exist anywhere? top-rated product"]
  D --> R["2. Reverse: take apart the top-rated product (skipped if none)"]
  R --> M["3. Market: countries and revenue"]
  M --> V{"4. Ideas nobody has, and the verdict"}
  V -->|Build it| B["5. BRD, then the spec check"]
  V -->|Change it| W["You choose: the change, the original idea, or stop"]
  W --> B
  V -->|Do not build| X["Stop, or go on knowing the risk"]
  B --> T["6. Stack"]
  T --> Y["7. System design, with the data and API contract"]
  Y --> G["8. Design"]
  G --> K["9. Tickets, all at once"]
  K --> I["10. Implement, ticket by ticket"]
  I --> Q["Acceptance review and security check, each milestone"]
  Q --> Z["Working, tested code"]
```

Discover, reverse and market don't depend on each other, so they can run in any order. Discover and market can also run side by side. From the ideas phase on, each phase starts when the one before it is finished or skipped.

## Step by step

| # | Phase | What happens | Asks you questions | Agent |
|---|---|---|---|---|
| 0 | **Setup** | Checks your machine, then saves where tickets go and how to explain things | Yes | `setup` |
| 1 | **Discover** | Searches the world for the idea, in several languages and app stores: exists, partly, or not found. Names the top-rated product, then compares 5 to 8: journeys, rules, prices, complaints, gaps | | `discover` |
| 2 | **Reverse** | Takes apart the top-rated product (or a target you name) to learn how it really works, with evidence. Skipped automatically when nothing like it exists | | `reverse` |
| 3 | **Market** | Users, revenue, growth, leaders, payment habits and laws by country, and what is left per sale | | `market` |
| 4 | **Ideas** | Turns the gaps and complaints into ideas no studied product has, scored by value, effort and how hard to copy. You choose which go in. Then the verdict: build it, change it, don't, or not proven (the most you get until someone has committed to use it for real). **Don't build it** and **Change it** stop the run for your decision | Yes | `ideas` |
| 5 | **BRD** | Interviews you first, in rounds, with questions chosen for your kind of product and a recommended answer for each. Then writes the requirements, business rules, scope, risks, plan and a glossary | Yes | `brd` |
| 6 | **Stack** | First shows the expected usage: users at launch, after a year and at peak, load, data and the monthly cost. Then researches each layer on official pages and asks you to choose it, one question each: hosting, database, backend, frontend, sign-in, files and the rest the product needs, each with a recommended option, its version, cost and licence. Writes the result with a verification table of versions, licences and prices | Yes | `stack` |
| 7 | **System** | Fixes the data and API contract in one place (every table and field, every API operation, and every role against every action), then designs failures and security to last for years, with the monthly cost at launch, 10× and 100× | Yes | `system` |
| 8 | **Design** | Three themes with different colours, on your own first screen, to pick one. Then one screen at a time, on phone and computer, with the empty and error cases: you like it, the next one is drawn. The build is compared with exactly those | Yes | `design` |
| 9 | **Tickets** | Creates all tickets at once, with QA cases and connected areas | | `tickets` |
| 10 | **Implement** | Builds, reviews and tests every ticket, one after another, without asking between them | Once, where the code goes | `implement` and `review` |

### Extra skills you can call on their own

| Command | Use it to |
|---|---|
| `/arcvance-fix <bug>` | Fix a bug for good: it is made to fail on command, the cause is proven, and a test stays behind. Saying "it crashes when..." starts it too |
| `/grill <topic>` | Be interviewed about any plan or decision, in the chat, within seconds: why people would change what they do today, who has committed, then the plan itself. After the first round it says whether to go on or to prove it first. `/grill deep <topic>` looks up competitors, prices and laws first: slower, and it uses more tokens |
| `/questionnaire <topic>` | Turn a question you cannot answer into a document for a lawyer, tutor, client or developer |
| `/explain` | Say "that did not land": the last message is explained again in simple words with your project's terms |
| `/retro` | Review a run and get proposed fixes to the skills and checks, with evidence |
| `/arcvance-seo <website>` | See how well Google and Bing can find, read and rank a site, with a rating, a PDF report and prompts that fix it |
| `/arcvance-aeo <website>` | See whether a site is ready to be the direct answer, and which questions it does not answer |
| `/arcvance-geo <website>` | See whether ChatGPT, Claude, Gemini, Perplexity and Copilot can read, name and link a site, and who they name instead |
| `/arcvance-secure [repository]` | Find leaked keys and `.env` files in **every commit** on GitHub, not only in today's code. Then packages, risky code, GitHub settings, Docker and the live site. Can stop the next key before it is committed |
| `/arcvance-audit [folder]` | Rate a codebase, also one somebody else built: safety, tests, structure, packages, and what to repair first |
| `/arcvance-launch [website]` | Put a product online step by step, and hear "ready" or "not ready": with a backup and a way back that were really tried |
| `/arcvance-care [website]` | The monthly health check: certificate, domain, broken links, speed, old packages, backup and cost, compared with last month |
| `/arcvance-access <website>` | See whether everyone can use a site, with a keyboard, a screen reader or poor eyesight. Tried in a real browser |
| `/arcvance-quote <request>` | Turn a client's message or requirements into a quotation (PDF): scope, price, time and what is not included |
| `/arcvance-content` | Write the pages and answers a website is missing, using only your real facts |

### How the questions work

Arcvance interviews you instead of reading out a fixed list. For the requirements, stack and design phases the specialist builds a tree of decisions, looks up every fact it can find itself, and asks only the decisions that are yours, a few at a time, each with a recommended answer and the evidence behind it. Your answers open the next round. The questions depend on the product: a children's tutoring marketplace gets safeguarding, consent, vetting and commission questions, not a seat-booking script. Every question, the options, the recommendation and your answer are kept in the BRD. See `skills/arcvance/references/grilling.md` and `probes.md`.

- **Drafted first, never asked twice.** Before the first question it drafts every decision from what is already written, and asks only what no earlier file or answer settles.
- **Big decisions come with the full picture.** For money, taste, rules and anything hard to undo, each option says what it leads to later, when it fits best, and what backs it (a source, a real product, or "my judgement"). Small ones get a one-line reason.
- **You always know where you are**: each question opens with its place, such as `Stack · Database (2 of about 9)`, and each finished part is summed up in two lines.
- **You choose how big version one is.** "Smallest useful" is one journey, about 5 tickets. The state tool then refuses more than 8 must requirements or 6 tickets.
- **It thinks ahead.** Requirements and stack start with a short list of likely futures (a second branch, online payments, ten times the users), what it costs to keep each door open now, what it costs later without that, and a suggestion: build now, prepare now, just note it, or drop.

### When you don't know an answer

You are often not the one who decides: your client is. Every question has **Not sure, ask the client**, and you can skip any of them. Arcvance does not stop:

1. It carries on with the recommended default and marks it as an assumption, not a decision.
2. It puts the question in `documents/client-report.html` (and `.md`): plain words, the options, what was assumed, and what you have already decided. No e-mail addresses, models or file names are in it. Read it, then send it.
3. Your client ticks their answers, presses **Copy my answers** and sends the text back.
4. Paste it to `/arcvance`. It saves each reply, and if one differs from the assumption it shows which requirements, tickets and code it reaches, and redoes only those.

Permission to spend, publish, push, deploy or delete is never assumed: that always waits for your yes. Before a ticket that rests on an unconfirmed answer is built, you are told.

`documents/record.md` keeps everything: what you asked for, in your words, every question with its options and answer, what was assumed, what the client said, changes, reviews and each step, with who and when. It is written from the saved state after every change and is meant to be committed with the project.

### Fewer surprises later: guards against rework

Most rework starts with a gap caught too late. Five guards catch it early:

- **A conflict is caught when it happens.** Every answer is checked against every earlier answer, in every phase. If answer 15 undoes answer 1, the questions stop, both are quoted back word for word, and you choose: keep the earlier one, switch to the new one, or change both. The record keeps both wordings and what you chose, and anything already written from the old answer is rechecked.
- **Spec check** (after the requirements): an independent agent reads every requirement back as a "a user can..." story with a pass rule, and flags anything vague, missing or contradictory. The requirements are not finished until it is clear.
- **Data and API contract** (in the system design): every table and field, every API operation, and every role against every action, written once before the tickets. Tickets build against it; a change to it reopens the system design instead of drifting halfway.
- **You see it before it is built**: you pick one of three themes, then see one screen at a time; the next is drawn only after your yes. Each ticket names its screens, and it can't close until the running screen was put beside the approved one: words, colours, type and the main button by the tool, order and spacing by the reviewer. If a drawing changes after your yes, you are asked again.
- **Themes ready for production**: ten finished themes, each for a kind of product, with light and dark, one set of components and icons, and your brand colour put in without losing readability. The theme you approve is the file the product uses: `design/theme/globals.css` for Tailwind CSS 4 and shadcn/ui, and `tokens.json` for other apps.
- **Acceptance review and security check** (after each milestone and before the build is finished): one agent tries every story in the running product and lists exactly what is missing; another tries every role against every action and the basics (sign-in, secrets, input). The build is not finished while any result is not a clear pass, a must requirement has no result, or a must ticket is not built. Should and could tickets can be left for later only when you say so. A check that fails after its ticket was closed opens the ticket again.
- **Lessons learned**: `/retro` saves what went wrong to `.arcvance/lessons.md`, and every later interview in the project reads it, so the next one asks the right question early.

### Who answers, and the 15-answer review

- **Only the owner answers.** The idea belongs to the person signed in when it started (their git `user.email`). Anyone else can read the files and the status, but `arc.mjs` refuses their answers, approvals, skips and changes. The owner can hand it over with `owner <email>`. This stops mistakes, not attackers: git settings are not a password.
- **Every 15 answers, you confirm.** Questions stop, the answers you chose or typed are shown back with any conflicts found, and you confirm or change them. The next questions start right after.
- **Your answers are checked, not just stored.** An answer that clashes with a law, a price, the numbers or an earlier answer is pointed out with the evidence and a suggested fix. You keep the last word.
- **Nothing is asked twice and nothing is redone.** A question already answered is refused, and a finished phase is only reopened for what a change breaks.

### Runs on its own

Arc Pilot asks the state tool `next` what to do, works it out from what is saved, and does it: runs the next phase, asks the open questions, holds the 15-answer review. It does not ask "shall I go on?" between phases, question rounds or tickets. A Stop hook keeps it going: if Claude is about to end its turn while the next step needs nobody, it is sent back to work. It stops when you say stop, when a question or the 15-answer review waits for you, when every ticket left needs something only you have (it says exactly what), when everything is built, or when nothing has changed since the last nudge, so it cannot loop. Ask Claude something else in the same session and it just answers: only a turn that ran Arcvance is kept going. Want to approve each phase yourself? `/arcvance config approvals ask`. The trail of what happened (`activity.jsonl`) stays on your machine, out of git.

### Which model does what

Arcvance picks the model for each job, so you pay for deep thinking only where a mistake is expensive.

| Work | Model | Why |
|---|---|---|
| Discover, reverse engineering, market research | Sonnet | Reading and summarising many pages: fast and cheap is enough |
| Ideas and verdict, requirements interview, tech stack, system design, design, tickets | Opus | A wrong decision here costs every later step |
| Building a ticket, and reviewing a routine one | Sonnet | The ticket says exactly what to build; the reviewer is always a separate agent |
| Reviewing a risky ticket | Opus | Chosen automatically for security, money, data changes, concurrency, personal data or size L |
| Building a big risky ticket, or one that failed before | Opus | Rework costs more than the stronger model |

A small feature of an existing product, with 8 must requirements or fewer, stays light: Sonnet writes 1 to 4 short tickets, one developer builds them together, and one reviewer checks them.

A ticket that fails review twice on Sonnet is rebuilt on Opus. `ARC ticket <id> doing` and `ARC next` say which model and why. To force one, put `model: opus` in a ticket's header. No Opus on your plan? `/arcvance config modelThink sonnet` moves all of it to Sonnet, the checks and `/grill` included. The three settings, `modelResearch`, `modelThink` and `modelBuild`, are personal: each teammate sets their own.

### Kept light

Every step pays again for everything read before it, so the skills read and say less:

- Each agent has an effort limit and only the tools its job needs.
- `ARC brief <ticket>` gives a developer the ticket, its requirements and the stack in one read, instead of every plan file.
- Finishing a step prints the next one, and calls that don't depend on each other go out together.
- With "Smallest useful", plans have a length limit too.

### Ask why: from any line of code back to the evidence

Every phase writes a link: a commit starts with its ticket (`T5`), a ticket lists the requirements it covers, a requirement names the question or idea it came from, and every saved question keeps the evidence it was asked with. So you can ask:

```
/arcvance why src/pay.js:42
src/pay.js:42
└ commit d4b7d78 "T5 [Payments] Parent pays for a lesson" (2026-12-16, asha)
  └ ticket 5 [Payments] Parent pays for a lesson [done]
    └ F4 Parent pays by card before a lesson is confirmed  (must)
      └ answer 7 (brd, asha@…, 2026-12-16): Who pays for lessons? => Parents
        └ evidence: Parents pay for most lessons [fact: <source>, <date read>]
```

And forwards, before you change your mind:

```
/arcvance what if I change answer 7?
answer 7 (brd): Who pays for lessons? => Parents
requirements: F4, R2
tickets: 5 [Payments] Parent pays for a lesson [done]; 7 [Refunds] ...
code: src/pay.js (T5), src/refund.js (T7)
```

`why` takes a file, a file and line, a ticket, a requirement (`F3`, `R1`), a question id or an idea. `impact` takes an answer number, a question id, an idea or a requirement. Neither changes anything.

### New product or a feature in your codebase

The first question is what you are building. Arc Pilot looks at the folder first (its `doctor` check): an empty folder suggests a **new product** (the whole flow). Existing code (`package.json`, `go.mod`, `pyproject.toml`, `Cargo.toml`, `pom.xml`, `Gemfile`, `composer.json`, `*.csproj` and more) suggests a **feature**: the market and ideas phases are skipped, because the product is already decided. A **project for a client or your own team** skips only the market (there is none to size) and keeps a short ideas phase. Switch any time with `track product`, `track client` or `track feature`.

### Inside the tickets phase

Every ticket has the same format:

- a clear title, such as `[Booking] Customer can hold a free seat for 8 minutes`
- why, what, and a "done when" checklist
- connected areas: what it touches and what could break
- how to build it
- QA testing: normal, failure, edge and regression cases
- what is not included

The state tool refuses weak tickets: a badly formed title, missing QA cases, or a "must" requirement that no ticket covers. It also refuses an incomplete BRD, a stack without a verification table, a QA pass with no evidence of what was run, and a finished ticket without the reviewer's verdict, which is written into the ticket. A manual check nobody can run yet, such as one on a real phone, can be deferred: the tickets after it go ahead, and the check is listed for a person before real users. After you approve them, they can be sent to Jira, GitHub, Linear or another tracker in one run. It asks before sending.

### Inside the implement phase

```mermaid
flowchart LR
  P["Pick the next ready ticket"] --> C["Developer agent: tests, then code"]
  C --> W["Reviewer agent: checks code, runs QA"]
  W -->|Needs fixes| C
  W -->|Pass| Q{"All QA cases passed?"}
  Q -->|A person must check| H["You try it and report"]
  H --> Q
  Q -->|Yes| F["Ticket done"]
  F --> P
```

- A ticket can't start before the ones it waits for.
- A ticket can't close before its review and all its QA cases pass.
- After three rounds of fixes without a pass, it explains what is stuck and goes on with the next ready ticket.
- Nothing waits for a deploy: the first ticket runs on your computer, and going online is its own ticket.
- It commits only if you allowed it. Pushing and deploying always need a separate yes.

## SEO, AEO and GEO

Three skills for a website that exists, a site running on your computer, or a draft in Markdown or HTML.

| | Stands for | In one sentence | Won when |
|---|---|---|---|
| **SEO** | Search engine optimisation | Be found | your page is in the results |
| **AEO** | Answer engine optimisation | Be the answer | your sentence is read out or shown on top |
| **GEO** | Generative engine optimisation | Be named | an AI assistant recommends you and links to you |

They build on each other. A page a search engine cannot read is not quoted by an assistant either, so start with SEO.

```
/arcvance-geo https://example.com
```

Each skill:

1. **Reads the site** the way a crawler does, up to 20 pages, following `robots.txt`.
2. **Rates it from 0 to 100.** 70% comes from 34 or 35 fixed tests, the same every time. 30% is the agent's reading of your content, and every quote it uses is checked against the page.
3. **Checks each assistant**: may ChatGPT, Claude, Gemini, Perplexity, Copilot and Google's AI answers read the site? Then it asks them what your customers would ask, and counts who names you and who is linked instead.
4. **Writes a PDF report**: what matters most, the rating by area, content feedback with better wording, questions people ask and the answers you miss, every test with its source, and page by page.
5. **Gives you the prompts**: `fix-prompts.md` holds one ready prompt per problem, with the pages, the rule and how to know it is done. In the site's own project it can make the fixes for you, one at a time.
6. **Compares** with your last report, so you see what a fix changed.

**How the assistants are asked.** Claude answers through your own Claude Code. For ChatGPT, Gemini, Perplexity, Copilot and Google AI Mode you paste one ready message and paste the reply back. No API keys are needed. Claude Code tells Claude your account's e-mail, so an answer that names you counts only when a search found you.

**What it will not tell you.** No tool can promise a position, traffic or a place in an answer, and this one does not. It gives no points for `llms.txt`, special AI markup or cutting text into small pieces, because Google says they are not needed. It never invents a number, a customer or a review: what only you know is marked `[ADD: ...]`. Each test says whether it rests on official advice, a published study or common practice.

The PDF is made with Chrome, Edge, Brave or Chromium on your computer. Without one you get the same report as a web page to print. Everything is saved in `.arcvance/visibility/`.

## Check, launch and look after a product

Seven skills that work on any project, also one Arcvance did not build. Just ask ("is any key in our commits?", "are we ready to launch?") or type the command.

**`/arcvance-secure`: no key in any commit.** Deleting a key in a new commit does not remove it from the old one. So this reads every commit first: all branches, tags and pull requests on GitHub, and what is only on your computer. It looks for keys of about 25 services, passwords in the text, and `.env` and key files.

1. **An open key comes first.** You see what it is, where it is and where to cancel it. The value is never shown, saved or tried out.
2. **Then the rest:** packages with known holes, risky places in the code, GitHub workflows and settings, Docker, and whether the live site hands out `/.env` or `/.git`.
3. **You get** a rating, a PDF and one prompt per fix. The rating stays at 40 or below while a working key is open.
4. **The guard** (`guard on`) checks each commit on your computer and stops one that holds a key.

Rewriting the history, a force push and GitHub settings are never touched without your yes.

**The others**

| Skill | Measured by the script | Judged by the agent, or told by you |
|---|---|---|
| `/arcvance-audit` | tests, automation, long and copied code, swallowed errors, packages, settings | do the tests run, can one customer see another's data, does each part have one job |
| `/arcvance-launch` | https, broken links, errors, leftovers such as "Lorem ipsum", open private files | a real journey, a backup brought back, a way back, an alarm: each with a date and what was seen |
| `/arcvance-care` | the same site again next month, with the numbers of last time beside it | backup, alarm and cost |
| `/arcvance-access` | contrast, the Tab key through every page, 320 pixels width, names, labels, pictures (WCAG 2.2) | whether texts, order and error messages make sense |
| `/arcvance-quote` | the sums, and that every requirement has a price or is named as not included | the days for each part: best, likely and worst |
| `/arcvance-content` | every number and quotation in a text must come from your facts or your site | the writing, and what only you can answer: `[ADD: ...]` |

What could not be checked is always listed. A program finds perhaps half of the barriers for people with disabilities, and no check replaces a penetration test: the reports say so too. The browser checks need Chrome, Edge, Brave or Chromium. Reports are kept in `.arcvance/`, and git ignores them.

## How it works inside

```mermaid
flowchart LR
  U["You"] <--> C["Arc Pilot: arcvance"]
  C <--> ST[("Saved state in .arcvance")]
  C -->|starts| A["Specialist agent"]
  A -->|reads| SK["Phase skill and shared rules"]
  A -->|writes| F["Documents, reports, tickets, code"]
  A -->|summary and questions| C
  HK["Hook after each turn"] -->|token counts| ST
```

1. **Arc Pilot** is the only part you talk to. It reads the saved state, starts the next phase by itself, asks the questions and reports the results.
2. **A specialist agent** does each phase in its own space, so long research stays out of your conversation. It returns a short summary.
3. **The state tool** (`arc.mjs`) saves progress and enforces the order, the approvals and the ticket rules. **The report tool** (`report.mjs`) draws the charts from checked data.
4. **A hook** records the tokens each phase used.

### Skills and agents

| Phase | Skill | Agent |
|---|---|---|
| Arc Pilot | `arcvance` | Runs all the agents below and talks to you |
| Setup | `arc-setup` | `setup`, checks the machine and the tracker |
| Discover | `arc-discover` | `discover`, a product researcher |
| Reverse | `arc-reverse` | `reverse`, a reverse engineer |
| Market | `arc-market` | `market`, a market analyst |
| Ideas | `arc-ideas` | `ideas`, an inventor and a sceptical investor |
| BRD | `arc-brd` | `brd`, a business analyst |
| Stack | `arc-stack` | `stack`, a tech lead |
| System | `arc-system` | `system`, a system architect |
| Design | `arc-design` | `design`, a product designer |
| Tickets | `arc-tickets` | `tickets`, a delivery planner |
| Implement | `arc-implement` | `implement`, a developer, and `review`, an independent reviewer |
| Spec check | `arc-spec` | `spec`, reads the requirements back as stories before anything is built |
| Acceptance review | `arc-accept` | `accept`, checks the running product story by story after each milestone |
| Security check | `arc-security` | `security`, tries every role against every action |
| Fix | `arcvance-fix` | `fix`, a patient debugger |
| Grill | `grill` | `grill`, an interviewer, for `/grill deep` only |
| Questionnaire | `questionnaire` | `questionnaire`, writes the document for someone else |
| Explain | `explain` | `explain`, says it again in plain words |
| Retro | `retro` | `retro`, proposes fixes to the skills and checks |
| SEO | `arcvance-seo` | `seo`, a search specialist who sorts official advice from folklore |
| AEO | `arcvance-aeo` | `aeo`, an editor who writes answers |
| GEO | `arcvance-geo` | `geo`, studies why assistants name one company and not another |

Every skill has its own agent, `.claude/agents/arcvance-<name>.md`, named `arcvance-<name>` in Claude Code.

The research agents (discover, reverse, market), the developer, the reviewer of routine tickets, setup, questionnaire, explain, fix, SEO, AEO and GEO use Sonnet to save cost. The deciding agents (ideas, brd, stack, system, design, tickets, the reviewer of risky tickets, grill, retro) and the checks (spec, accept, security) use Opus.

## Stop and resume

Stop at any moment: close the window, or run out of time or tokens. Later, run `/arcvance` in the same project folder. It shows what is done, asks any question you had not answered, and continues, even in the middle of a phase.

**A teammate can continue too.** Commit the `.arcvance` folder. They pull it and run `/arcvance`. Project decisions stay the same; their own explanation style is kept out of git. Only the idea's owner can answer and approve; a teammate who should take over needs the owner to run `owner <their email>` first.

> **Your name and e-mail are in these files.** `state.json` and `documents/record.md` say who asked, answered and approved, with the e-mail of your git identity. That is fine in a private repository. In a public one, add `.arcvance/` to `.gitignore`, or set a no-reply address first: `git config user.email "<id>+<name>@users.noreply.github.com"`. The client report never holds an e-mail address.

## What you can say

| Say | What happens |
|---|---|
| `/arcvance <idea>` | Starts a new idea |
| `/arcvance` | Continues where you stopped |
| `/arcvance what's next?` | Shows the status and the next step |
| `/arcvance my client answered: 3: Parents, 5: yes` | Saves the client's replies and redoes only what they change |
| `/arcvance reverse engineer <website or folder>` | Runs the reverse phase on that target |
| `/arcvance build ticket 3` | Builds that ticket. `next ticket` and `build all tickets` also work |
| `/arcvance how many tokens?` | Shows tokens by phase |
| `/arcvance update the BRD: <change>` | Reopens that phase and rechecks the later ones |
| `/arcvance stop` | Stops the run; everything is saved and `/arcvance` continues |
| `/arcvance explain things technically` | Changes a setting. The tracker and others work the same way |

## Files it creates

Everything is saved in your project:

```
.arcvance/
  config.json              project settings
  me.json                  your own explanation style and models, kept out of git
  lessons.md               what earlier ideas here learned too late, read by every interview
  usage/                   token counts by session
  visibility/<site>/       SEO, AEO and GEO reports, with the PDF and the prompts that fix it
  security/, checks/       security, audit, care, access and launch reports (git ignores them)
  quotes/, content/        quotations (git ignores them), your facts and drafts for the website
  facts.json               what you proved yourself: backup, alarm, monthly cost
  <idea>/activity.jsonl    who did what and when, kept out of git
  movie-reservation/       one folder for each idea
    state.json             progress, approvals, questions and answers
    documents/record.md    every intent, question, answer and step
    documents/client-report.html  what to send your client (and .md)
    01-discover.html       report with charts, for people
    01-discover.md         short version, for the later phases
    02-reverse-<target>.md
    03-market.html         report with charts, for people
    03-market.md           short version, for the later phases
    04-ideas.md            new ideas, ranked, and the verdict
    05-brd.md
    05-glossary.md         the product's own words, used by every later phase
    05-spec-check.md       every requirement as a story with a pass rule, and what was flagged
    adr/                   short records of hard-to-reverse decisions
    06-stack.md
    07-system.md           design, with the data and API contract and the permissions table
    08-design.md
    design/                design-options.pdf (pick a theme), design-S1.pdf (one screen), design-screens.pdf (all), the pages to click
                           through in screens/, theme/ for the code, and design-check.pdf (approved beside built)
    09-tickets.md          list, order and progress, updated automatically
    tickets/               one file for each ticket
    10-implement.md        build log
    11-acceptance.md       the running product checked story by story
    12-security.md         every role tried against every action
```

The HTML reports are single files that open in any browser and can be sent to anyone. Sourced numbers link to their source, estimates are striped, and missing data says "not found".

## Tokens

- When idle, only the short descriptions of Arc Pilot and the `arcvance-*` skills and the agents' names are loaded: about 1,000 tokens per session, counted from their length in December 2026.
- Each skill is opened only when its turn comes.
- Counts come from Claude Code's own session log after each turn. Sessions that never used Arcvance are not counted.
- After a long phase, run `/clear` and then `/arcvance`. Your saved progress stays.

## Limits

- Reverse engineering shows what reaches your device. What happens on a company's servers is marked as a guess.
- It does not get around logins, paywalls or licence checks, and does not copy other people's code or design.
- Reliable market numbers don't exist for every country. Missing ones are marked `not found`.
- The ideas and verdict are advice from public information, not financial or legal advice.
- It stops after building. Release, support and fixes after launch are not covered yet.

## Problems

| Problem | Try |
|---|---|
| `/arcvance` is not found | Check that `.claude/skills/arcvance/SKILL.md` is in the project you opened, then restart Claude Code there |
| It says the files are already there | A skill or agent of that name is your own. Rename it, or run again with `--force` |
| Discover or market finds little | Check that web search is available in Claude Code |
| Reverse engineering tools are missing | Run `npx rea-agents setup`, then restart Claude Code |
| A ticket won't close | Some QA cases have not passed. Ask `/arcvance` which ones |
| "the build is not finished" | It lists every ticket, story and check that is still open. Ask `/arcvance` to go on |
| It waits for a click at many steps | That is Claude Code asking for permission. Press Shift+Tab until it says auto mode, or pick "switch to auto mode" in the first permission question |
| It waits after a question you missed | On purpose: it never answers for you. Type your answer, or run `/arcvance`. To keep questions on screen, put `"askUserQuestionTimeout": "never"` in your own `~/.claude/settings.json` (a project's settings cannot set this) |
| It stopped at a usage limit or an error | Everything is saved. Run `/arcvance` when Claude works again |
| The run stops after every step, or `tokens` is empty | Claude Code was opened in a folder below the project. Open it in the folder that holds `.claude/` |
| "another Arcvance command is still saving" | Run it again. Commands take turns so none loses another's work |
| A state file "is not valid JSON" | Restore that file from git |

## Influences

The skills were shaped by reviewing widely used skill collections: Matt Pocock's skills, Superpowers, the Karpathy-derived coding guidelines, UI/UX Pro Max and REA. The ideas, and where each landed, are in [docs/knowledge.md](docs/knowledge.md). Please check each project's own licence before reusing its text.

## Development

```bash
npm run check              # tests, no dependencies to install
claude plugin validate .
node bin/arcvance.mjs --dir ../some-project   # install this copy into a project
```

```
.claude-plugin/   plugin details, used by the checks
bin/              the npx installer, which copies into a project's .claude/
scripts/          the version bump
agents/           one agent for each skill, plus the reviewer
hooks/            token counting and the resume reminder
skills/           Arc Pilot and the phase skills
tests/            automatic checks
```

To change how a phase works, edit its `SKILL.md`. To change what is enforced, edit `skills/arcvance/scripts/` and the tests.

### Versions

Every release raises the version, so installed copies update. `npm run bump` takes 0.1.0 to 0.1.1 for fixes and small changes; `npm run bump -- major` makes 1.0.0, the big launch. It writes both `package.json` and `.claude-plugin/plugin.json`.

### Publishing to npm

Push the release to `main` first and wait for CI: when every check passes, it tags the commit `v<version>` and makes the GitHub release from the changelog. Then `npm login` with an account in the `arcvance-technologies` npm organization, and `npm publish` from this folder. The tests run first, and `publishConfig` makes the scoped package public. The package holds the skills themselves (`.claude-plugin`, `agents`, `hooks`, `skills`, `bin`, this README and the LICENSE), so **everything in it is public**. `npm pack --dry-run` lists it. Raise the version before each publish; npm refuses one it already has.

## Contributing

Changes go through pull requests into `main`. Before you open one, run `npm run validate`: it runs the same checks as CI. See [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems as described in [SECURITY.md](SECURITY.md). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE) © 2026 Arcvance Technologies ([arcvance-technologies](https://github.com/Arcvance-Technologies))
