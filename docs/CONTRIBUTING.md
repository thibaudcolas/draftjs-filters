# Contribution Guidelines

Thanks for considering contributing to this project.

We welcome all support, whether on bug reports, feature requests, code, design, reviews, tests, documentation, and more.

Please note that this project is released with a [Contributor Code of Conduct](CODE_OF_CONDUCT.md). By participating in this project you agree to abide by its terms.

## Development setup

### Prerequisites

- [Node.js](https://nodejs.org/) (version from `.nvmrc`)
- [nvm](https://github.com/nvm-sh/nvm)

### Install

```sh
# Clone the repository first.
nvm install
nvm use
npm install --global pnpm@12.18.0
pnpm install --frozen-lockfile
# Optional local commit hooks
pnpm hooks:install
```

## Working on the project

```sh
# Ensure the expected Node.js version.
nvm use

# Start the local demo site.
pnpm run start

# Lint all files.
pnpm run lint

# Format files with Prettier.
pnpm run format

# Run tests once.
pnpm run test

# Or run tests in watch mode.
pnpm run test:watch

# Open the coverage report.
pnpm run report:coverage

# See all available scripts.
pnpm run
```

## Editor tests

Run `pnpm test:ci` for Vite+ builds, TypeScript checks, Oxlint, Wagtail Stylelint, both Draft.js versions, and Chromium integration tests. Node 26 and pnpm 12 are development requirements. The demos still use React 16.14. Storybook 10 supports React 16 and reports an optional peer warning for Vite+ 1.

```sh
pnpm test:versions
pnpm test:properties
DRAFTJS_VERSION=0.10 pnpm test:properties
pnpm storybook
```

[Hegel](https://github.com/hegeldev/hegel) generates up to 100 examples per property and shrinks failures. Local counterexamples are cached under `.hegel/`. Vitest loads Draft.js 0.11.7 by default and 0.10.5 with `DRAFTJS_VERSION=0.10`. Both suites run in CI with 100% coverage thresholds.

The properties in `src/filters.property.test.ts` cover block and style allowlists, nested lists, word processor prefixes, Unicode offsets, link data, shared entities, atomic images, caret recovery and single-line paste. Browser tests compare the same HTML paste across the filtered, extended and unfiltered demos. Bombadil mixes HTML paste with keyboard and toolbar edits and checks the resulting block types, styles, depths and entities.

Rebuild the static stories after changes. The browser tests serve them on a temporary loopback port. [Bombadil](https://bombadil.bot) runs separately from CI in headless Chrome. The default exploration lasts 15 seconds. A violation fails the Vitest test and prints a trace path.

```sh
DRAFTJS_VERSION=0.10 pnpm test:stories
pnpm test:stories
pnpm test:bombadil
BOMBADIL_TIME=2m pnpm test:bombadil
pnpm exec bombadil browser inspect /path/to/trace.bin
BOMBADIL_TRACE=/path/to/trace.bin pnpm test:bombadil
```

## Pull requests

Before opening a pull request:

1. Keep changes focused and explain the motivation.
2. Update documentation and tests when relevant.
3. Ensure linting and tests pass locally (`pnpm run lint` and `pnpm run test`).

PRs should use clear commit messages (conventional commits are preferred).

## Code style

This project uses [Prettier](https://prettier.io/), [Oxlint](https://oxc.rs/), and [TypeScript](https://www.typescriptlang.org/). Please run formatting and linting before submitting changes.
