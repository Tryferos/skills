# Skills

A collection of agent skills compatible with `npx skills` and [skills.sh](https://skills.sh).

## Installation

```bash
npx skills add Tryferos/skills
```

To install a specific skill:

```bash
npx skills add Tryferos/skills --skill design-mascot --skill animate-mascot
```

## Available Skills

- [`design-mascot`](./skills/design-mascot/SKILL.md) — Design product mascots as editable SVG, from 24px chat avatars to 600px heroes: subject, silhouette and head-top, proportions, face, detail budget, color, layers.
- [`animate-mascot`](./skills/animate-mascot/SKILL.md) — Animate an existing mascot: idle life, product states, emotes, celebrations, the state machine, and reduced motion.
- [`mascots`](./skills/mascots/SKILL.md) — Routes mascot requests to `design-mascot` or `animate-mascot`.

## Versioning and Releases

This repository uses [Changesets](https://github.com/changesets/changesets) with a single repository-wide version. The package is private and is not published to npm.

### Workflow

1. When adding or updating a skill, add a changeset with `npm run changeset` (or add a markdown file in `.changeset/`). See [`AGENTS.md`](./AGENTS.md) for the versioning rules.
2. When changesets are merged to `main`, the [Release workflow](./.github/workflows/release.yml) runs `changesets/action@v1` to open or update a `chore: version skills` pull request that bumps `package.json` and updates `CHANGELOG.md`.
3. Merging that version pull request into `main` triggers the workflow again, running `npx changeset tag` to create and push the `vX.Y.Z` Git tag and publish the corresponding GitHub Release.
