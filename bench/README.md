# Skill benchmark

Every skill change gets measured the same way: fixed briefs → real agent runs → rendered outputs → automatic checks → blind A/B votes on a private voting page.

## Loop

```bash
# 1. Run a skill version (any git ref, or `working` for uncommitted edits). Re-running resumes.
npm run bench:run -- --skill design-mascot --ref working --suite design --samples 2

# 2. Render outputs and run the automatic checks.
npm run bench:render -- --suite design

# 3. Build a blind comparison: A = current version, B = candidate.
npm run bench:gallery -- --suite design --a mascots@0cf05bb --b design-mascot@wt-1a2b3c4

# 4. Publish bench/gallery to the voting page (Claude does this), vote, then pull votes into bench/votes.json.
npm run bench:report
```

**Ship rule:** at least 60% of pairs voted (min 6), B wins ≥ 55% of non-tie votes, and B has no more check failures than A.

## Layout

| Path | What |
| --- | --- |
| `briefs/<suite>/*.md` | Fixed prompts. Frontmatter: `sizes`, `outputs`, `fixtures`, `edit_allowed_ids`, `max_colors`, `required_states` |
| `harness/<suite>.md` | Delivery contract appended to every brief (where to write files, preview API). Not part of the skill. |
| `fixtures/` | Inputs some briefs start from (approved mascot, cluttered port, buggy animation) |
| `runs/<suite>/<skill>__<ref>/` | `variant.json`, a copy of the exact skill text, and per sample: `out/`, `meta.json`, `transcript.jsonl`, `checks.json` (committed); `render/` (regenerated, ignored) |
| `gallery/` | Voting page (`index.html`, `app.js`) and comparison data. `media/` is generated. |
| `votes.json` | Your votes, pulled from the voting page |

## Suites

- **design**: each brief writes SVGs to `out/`. Rendered as a contact sheet at every brief size, light and dark, plus a solid-black silhouette. Checks: SVG count, valid SVG with `viewBox`, no raster, color count, edit drift against the fixture, family silhouette overlap < 85%.
- **animate**: each brief writes `out/preview.html` exposing `window.mascot.setState`. Recorded cycling through every state at each brief size in both themes, plus a reduced-motion frame per state. Checks: API present, required states, no remount between states, no console errors, loops stop under reduced motion, states stay visually distinct under reduced motion.

## Adding a brief

Add a markdown file to `briefs/<suite>/` with frontmatter. Keep briefs stable: changing one invalidates comparisons that used it, so add a new id instead of editing an old one.

## Notes

- Runs execute in a temp directory outside the repo with the skill installed at `.claude/skills/<name>/`, MCP servers off, and `--max-budget-usd` per run. Your global `~/.claude` settings and plugins still load, so they affect every variant equally.
- `meta.json → skillUsed` flags runs where the agent never opened the skill; those runs test the model, not the skill.
