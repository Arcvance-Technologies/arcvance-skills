# Contributing to Arcvance skills

Thanks for helping improve Arcvance skills, maintained by [Arcvance Technologies](https://github.com/Arcvance-Technologies).

## Set up

You need Node.js 18 or newer and [Claude Code](https://code.claude.com/docs). There are no dependencies to install.

```bash
git clone https://github.com/Arcvance-Technologies/arcvance-skills.git
cd arcvance-skills
npm run check              # run the tests
claude plugin validate .   # check the plugin files
claude --plugin-dir .      # try your changes without installing
```

## Making a change

1. Create a branch from `main`.
2. Make the change. To change how a phase works, edit its `skills/<phase>/SKILL.md`. To change what is enforced, edit `skills/arcvance/scripts/` and add or update a test in `tests/`.
3. Run `npm run check` and `claude plugin validate .`. Both must pass.
4. Add a line under **Unreleased** in [CHANGELOG.md](CHANGELOG.md).
5. Open a pull request that says what changed and why.

Keep commits focused, and write messages in the imperative ("Add market sizing check", not "Added ...").

## Releases

Maintainers only. Raise the version with `npm run bump` (patch), `npm run bump -- minor` or `npm run bump -- major`, move the **Unreleased** notes under the new version, then `npm publish`.

## Reporting problems

Open an issue with the command you ran, what you expected and what happened. For security problems, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
