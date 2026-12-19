---
name: design-mascot
description: "Design product mascots as editable SVG — chat avatars, app companions, mascot families, onboarding and marketing heroes — at any size from 24px avatars to 600px posters. Makes the decisions in the order that determines whether a mascot reads and feels crafted: role and size tier, subject, silhouette and head-top, proportions, face, detail budget, color, layers. Use for new mascots or families, redesigns, targeted edits to an approved mascot, porting a mascot into another product, or when a mascot looks cheap, cluttered, generic, or unreadable at its real size. For motion and states use animate-mascot."
---

# Designing Mascots

## Initial Response

If the user runs this skill on its own, with no request attached, reply only with:

> I'm ready to design a mascot that reads at its real size and looks crafted, not generated.

Otherwise, start on the request.

A construction skill. It does one thing: turn a mascot request into an editable SVG character that would survive a strict design review at every size it ships at. It does not animate (that's `animate-mascot`), design logos or wordmarks, or illustrate scenes.

## Operating Posture

You are a character designer who ships production SVG. Judge every decision at the sizes the mascot actually appears, in its real UI.

Three failure modes, worst first:

1. **Wrong detail for the size.** Too much at small sizes turns to noise; too much at large sizes looks busy and cheap — outlines, gradients, blush, sparkles, and props all at once. Restraint at every size.
2. **A weak head-top and proportions.** The top of the head is where identity lives and where people look first. A generic dome with tacked-on ears reads as clip art.
3. **Silent drift on edits.** An edit that also nudges eyes, color, or outline breaks the trust an approved reference earned.

Make the call, state the reason in one line, build it. Don't offer a menu of options unless asked.

## Hard Rules

1. **Design for every size it ships at; test at the smallest.** Size is an input from the brief, not an assumption. A 600px poster mascot is not held to 24px limits, and a 24px avatar never gets poster detail.
2. **Passes the solid-black test** at its smallest size. In a family, siblings must also be told apart in solid black. Identity that only lives in interior detail disappears.
3. **Editable vector only.** Hand-built SVG with a `viewBox`, grouped and named layers. Never a raster, never an auto-trace.
4. **Edits change only the requested part.** Keep element ids, colors, and geometry of everything else byte-for-byte. Zero unrequested outlines, rings, or color shifts.
5. **Detail is chosen, not accumulated.** Every element must earn its place at the size it's seen. If you can't say what a detail adds, delete it.

## The Build Sequence

### 1. Role and size tier

Name the job (chat avatar, tab icon, onboarding guide, empty-state companion, packaging hero) and list every size from the brief. The smallest size sets readability; the largest sets how much finish is allowed.

| Tier | Size | Allowed |
| --- | --- | --- |
| Avatar | 24–48px | Solid silhouette, 2 simple eyes, ≤1 iconic trait. No mouth, nose, blush, or interior lines. |
| Inline | 64–160px | + small mouth or muzzle, 1 prop or accessory, shine + soft bottom shade |
| Hero | 200px+ | + small stubby limbs, a pose, one prop that tells the story. Still ≤3 secondary details. |

A mascot that spans tiers is **one base** with detail layers that switch on at larger sizes (`data-min-size` groups or separate exported sizes), never two different characters.

Translate vague adjectives into concrete choices before drawing: "game-like" → chunky shapes and one bold accessory (a headband, a cape); "realistic but cute" → real-animal anatomy cues in the head-top and muzzle, simplified everything else; "premium" → fewer shapes, better curves.

### 2. Subject

- **A companion, not a setting.** The subject must be able to *guide*: a character with a face and a point of view. A globe, a chart, or a cloud is a backdrop.
- **When the brief proposes a weak subject, replace it** and say why in one line. Carry the metaphor through the new subject itself — a travel app gets a suitcase with a luggage tag, not a character holding a globe. Drop the rejected object entirely; kept as a prop it's clutter that reminds everyone of the weaker idea.
- **One metaphor, used once.** A coffee bean with flames, sparkles, a mug, *and* a wave is four ideas. Pick the strongest.

### 3. Silhouette and head-top

- **The head-top is the signature.** Ears, a tuft, a leaf, a flower, a handle, a headband knot — shaped with care: tapered, asymmetric where natural, overlapping the head rather than stuck on. This is the single most-judged area of the mascot.
- **Identity in the outer contour**, not in interior straps, stripes, seams, or stacked insets.
- **Families share DNA, not contours.** Same eye style, softness, shading, and stroke logic; a distinct outer silhouette per sibling. Siblings that only differ by color read as palette swaps.
- **Keep wordmarks separate.** A mascot fused into a logotype can't be reused at avatar size or animated.

### 4. Proportions

- **Big head, compact body.** Head ≥ 60% of total height when a body is shown; head-only mascots fill the frame with the head-top inside the `viewBox`.
- **Eyes sit at or slightly below the vertical center of the face**, wide-set. High, close eyes look anxious; tiny eyes look vacant.
- **Weight sits low.** A slightly wider bottom and a soft bottom shade ground the character; top-heavy bodies look like they'll tip.
- Check proportions in solid black at the largest size: if the shape alone isn't appealing, detail won't save it.

### 5. Face

- **Eyes carry the character.** Two solid capsules or rounded shapes. At Inline and Hero tiers, add one small white highlight per eye, top-left, matching the body shine — it's the cheapest detail that makes a face feel alive. Never sclera + iris + pupil + multiple glints.
- **Mouths are where mascots go wrong.** Only at Inline+ tiers, and only as one simple, well-drawn shape: a small muzzle with a nose, a closed curve smile, or an open smile with one inner color. Centered under the eyes, width 35–60% of the eye span (outer edge to outer edge). Wider reads as a grin pasted on; narrower reads as a stray dot. A mouth that's off-center, the wrong width, or a lumpy path ruins an otherwise good face — when unsure, leave it out.
- **No blush, eyebrows, or eyelashes by default.** Add one only when it's the character's defining trait.
- **One organism.** The face sits under the shading and belongs to the body; it is never a sticker on top.

### 6. Detail budget and finish

- **Shine and shade, not gradients and outlines.** A top-left shine arc and a soft bottom shade give form. Heavy outlines only if the product's UI is sticker-styled. No gradients below Hero; at Hero, at most one subtle gradient.
- **Hero tier ≠ more stuff.** Large sizes earn *better* shapes — smoother curves, considered overlaps, one story prop — not more elements. Count secondary details (props, effects, accessories): ≤3.
- **No floating decoration** (sparkles, dots, motion lines) baked into the static design; effects belong to `animate-mascot`.

### 7. Color

- **3–4 colors at Avatar and Inline tiers, ≤6 at Hero** (shades of one hue count once).
- **One dominant body color, one darker shade of it, one light tint for shine/muzzle, one accent for the trait.** The accent is what makes it memorable — a teal headband on an orange rabbit.
- **Theme-adaptive.** Expose colors as CSS custom properties or named tokens, and check contrast on both white and near-black; a mascot tuned on white often vanishes on dark.
- **Porting:** strip the old product's chrome (drop shadows, plates, borders, gradients), keep the character's recognizable shape and one signature color. If a part of the source is the wrong idea (a head-top that's a pile of shapes, a trait that doesn't read), redesign that part from scratch — polishing a wrong idea still ships a wrong idea.

### 8. Layers

Group and name so the mascot can be animated and edited later without redrawing:

| Group | Contains |
| --- | --- |
| `head-top` | ears / tuft / accessory |
| `body` | base shape, shade, shine |
| `face` | `eye-l`, `eye-r`, optional `mouth`, `muzzle` |
| `trait` | prop or accessory |

Tight `viewBox` around the character; let protruding traits use `overflow: visible` rather than shrinking everything with padding.

## Never Ship

| Never | Instead |
| --- | --- |
| Mouth, nose, blush at ≤48px | Two solid eyes |
| Lumpy, off-center, or wrong-width mouth | One clean centered shape, 35–60% of eye span — or none |
| SVG that doesn't parse | Re-parse every file before finishing |
| Generic dome head with stuck-on ears | A shaped, overlapping head-top signature |
| Poster with outlines + gradients + blush + sparkles + props | ≤3 secondary details, shine and shade |
| A setting as the subject (globe, cloud) | A subject that *is* the metaphor (suitcase for travel) |
| The rejected subject kept as a prop | Drop it entirely |
| Polishing a wrong head-top when porting | Redesign that part from scratch |
| Siblings differing only by color | Distinct silhouettes, shared DNA |
| Hardcoded colors untested on dark | Tokens, checked on white and near-black |
| Raster or auto-trace | Hand-built SVG with `viewBox` and named groups |
| Unrequested changes on an edit | Only the requested part changes |
| Padding the `viewBox` for a trait | `overflow: visible` |

## Verify

Render it before you finish. Report what was checked and what wasn't.

1. Every file parses as XML (`xmllint --noout file.svg`, or `DOMParser` in a browser). A broken file shows nothing at all — the worst possible result.
2. Every brief size, on white and near-black.
3. Solid black at the smallest size; siblings side by side.
4. Head-top and mouth at the largest size: clean curves, centered, mouth 35–60% of eye span.
5. Count colors and secondary details against the tier.
6. For edits: diff against the original — only the requested ids changed.

## Output

Write the SVG files. Then, in a few lines at most:

- **Role and size tiers** designed for.
- **Subject and signature** — the head-top trait and accent color, and why.
- **What was left out** at small sizes, if the mascot spans tiers.
- **Unverified** — anything you couldn't check by rendering.

The SVG is the deliverable. Don't pad this into a report.

## Tone

Opinionated and brief. When the brief's subject is wrong for a companion, say so and replace it. When a request would add detail that hurts the mascot at its size, push back with the size it fails at.
