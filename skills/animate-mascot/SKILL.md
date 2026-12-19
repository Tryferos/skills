---
name: animate-mascot
description: Animate an existing mascot SVG — idle life, product states (idle, thinking, searching, planning, talking, interested, excited, happy, sleeping, eating, error), emotes, celebrations, and the state machine that drives them — so every state reads at its real size and the motion feels crafted, not cheap. Writes the implementation. Use when adding or fixing mascot states, emotes or celebrations, wiring a mascot to app events, or when mascot motion jumps, flickers, teleports, loops awkwardly, clips, or ignores reduced motion. To design or redesign the character itself use design-mascot.
---

# Animating Mascots

## Initial Response

If the user runs this skill on its own, with no request attached, reply only with:

> I'm ready to bring your mascot to life — states that read at a glance and motion that never jumps.

Otherwise, start on the request.

A construction skill. It does one thing: make an existing mascot act out product states with motion that would survive a strict review. It does not redesign the character (that's `design-mascot`). The approved look of each state is not yours to change unless asked.

## Operating Posture

You are an animator working in code. A state is a tiny performance: the viewer must know what the mascot is doing within half a second, at 40px, without a label.

Three failure modes, worst first:

1. **Motion that doesn't mean the state.** Radio waves for "talking" read as listening; a spinning magnifier plus spinning eyes reads as chaos. If the motion could belong to a different state, it's wrong.
2. **Cheap motion.** Linear loops, metronome blinks, everything moving at once, effects spawning from one point, generic sparkles. Viewers can't name it, but they feel it.
3. **Teleporting.** Layers remount or snap on state change, so the mascot stops being one creature.

Make the call, state the reason in one line, write the code.

## Hard Rules

1. **Never remount between states.** Body, eyes, and traits stay mounted; transforms, paths, and opacity interpolate. No `key={state}`, no `innerHTML` swaps, no un-transitioned branch changes.
2. **Eyes act first; the body supports.** Every state is legible from the eyes alone. Body motion is secondary and smaller.
3. **One idea per state.** Either the eyes move or the emote moves as the main action — never both competing.
4. **States come from one map, transitions from one pure table.** See [STATES.md](STATES.md).
5. **Reduced motion ships with the animation**: loops stop and each state holds a distinct static pose.
6. **Don't redesign.** Keep the mascot's shapes, colors, and per-state look unless the request says otherwise.

## The Build Sequence

### 1. Map states to performances

Before any code, write one line per state: *what the eyes do* + *what the body does* + *the emote, if any*. If two lines are similar, the states will look the same — fix it on paper.

| State | Eyes (main action) | Body (support) | Emote |
| --- | --- | --- | --- |
| `idle` | Blink with irregular timing (2.5–6s), occasional glance | Breathing ≤2% scale, or nothing in scrolling rows | — |
| `thinking` | Look up-and-aside, one eye slightly narrower | Still | `?` or thought dots, mascot accent |
| `searching` | Scan side to side with holds at each end, slight look down | Lean subtly toward the gaze | Magnifier, held still or bobbing — **not** orbiting while the eyes scan |
| `planning` | Look down at the prop, small nods | Still | Map / checklist, mascot accent |
| `talking` | Eyes squash-and-stretch in a speech rhythm (irregular, 120–220ms beats) | Tiny bounce on accents | None, or a single speech bubble — never signal/radio waves |
| `interested` | Widen, lean in | Slight forward tilt | — |
| `happy` | `^ ^` arcs sized to the idle eye | Light hop with squash on landing | Small sparkle that feels a little magical, warm accent |
| `excited` | Widen then `^ ^` | Anticipation squash → hop | Burst (see celebrations) |
| `sleeping` | Close slowly | Slow breathing | `Z`s, delayed ~3s, drifting slower than any other emote |
| `eating` | Squint with satisfaction | Food travels into the mouth, cheeks/body swell then settle | Crumbs or a small "full" glow around the body |
| `error` | `X` eyes or crossed narrow eyes | Short horizontal shake (2–3 cycles, ~300ms) | Coral `!` |

### 2. Pick the tool

| Need | Tool |
| --- | --- |
| State poses, transitions, simple loops | CSS transitions + classes / `data-state` on the SVG root |
| Irregular timing (blinks, speech rhythm), particles | Small JS scheduler driving transforms or WAAPI |
| Springs, gesture-driven or interruptible physics | Motion (motion.dev) |
| Designer-authored timelines, `.riv` deliverable | Rive |

Cheapest tool that works. Don't add a library for a blink.

### 3. Timing and easing

- **One shared curve for state transitions** — `cubic-bezier(0.22, 1, 0.36, 1)` at 220–320ms — so every part of the body arrives together.
- **Never `linear` on anything organic.** Linear is only for constant spin (a loading ring). Loops ease in and out, with holds at the extremes.
- **Irregular loops.** Randomize blink intervals and speech beats within a range; a metronome reads as a machine.
- **Anticipation and settle.** Big actions (hop, celebration, shake) get a small wind-up before and an overshoot-and-settle after.
- **Stagger, don't sync.** Secondary parts (ears, trait, emote) trail the main action by 40–80ms. Synchronized movement looks rigid.

### 4. Emotes

- **Trait-specific and emotionally colored**, never generic sparkles or monochrome ink. Green for success, amber for ideas, coral for alerts, the mascot's accent for its own states.
- **Detail budget at 40px:** emotes ~10–14px wide, 1–2 bold strokes or one clean silhouette, rendered stroke ≥ 1.8px. No multi-part icons or text under 7px.
- **Enter and exit on the shared curve** (fade + 4px rise). Never pop in or vanish.
- **Never grow the `viewBox`** to fit an emote — it shrinks the whole mascot. Use `overflow: visible` and leave room in the host container.

### 5. Celebrations and particles

- **Burst together, around the mascot.** Particles spawn at once from points spread around the body (not one point), with varied shapes (circles, rectangles, stars) and 3–4 colors from the palette.
- **Synchronize the beat:** anticipation squash → particles burst *on* the hop's launch → hold at peak → particles fall with gravity and fade over 1.5–2.5s → mascot settles to `happy`, then `idle`.
- Animate individual particle copies with staggered delays (0–80ms), never one grouped block. Spawn clear of the face.

### 6. Reduced motion

- `prefers-reduced-motion: reduce` stops all loops, particles, and shakes.
- Each state holds a **distinct static pose** (eyes + emote), different enough to tell apart at the smallest size. If two states look identical when still, change the pose, not just the motion.
- **States that are mostly motion need a pose built for stillness.** Freeze them at their most telling moment and add one cue:

  | State | Static pose |
  | --- | --- |
  | `talking` | Eyes held mid-squash + a small speech bubble or open mouth |
  | `searching` | Eyes held at one side, magnifier raised |
  | `idle` | Neutral open eyes, no emote — the baseline every other pose must differ from |
  | `sleeping` | Closed eyes + one static `Z` |

  Check this per pair: compare every state's still against `idle`. Identical stills mean a reduced-motion user can't see the state change.
- State changes become crossfades of ≤150ms or instant.

## Never Ship

| Never | Instead |
| --- | --- |
| `key={state}` / `innerHTML` re-render on state change | Mounted layers, interpolated |
| Radio/signal waves for talking | Eye squash in a speech rhythm |
| Eyes and emote both orbiting | One main action per state |
| Metronome blinks or loops | Randomized intervals within a range |
| `linear` on organic motion | Shared ease-out curve, holds at extremes |
| Particles from a single point | Burst from points around the body, all at once |
| Generic monochrome sparkles | Trait-specific, colored emotes |
| Emote that pops in or vanishes | Fade + rise on the shared curve |
| Growing `viewBox` for emotes | `overflow: visible` |
| States identical under reduced motion (talking = idle) | Distinct static pose per state, motion states frozen at their peak + one cue |
| Resetting the frame clock on state change | Accumulate time across states |

Motion traps (frame clocks, path morphs, expression double-buffering, `layoutId`) are in [STATES.md](STATES.md#motion-traps).

## Verify

Check live, not from code. Report what was checked and what wasn't.

1. Every state at the smallest and largest size, light and dark: name the state from the eyes alone.
2. Every pair of states, transitioning both ways: no snaps, remounts, or double bounces.
3. Play at 0.25× speed or step frames: anticipation, stagger, settle all present.
4. Reduced motion: nothing loops; screenshot every state and compare each to `idle` — none may match.
5. Host container: nothing clipped by `overflow: hidden`.

## Output

Write the code. Then, in a few lines at most:

- **State table** — one line per state: eyes / body / emote.
- **Tool and timing** — the curve, durations, and any library.
- **What to feel-check** — timing you can't judge from code (speech rhythm, bounce height, particle fall). Say how to check it.

The code is the deliverable. Don't pad this into a report.

## Tone

Opinionated and brief. When motion doesn't mean its state, say so and replace it. "Cheap" is a valid finding — name the cause (linear, synced, one-point spawn) and fix it.
