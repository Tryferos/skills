# Skills

A collection of agent skills compatible with `npx skills` and [skills.sh](https://skills.sh).

## Installation

```bash
npx skills add Tryferos/skills
```

To install a specific skill:

```bash
npx skills add Tryferos/skills --skill mascots
```

## Available Skills

- [`mascots`](./skills/mascots/SKILL.md) — Design, build, animate, export, and polish product mascots (SVG characters, chat avatars, brand companions, Rive-ready vector exports, mood state machines, and cartoon emotes).

## Versioning and Releases

This repository uses [Changesets](https://github.com/changesets/changesets) with a single repository-wide version. The package is private and is not published to npm.

### Workflow

1. When adding or updating a skill, add a changeset with `npm run changeset` (or add a markdown file in `.changeset/`). See [`AGENTS.md`](./AGENTS.md) for the versioning rules.
2. When changesets are merged to `main`, the [Release workflow](./.github/workflows/release.yml) runs `changesets/action@v1` to open or update a `chore: version skills` pull request that bumps `package.json` and updates `CHANGELOG.md`.
3. Merging that version pull request into `main` triggers the workflow again, running `npx changeset tag` to create and push the `vX.Y.Z` Git tag and publish the corresponding GitHub Release.

### Required GitHub Settings

Configure the following in the GitHub repository before merging changesets to `main`:

1. **Allow GitHub Actions to create pull requests:**
   Go to **Settings → Actions → General → Workflow permissions** and enable **Allow GitHub Actions to create and approve pull requests**. (The workflow explicitly requests `contents: write` and `pull-requests: write` via its `permissions` block.)
2. **Default branch:**
   Ensure the default branch is `main` (matching `baseBranch` in `.changeset/config.json` and the trigger in `.github/workflows/release.yml`).
3. **Branch / tag protection (if enabled):**
   Ensure the workflow can push `v*` tags on `main` (if tag rulesets are used) and that a maintainer can approve and merge the automated `chore: version skills` PR.
