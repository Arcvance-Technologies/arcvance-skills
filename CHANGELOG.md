# Changelog

All notable changes to `@arcvance-technologies/skills` are listed here. The project follows [Semantic Versioning](https://semver.org).

## [Unreleased]

### Changed
- The old website in `site/` is removed. The website now lives in its own repository and is served at https://skills.arcvance.in.
- The npm package is renamed from `arcvance` to `@arcvance-technologies/skills`, under the Arcvance Technologies npm organization. Install with `npx @arcvance-technologies/skills@latest`.
- Released under the MIT License.
- Package and plugin details now name Arcvance Technologies as the author, with homepage, repository and issue links.
- The homepage is now the website, https://skills.arcvance.in.

### Added
- `npm run validate` runs every check a pull request must pass: files, frontmatter, hooks, links, the npm package contents, the tests and `claude plugin validate`.
- CI on pull requests into `main` runs `npm run validate` on Node.js 18, 22 and 24. A pull request template and CODEOWNERS file.
- `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `.gitignore` and `.editorconfig`.

## [0.1.0]

### Added
- First release: the `/arcvance` conductor, the phase skills and agents, and the `npx` installer.
