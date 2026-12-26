# Changelog

All notable changes to Arcvance Skills are listed here. The project follows [Semantic Versioning](https://semver.org).

## [Unreleased]

## [1.1.0] - 2026-12-26

### Added
- **`deep` for SEO, AEO and GEO.** `/arcvance-seo https://example.com deep` lets Opus judge the content instead of Sonnet, for client reports and important pages. The fixed tests, 70% of the rating, do not change.

### Fixed
- SEO, AEO and GEO reports could say that an example or a source was missing when it was on the page: the agent did not get the text under pictures, picture descriptions or links. Now it does.

## [1.0.0] - 2026-12-26

The first stable release, with a shorter way to install.

### Added
- **`npx skills@latest add arcvance/skills`.** Shows all 16 skills in four groups: Build A Product, Check And Launch, Everyday Tools and Get Found. Pick only SEO, AEO and GEO, or everything. Each skill now brings its own scripts, guides and agents, so it works alone; `arcvance` holds all its phases.

### Changed
- The source is in `src/`; `skills/` is made from it with `npm run build`.

### Removed
- The npm package `@arcvance-technologies/skills` and its installer. The README says how to change over; your `.arcvance` folder stays.

### Fixed
- `npx skills add` left out `/arcvance` and `/arcvance-aeo`, because their descriptions were not valid YAML.
- In a project opened through a linked folder, an unanswered question was not noticed, so a decision could be saved without you.

## [0.1.5] - 2026-12-22

A security check of every commit, six skills for existing projects, three for being found, one for bugs, a faster `/grill`, and fixes from a full review of 0.1.4. **If you are building with 0.1.4, update:** a build could be called finished when it was not.

### Added
- **See the design before it is built, and get exactly that.** The design step draws your first screen in three themes with different colours, and you pick one. Then it shows one screen at a time, on phone and computer, with the empty and error cases. You like it, it draws the next; you don't, it changes this one. At the end all of them are in one PDF. Tickets name their screens; one can't close until the built screen was compared with the approved one, and at the end `design-check.pdf` shows them side by side.
- **Ten themes ready for production.** Business software, finance, health, local services, shops, hotels, all-day tools, learning, public services and sport. Each has light and dark, type, corners and sizes, one set of components (the parts of shadcn/ui) and Lucide icons. Your brand colour goes in and stays readable: every pair of colours is calculated to at least 4.5 to 1. The approved theme comes out as `globals.css` for Tailwind CSS 4 and shadcn/ui, and as `tokens.json`.
- **Choose your skills.** `npx @arcvance-technologies/skills@latest` now asks: everything, or mark the ones you want. `add seo geo`, `remove fix` and `list` do it by name, and `update` keeps your choice. Each skill brings only its own files; the hooks come only with Arc Pilot.
- **`/arcvance-secure`** reads every commit on GitHub (all branches, tags and pull requests) for leaked keys and `.env` files, then packages, risky code, GitHub settings, Docker and the live site. It says where to cancel each key and never shows a value. `guard on` stops a commit that holds one.
- **`/arcvance-audit`** rates any codebase, also one somebody else built: safety, tests, structure, packages, and where to start.
- **`/arcvance-launch`** helps to put a product online and says ready or not. A backup, a way back and an alarm count only with a date and what was seen.
- **`/arcvance-care`** is the monthly health check of a live product, compared with last time.
- **`/arcvance-access`** tries a site in a real browser for people who use a keyboard, a screen reader or a small screen (WCAG 2.2).
- **`/arcvance-quote`** turns requirements into a quotation. Every requirement has a price or is named as not included, and your own days and day price stay out of it.
- **`/arcvance-content`** writes missing pages from your real facts, and refuses a number or quotation that nobody gave.
- **`/arcvance-seo`, `/arcvance-aeo` and `/arcvance-geo`.** Each one rates a website, a site on your computer or a draft from 0 to 100, gives feedback on the content with better wording, and writes a PDF report and a ready prompt for every fix. They also start when you ask, for example "check my SEO".
- They check whether ChatGPT, Claude, Gemini, Perplexity, Copilot and Google's AI answers may read the site, ask the assistants what customers would ask, and count who is named and linked. Claude is asked through Claude Code; the others by pasting one message. No API keys are needed.
- Each test names its source and how sure it is. Quotes are checked against the page, numbers the site does not have are refused, and each report is compared with the last one.
- **`/arcvance-fix`** fixes a bug for good: it makes the bug happen on command, proves the cause, fixes it where it starts and leaves a test. A bug it cannot reproduce is reported as such, never as fixed.
- **Choose how big version one is.** With "Smallest useful" the state tool refuses more than 8 must requirements and 6 tickets, so a small idea stays small.
- **Why would people change?** `/grill`, the verdict and the requirements now ask what people do today (WhatsApp, a call, paper) and why each side, the end customer too, would leave it for your product.
- **A promise, not a compliment.** The verdict is at most "Not proven" until someone has committed to use the product for real, and before the first ticket Arc Pilot suggests finding one or two such users and writes the message to send them. You can still build at once. `/grill` says after the first round whether to go on or to prove it first, and ends with what to settle before building and what can wait until launch.

### Changed
- **SEO, AEO and GEO judge real websites fairly.** Tried on nine public sites and corrected: a firewall's "are you human?" page is never rated as yours, pages built by JavaScript are read in a browser as Google does, and a site that is empty without JavaScript is held at 40 for GEO, because most AI crawlers do not run it. A missing link is reported only when the whole site was read, "sign in first" is not a broken page, text sitemaps and visible dates count, and headings that ask nothing are no longer questions.
- **`/grill` is quick and goes to the end.** The first questions come in the chat within seconds, without an agent or web search. It then walks from today to your goal and asks wherever it would have to guess. `/grill deep` looks up facts first, as before.
- **Every skill uses less.** Agents have an effort limit and only the tools they need. A developer reads one brief instead of every plan file. The shared guide to asking is half as long. Arc Pilot sends far fewer messages per ticket, and question rounds are saved from a file.
- **Small features stay small.** A feature with 8 must requirements or fewer now gets 1 to 4 short tickets, each something people can use, written by the faster model. Before, it also got a ticket that only recorded today's behaviour and a separate QA ticket.
- **Small features are built in one go.** One developer builds all their tickets and one reviewer checks them, with the same QA cases and proof, instead of a new pair for every ticket.
- **Old weaknesses are told apart.** The security check of a new feature still fails on anything the feature adds or makes worse. What was already there is read out to you at the end, and you decide.
- **No question twice.** The code folder and the commit choice are not asked again when they are already saved.
- **Sonnet builds, Opus reviews what is risky.** Before, a word like "price" was enough to build a ticket on Opus. Now Opus reviews risky tickets, and builds only big risky ones or one that failed before.

### Fixed
- **Arc Pilot never answers for you.** When nobody answers a question for a while, Claude Code can close it and tell Claude to use its best judgment. Now nothing is saved, approved or started until you reply, and the run is not pushed on meanwhile.
- **Fewer stops.** Arc Pilot's own state command no longer needs a permission click in a turn you start with `/arcvance`. The installer and the first run say how to switch to auto mode for the rest.
- **No more "Stop hook reported a problem".** The hook waits while an agent works in the background, and its reminder is no longer shown as an error (needs Claude Code 2.1.163 or newer).
- **Only a clear pass finishes a build.** `done implement` caught the exact words `partial`, `missing` and `fail`, and let anything else through ("FAILED", "fail: refund made", "not tested"). Now every result must be a known word, every must requirement needs its own result, and every story counts, not only the first one of a requirement.
- **A build with tickets left is not finished.** Must tickets have to be built. Should and could tickets can be left only when the owner agrees (`--leave`). A QA case that fails after its ticket was closed opens the ticket, and the build, again.
- **Must requirements are always found**, also in bold, with an escaped `|`, or with other columns. Every check now reads tables with the same code.
- **Nothing is lost when two agents save at the same moment.** Commands that change the state take turns.
- **A deploy or an account no longer blocks the whole build.** The first ticket runs on your computer, and going online is its own ticket. When only you can unblock the build, `next` says exactly what is needed (`ticket <id> blocked --needs "<what>"`).
- **The Stop hook leaves other questions alone.** Only a turn that ran Arcvance is kept going.
- **A "Change it" verdict asks you first**: take the change, keep the original idea, or stop. Before, it went straight on.
- `config modelThink` now reaches the spec, acceptance and security checks, `/grill` and `/retro`.
- Agents find their files when Claude Code is opened in a folder below the project, and `status` says that hooks do not run there.
- `impact` finds the code from any folder. "t3 instance" in a commit message is no longer read as ticket 3. The same question cannot be asked twice in one round.
- The installer checks `settings.json` before it copies anything, and an interrupted install can simply be run again.
- `update` and `uninstall` keep files you had edited in `.claude/arcvance-backup/`, and leave a hook of yours alone even when it sits beside ours.

### Security
- The installer no longer follows paths outside `.claude/skills` and `.claude/agents` in a project's file list, or links that lead out of the project. A tampered list could delete other files on `update` or `uninstall`.

### Changed
- The Hindi and Gujarati texts of the client report and the charts are removed: Arcvance is in English.
- The README says that your name and e-mail are saved in `.arcvance/`, and what to do in a public repository.
- CI also runs on `main`, and tags and releases each new version there.

## [0.1.4] - 2026-12-21

### Changed
- Docs: removed the link to the website's private repository, replaced an example that named a real organisation as its source, and corrected old command names in `docs/knowledge.md`.

## [0.1.3] - 2026-12-18

Improvements from a test run on two projects (a salon system and an event system), where every question was answered with the recommended option.

### Changed
- **The conductor is now called Arc Pilot**, in the skills, the agents, the state tool's messages, the README and the overview page. The command stays `/arcvance`. Token counts saved under the old name show as `arc-pilot`.
- **The same questions, in the same words, every time.** Setup, the track, where the code goes, committing, the 15-answer review and approving a phase now come from one file, `references/standard-questions.md`, so two projects never word them differently.
- **Rounds of any size.** `ask` takes a whole round and prints which questions go in each question screen (four at most). Answers are saved one screen at a time; a reply given in the wrong order is refused, and a typed reply is pointed out so it can be checked. A question with more than four options is refused, and the ideas selection is split over two cards.
- **The review comes after exactly 15 answers**, even in the middle of a round, lists each answer with its question instead of an id, and is written into the record with what the owner chose.
- **Setup answers are in the record.** A second idea in the same project says it reuses the setup instead of asking again, and a setup in a folder above the repository is no longer borrowed, unless that repository is the code folder chosen for it.
- **A third track for a client or your own team**: the market is skipped and the ideas phase asks only about money and months.
- A phase that has not started cannot ask questions.
- Finishing a phase says the next one in plain words, and the ideas verdict in a sentence, not a bare label.
- Discover gives the top-rated product's own website, not its app-store page; reverse skips a product that is only in the stores. Market searches in local languages and marks every number as sourced or estimate.
- **A conflict between answers is caught when it happens.** Every answer is checked against every earlier one, in every phase (`answer` prints the earlier answers on the same subject). When one undoes another, `conflict <new> <earlier> "<why>"` stops all questions and prints both questions and answers word for word with three choices: keep the earlier, switch to the new, or change both. `resolve` saves the choice, keeps the old wording, and names what was already written from it. Conflicts are listed in the record.
- **New spec check** (`arc-spec`, agent `spec`): every requirement read back as a story with a pass rule, and anything vague, missing or contradictory flagged. `done brd` needs `05-spec-check.md` with `Result: clear` and a story for every must requirement.
- **Data and API contract** in the system design: `done system` needs `## Data model`, `## API` and `## Permissions` (every role against every action), written as `arc-system/references/contract.md` says. Tickets build against it; a change reopens the system design.
- **New acceptance review** (`arc-accept`) **and security check** (`arc-security`), after each milestone and before the build is finished. `done implement` needs `11-acceptance.md` with every must requirement checked and none missing or partial, and `12-security.md` with no failed row.
- **Lessons learned**: `/retro` appends evidence-backed lessons to `.arcvance/lessons.md`, and every interview reads it while drafting.
- **Interviews drafted first, never asked twice.** Every phase drafts its decisions from what is already written, marks each stated, inferred, assumed or open, and asks only what no earlier file or answer settles. The system phase no longer asks again about users, futures or data location.
- **Big decisions come with the full picture**: each option says what it leads to later, when it fits best and what backs it, after looking at three real examples. Small decisions get a one-line reason. Every question opens with its place (`Stack · Database (2 of about 9)`), and each finished part is summed up.
- **A future sweep** opens the requirements (product futures, now the BRD's section 15) and the stack (technical futures): how likely each is, what it costs to prepare now and to add later, and a suggestion.
- The stack questions, what each layer covers and what a good pick weighs are in `arc-stack/references/layers.md`. Design shows visual questions on an option page. Discover names the substitutes people use today and what its findings mean for later phases. Tickets say how to settle each small job, tidy code first, and pin existing behaviour with tests before changing it. Building reports a check with no command as skipped, never passed.
- **The stack phase asks you to choose the stack itself**: one question per layer the product needs (hosting, database, backend, frontend, data access, sign-in, files, jobs, messages, payments, backups), each with a recommended option and its version, cost and licence from official pages. It no longer asks what the team knows, and it reads budget, data location, licences and lifetime from earlier answers instead of asking again.
- Stack verification covers Docker image tags and database and server versions, not only code packages.
- Design describes each prototype direction in words (and screenshots when a browser is available), for an owner who cannot open the file.
- A finished ticket needs the reviewer's verdict, written into the ticket. A manual check that needs a real device can be deferred, so later tickets go ahead; finishing the build lists every deferred check.

## [0.1.2] - 2026-12-18

### Changed
- **Installs into your project, not your computer.** `npx @arcvance-technologies/skills@latest` now copies the skills to `.claude/skills/<name>/SKILL.md`, the agents to `.claude/agents/arcvance-<name>.md` and the hooks to `.claude/settings.json` in the project you run it in. Every file is in your codebase, can be edited, and can be committed for your team.
- Commands lose the plugin prefix: `/grill`, `/questionnaire`, `/explain` and `/retro`. `/arcvance` is unchanged.
- Agents are named `arcvance-<name>`, so they do not clash with a project's own.
- Update and uninstall touch only the files listed in `.claude/arcvance-skills.json` and their own hooks; your settings and other skills stay. A skill or agent of the same name that did not come from here is not overwritten unless you pass `--force`.
- `--dir <folder>` installs into another project. `--repo` is removed.
- The plugin installed for the whole computer by 0.1.1 and before is removed on install.

## [0.1.1] - 2026-12-18

### Changed
- **Runs without stopping.** The conductor goes from phase to phase, question round to question round and ticket to ticket without asking "shall I go on?". It pauses only for your answers, your confirmation every 15 answers, a "Don't build it" verdict, and anything that leaves your computer, costs money or deletes. Say stop at any time; `/arcvance` continues. `/arcvance config approvals ask` brings back an approval after each phase.
- A Stop hook keeps the conductor going while the next step needs nobody, and lets it stop when you say stop, a question or the 15-answer review waits, the work is finished, or nothing changed since the last nudge.
- Building tickets goes straight through, one after another; step by step is available on request.
- The plugin is renamed `arcvance-skills`, so Claude Code lists the conductor as `/arcvance-skills:arcvance` instead of `/arcvance:arcvance`. Typing `/arcvance` still works. The installer removes the old `arcvance` plugin.
- English only: the language and document-language questions are removed from setup.
- The old website in `site/` is removed. The website now lives in its own repository and is served at https://skills.arcvance.in.
- The npm package is renamed from `arcvance` to `@arcvance-technologies/skills`, under the Arcvance Technologies npm organization. Install with `npx @arcvance-technologies/skills@latest`.
- Released under the MIT License.
- Package and plugin details now name Arcvance Technologies as the author, with homepage, repository and issue links.
- The homepage is now the website, https://skills.arcvance.in.

### Added
- The stack phase starts with an **Expected usage** brief (users at launch, after a year and at peak; load, data, messages and monthly cost) before its technical questions. The state tool refuses a stack file without it.
- Every skill has its own agent: new `setup`, `grill`, `questionnaire`, `explain` and `retro` agents.
- `ARC stop` stops the run and keeps everything saved.
- `npm run validate` runs every check a pull request must pass: files, frontmatter, hooks, links, the npm package contents, the tests and `claude plugin validate`.
- CI on pull requests into `main` runs `npm run validate` on Node.js 18, 22 and 24. A pull request template and CODEOWNERS file.
- `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `.gitignore` and `.editorconfig`.

## [0.1.0]

### Added
- First release: the `/arcvance` conductor, the phase skills and agents, and the `npx` installer.
