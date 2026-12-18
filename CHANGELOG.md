# Changelog

All notable changes to `@arcvance-technologies/skills` are listed here. The project follows [Semantic Versioning](https://semver.org).

## [Unreleased]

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
