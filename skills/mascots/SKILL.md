---
name: mascots
description: Entry point for product mascot work — SVG characters, chat avatars, app companions, mascot families, states, emotes, and celebrations. Routes to design-mascot for designing or editing the character, and animate-mascot for motion, states, and the state machine. Use when a request mentions a mascot and it's unclear which part of the work it needs.
---

# Mascots

## Initial Response

If the user runs this skill on its own, with no request attached, reply only with:

> I'm ready to work on your mascot. Do you want to design the character or animate it?

Otherwise, route the request.

A routing skill. It does one thing: send mascot work to the skill that owns it. It does no design or animation itself.

## Route

| The request is about | Use |
| --- | --- |
| A new mascot, a family, a redesign, an edit to an approved mascot, porting one into another product, or a mascot that looks cheap, cluttered, or unreadable | `design-mascot` |
| Idle life, states (thinking, talking, happy, error…), emotes, celebrations, the state machine, reduced motion, or motion that jumps, teleports, or looks cheap | `animate-mascot` |
| Both — "make a mascot and animate it" | `design-mascot` first, then `animate-mascot` on the approved SVG |

## Hard Rules

1. **Design before motion.** Animating an unapproved character wastes the animation when the design changes.
2. **Load the owning skill and follow it.** Don't work from this page; it holds no craft rules.

If `design-mascot` or `animate-mascot` isn't installed, say so and give the install command: `npx skills add Tryferos/skills --skill design-mascot` (or `animate-mascot`).
