# Arcvance skills

Say what you want to build in one sentence, in English, Hindi, Gujarati or another language. Arcvance studies the best products, checks the market, tells you honestly whether it is worth doing, writes the BRD, designs the system, cuts the tickets and builds them.

You need one command:

```
/arcvance movie reservation
```

It asks before each phase, saves everything, and continues where you stopped, even days later. If `/arcvance` is not found, use the full name, `/arcvance:arcvance`.

## Install

```bash
claude plugin marketplace add /path/to/arcvance-skills
claude plugin install arcvance@arcvance
```

Restart Claude Code afterwards. Needs Node.js. Web search is needed for research. [REA](https://rea.tools) (`npx rea-agents setup`) is needed for deep reverse engineering.

## Skills

| Skill | What it does | Writes |
|---|---|---|
| `arcvance` | The conductor. Knows what is done and what comes next | `state.json` |
| `arc-setup` | Language, tracker, document language. Once per project | `config.json` |
| `arc-discover` | Top apps compared, and extra features they all miss | `01-discover.html` with charts, `.md` |
| `arc-reverse` | How a website, app or folder works, with evidence | `02-reverse-<target>.md` |
| `arc-market` | Use, revenue and rules by country | `03-market.html` with charts, `.md` |
| `arc-verdict` | Build it, change it, don't build it, or not proven | `04-verdict.md` |
| `arc-brd` | Questions, then the requirements document | `05-brd.md` |
| `arc-stack` | Tech stack, official libraries only | `06-stack.md` |
| `arc-system` | Architecture made to last, with cost at three sizes | `07-system.md` |
| `arc-design` | Screens, states and look | `08-design.md` |
| `arc-tickets` | All tickets at once, each with a clear title, connected areas and QA cases. Local files, Jira, GitHub, Linear or others | `tickets/`, `09-tickets.md` |
| `arc-implement` | Code, ticket by ticket, tested and reviewed | your code, `10-implement.md` |

Files are saved in your project under `.arcvance/<idea>/`.

## Agents

Each phase is done by its own specialist, started by the conductor: `discover` (product researcher), `reverse` (reverse engineer), `market` (market analyst), `verdict` (sceptical investor), `brd` (business analyst), `stack` (tech lead), `system` (architect), `design` (designer), `tickets` (delivery planner), `implement` (developer) and `review` (independent reviewer, who can't edit files). Setup needs none, as it is only a few questions. The three research agents run on Sonnet to save cost; the others use your session's model.

## Build tickets

Ask `/arcvance build ticket 3`, or run `/arcvance:arc-implement 3`, `next` or `all`. A ticket can't start before the ones it waits for, and can't be marked done before a review and before every QA case has passed.

## Stop and resume

Stop at any moment: close the window, run out of time or tokens. Later, run `/arcvance` in the same project folder. It reads the saved state and continues, including a phase that was half finished and a question you had not answered.

A teammate can resume too. Commit the `.arcvance` folder, they pull it and run `/arcvance`. They are asked only for their own language, which stays on their computer.

## Tokens

- When idle, only the conductor's short description and the agents' names are loaded: about 340 tokens per session, measured in December 2026. Everything else is opened when its turn comes.
- Research runs in a separate worker, so long pages stay out of your conversation.
- Ask "how many tokens?" to see the count for each phase. A hook measures it from Claude Code's own session log, after each turn. Work in sessions that never used Arcvance is not counted.

## Limits

- Reverse engineering shows what reaches your device. What happens on a company's servers is marked as a guess.
- Arcvance does not bypass logins, paywalls or licence checks, and does not copy other people's code or design.
- The market phase marks missing numbers as `not found`. The verdict is advice, not financial or legal advice.

## Development

```bash
npm run check              # tests, no dependencies
claude plugin validate .
claude --plugin-dir .      # try it without installing
```
