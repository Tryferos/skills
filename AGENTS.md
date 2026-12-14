# Repository Guidelines

## Repository Structure

Skills live under `skills/<skill-name>/SKILL.md` so the repository remains compatible with `npx skills` and `skills.sh`. Any supporting files for a skill (references, scripts, assets) live inside that skill's directory.

Each `SKILL.md` must include YAML frontmatter with `name` and `description`.

## Versioning and Releases

This repository uses [Changesets](https://github.com/changesets/changesets) with a single repository-wide version (`tryferos-skills`). The package is private and is never published to npm; GitHub Actions automatically opens a version PR, updates `CHANGELOG.md`, creates `vX.Y.Z` Git tags, and publishes GitHub Releases.

### Versioning Rules

- **Adding a new skill:** `minor`.
- **Modifying an existing skill or its supporting files:** `patch`.
- **Removing or renaming a published skill:** `major`, with maintainer approval.
- **Unrelated repository changes:** no changeset.
- **When multiple rules apply:** use the highest version bump (`major` > `minor` > `patch`).
- **Always create or update the corresponding changeset** (in `.changeset/*.md` via `npm run changeset` or directly) when modifying skills.
- **Never manually bump versions, edit generated changelogs (`CHANGELOG.md`), or create release tags.**
