# Contributing to Arcvance skills

Thanks for helping improve Arcvance skills, maintained by [Arcvance Technologies](https://github.com/Arcvance-Technologies).

## Set up

You need Node.js 18 or newer and [Claude Code](https://code.claude.com/docs). There are no dependencies to install.

```bash
git clone https://github.com/Arcvance-Technologies/skills.git
cd skills
npm run validate           # run every check that CI runs
cd ../some-project && npx skills@latest add ../skills   # install your copy into a project to try it
```

## Checks

`npm run validate` runs the same checks as CI, so a pull request that passes it on your machine should pass CI too. It checks:

- the JSON files parse, and the versions in `package.json` and `.claude-plugin/plugin.json` match
- every skill and agent has a name and description that match its file
- `skills/` is exactly what `src/` makes, and every skill in it works when it is copied alone
- every hook points to a script that exists, and every `.mjs` file compiles
- links between Markdown files resolve
- all tests in `tests/` pass
- `claude plugin validate .`, when Claude Code is installed (CI always runs it)

`npm run check` runs only the tests, which is quicker while you work.

## Making a change

`main` is protected: nobody pushes to it directly except the maintainer. Every change goes through a pull request.

1. Create a branch from `main` (or fork the repository).
2. Make the change. To change how a phase works, edit its `src/skills/<phase>/SKILL.md`. To change what is enforced, edit `src/skills/arcvance/scripts/` and add or update a test in `tests/`.
3. Run `npm run build`, which makes `skills/` from `src/`, and commit both. Never edit `skills/` by hand. Then run `npm run validate`. It must pass.
4. Add a line under **Unreleased** in [CHANGELOG.md](CHANGELOG.md).
5. Open a pull request into `main` that says what changed and why.
6. CI runs `npm run validate` on Node.js 18, 22 and 24, plus `claude plugin validate .`. The pull request can be merged only when the **CI passed** check is green and the maintainer has approved it.

Keep commits focused, and write messages in the imperative ("Add market sizing check", not "Added ...").

## Releases

Maintainers only. Raise the version with `npm run bump` (patch), `npm run bump -- minor` or `npm run bump -- major`, move the **Unreleased** notes under the new version and push to `main`. CI runs every check again there; when they pass it tags the commit `v<version>` and makes the GitHub release from the changelog. The push itself is what publishes: `npx skills add` reads `main`.

## Reporting problems

Open an issue with the command you ran, what you expected and what happened. For security problems, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
