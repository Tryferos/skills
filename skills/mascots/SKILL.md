---
name: mascots
description: Design, build, animate, export, and polish product mascots — SVG characters, chat avatars, brand companions, Rive-ready vector exports, mood state machines, and cartoon emotes. Use for new mascots, 24–48px readability, targeted reference edits, product states (idle, thinking, searching, planning, talking, interested, excited, happy, sleeping, eating, error), mascot state machines, jitter/clipping/teleport bugs, or mascot-matched app palettes.
---

# Product Mascots

## Design & Silhouette
- **Role & smallest size first.** Define the job (onboarding guide, closed launcher, chat speaker beside wrapped multi-line bubbles, interactive companion, marketing hero crop) and translate vague adjectives ("realistic", "game-like", "subtle") into concrete visual choices before drawing. Review the neutral base in its real UI at actual size (24–48px), light & dark, before animating or committing.
- **Companion, not backdrop.** Anchor in product metaphor; if simplification stays noisy or flat (e.g., a globe = setting, not guide), replace the subject instead of polishing pixels. Keep wordmarks clean and separate.
- **Silhouette & family rules.** Must read filled solid black. Build compact first, scale up from the same base (1–2 anchor traits):
  - **24–48px:** solid silhouette + 2 simple eyes + ≤1 iconic trait + external emotes.
  - **80px+:** same base + optional mouth poses, limbs, multi-beat props.
  - **Mascot families:** share DNA (eye style, scale, softness, shading) while giving every sibling a distinct outer contour that passes the solid-black test *against siblings*.
  - **Put identity in the outer contour, not interior clutter.** Keep the face canvas clean at 24–48px — avoid interior straps, stripes, seams, or stacked book insets that crowd the eyes.
- **Eyes-only default (≤48px).** Two solid capsules or rounded lines; no nose, mouth, sclera, pupils, glints, or blush. Record per-project anatomy choices (head-only vs limbs/mouth).
- **One organism.** Place face under surface shading, move body details with gaze, drop heavy outlines unless the UI is sticker-styled. Add a subtle top-left shine arc + soft bottom shade when space permits (skip if crowded/tiny).
- **Color & chrome.** 3–4 colors max. Use theme-adaptive tokens (CSS/OKLCH for light & dark, audit dark contrast) over hardcoded hex; strip foreign chrome when porting.
- **Reference & edit discipline.** On new references, confirm Borrow / Keep / Ignore first. On targeted edits, change *only* the requested part and diff against the approved ref (zero silent drift or unrequested rings/outlines). Layout approval ≠ mascot approval.

## Format, Layers & State Machine
- **Exact format.** Vector first for animated mascots; never deliver a vector-looking PNG or rough auto-trace when editable SVG is requested. Treat animated React/Native SVG, Rive-ready grouped SVG, and `.riv` as distinct deliverables.
- **Decoupled layers.** Keep `Body/Head`, `Eyes/Expression` (independent L/R), `Face` overlay (moves with body for mid-scene swaps), and `State Accessory/Effects` independent so characters can swap or strip down to state cues cleanly. Put geometry/palette/timing in `data/`, pure motion math in `lib/`, layers in components.
- **Pure state machine.** Map real product states (`idle`, `thinking`, `searching`, `planning`, `talking`, `interested`, `excited`, `happy`, `error`) from one `const` map → union type (no scattered string literals). Put transitions in a pure `Record<State, Partial<Record<Event, State>>>` table (`nextMood(state, event)`, `accepts(state, event)`, `timeout(state)`), ignoring unaccepted events — no side booleans (`isHovered`/`isEngaged`); model combinations like `excitedWhileHovered` as explicit states. Keep the store/hook thin with auto-settle (~1.5–2s), wired to the canonical domain event source (all branches).
- **Single-mascot handoff (chat/feed).** One active mascot on the latest row + fixed-size empty slot on older rows. Gate landing bounce by travel (`deltaY > 8px`) to prevent placeholder-swap double bounces.

## Animation & Emotes
- **Eyes lead; body anchored.** Glance/widen/squint/`^ ^`/asymmetric eyes carry states. Keep happy `^ ^` arcs proportional to the idle eye footprint and stroke weight (never let excited eyes balloon wide or crowd each other). Stagger idle blinks across siblings. Keep body center anchored (idle bob ≤2px, or 0 across moving rows; avoid tipping/tilting the head on hover).
- **Never teleport between states.** Keep body, eyes, and traits **mounted** across states (no `key={state}` remounts, un-transitioned branch swaps, or DOM replacement). Interpolate transforms, paths, and opacity on one shared spring or matched `cubic-bezier` (e.g., `cubic-bezier(0.22, 1, 0.36, 1)`); smoothly enter/exit temporary emotes.
- **Trait-specific, emotionally colored emotes > generic sparkles or monochrome ink.** Match cues to character & mood and use purposeful semantic/accent colors to convey emotion (e.g., green for pass/check, amber/gold for ideas/bulb, coral/accent for planes/alerts, or the mascot's own vibrant accent) instead of plain black/foreground ink: delayed (~3s) slower `Z`s (idle), `?` (thinking), magnifier/map (searching/planning), one-shot bulb (talking start), trait cue/burst (excited/celebrate).
- **Emote detail budget & tight `viewBox`.** Floating emotes on 40px mascots are ~10–14px wide: use **1–2 bold strokes or 1 clean silhouette** (`strokeWidth ≥ 1.8–2.2px` rendered) — no multi-part icons, rings, or sub-7px text inside tiny badges. Use `overflow-visible` for protruding traits instead of inflating `viewBox` (`40 → 48`), which shrinks every stroke, badge, and glyph.
- **Particles & scenes.** Animate individual staggered copies (never grouped blocks); spawn clear of silhouette; keep floating scores unclipped (~1.5–4s). Rich scenes: prop/gaze lead → sync squash + snap + particles clearing chin → hold beat → settle.
- **Motion traps.** Accumulate `timeSincePreviousFrame` (never reset frame clock on mood change); double-buffer expression slots (~250–280ms blend); SVG path morphs need identical command sequence/vertex count and settled entrance spring before looping; watch `layoutId` pulling `domMax`; `prefers-reduced-motion` drops loops and holds distinct static poses; lazy tactile sound optional for interactive mascots.

## Verify & Completion Test
Verify live and explicitly report what was checked vs unverified:
1. Smallest (24–48px) + largest size/crop, light & dark, transparency & edges.
2. Real host container: no `overflow: hidden` clipping, clean across repeated tool calls.
3. Frame-by-frame transitions: no teleports, double bounces, clock freezes, loop snaps, or head-colliding particles.
4. Reference diff (zero drift) + full domain trigger coverage.
5. Reduced motion + opens cleanly in target runtime/tool.

**Done only when someone can:** (1) recognize it at smallest size, (2) read product state (scrolling + reduced motion), (3) request a 1-part edit without drift, (4) open/use the exact format requested.
