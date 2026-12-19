# Mascot States and Motion

How to wire product events into mascot moods, and the motion bugs that make a mascot jitter, snap, or freeze. Start from these shapes; adapt names to the product.

---

## State map

One `const` map is the source of truth. The union type comes from it, so a misspelled state is a type error, not a silent no-op.

```ts
export const MOODS = {
  idle: 'idle',
  thinking: 'thinking',
  searching: 'searching',
  planning: 'planning',
  talking: 'talking',
  interested: 'interested',
  excited: 'excited',
  happy: 'happy',
  error: 'error',
} as const;

export type Mood = (typeof MOODS)[keyof typeof MOODS];
```

Never compare against string literals elsewhere (`mood === 'thinkng'`). Import from the map.

---

## Transition table

Transitions live in one pure `Record<State, Partial<Record<Event, State>>>`. Pure means testable without rendering, and every legal move is visible in one place.

```ts
type MascotEvent = 'request' | 'toolCall' | 'stream' | 'done' | 'fail' | 'hover' | 'leave';

const TRANSITIONS: Record<Mood, Partial<Record<MascotEvent, Mood>>> = {
  idle:       { request: 'thinking', hover: 'interested' },
  interested: { request: 'thinking', leave: 'idle' },
  thinking:   { toolCall: 'searching', stream: 'talking', fail: 'error' },
  searching:  { stream: 'talking', done: 'happy', fail: 'error' },
  planning:   { stream: 'talking', fail: 'error' },
  talking:    { done: 'happy', fail: 'error' },
  excited:    {},
  happy:      {},
  error:      { request: 'thinking' },
};

export const accepts = (s: Mood, e: MascotEvent) => e in TRANSITIONS[s];
export const nextMood = (s: Mood, e: MascotEvent): Mood => TRANSITIONS[s][e] ?? s;
```

- **Unaccepted events are ignored**, not errors. A late `hover` during `talking` must not interrupt the answer.
- **No side booleans.** `isHovered` / `isEngaged` next to the mood create combinations the table can't see. If a combination matters, make it an explicit state (`excitedWhileHovered`) with its own row.

---

## Auto-settle

Transient moods return to rest on their own. Keep the timeout in the pure layer:

```ts
const SETTLE_MS: Partial<Record<Mood, number>> = {
  happy: 1800,
  excited: 1500,
  error: 2000,
};

export const timeout = (s: Mood) => SETTLE_MS[s];
```

The store or hook stays thin: hold the current mood, call `nextMood` on each domain event, schedule `timeout(mood)` back to `idle`, cancel it on the next event. ~1.5–2s is long enough to be read, short enough that it doesn't look stuck.

**Wire to the canonical domain event source** (the same stream the UI renders from), covering every branch — success, error, cancel, retry. A missed `fail` branch leaves the mascot thinking forever.

---

## Single-mascot handoff (chat / feed)

Only the latest row shows a live mascot. Older rows keep a **fixed-size empty slot** of the same dimensions, so text doesn't reflow when the mascot leaves.

When the mascot moves to a new row, gate the landing bounce on travel:

```ts
const shouldBounce = Math.abs(deltaY) > 8;
```

Without the gate, swapping the placeholder for the mascot in place triggers a second bounce with no travel — a visible double bounce.

---

## Motion traps

- **Never reset the frame clock on mood change.** Accumulate `timeSincePreviousFrame` across moods. A reset makes every loop (blink, bob, `Z`s) restart from frame 0, which reads as a hitch.
- **Double-buffer expression slots.** Keep the outgoing and incoming expression mounted and blend over ~250–280ms. A single slot swap snaps.
- **SVG path morphs need an identical command sequence and vertex count** between shapes. Otherwise the interpolator garbles the path mid-transition. Let the entrance spring settle before starting a morph loop, or the loop snaps on its first cycle.
- **Watch `layoutId`.** It pulls in Motion's `domMax` feature bundle; don't add it to a mascot for one transition you could do with a transform.
- **Temporary emotes enter and exit smoothly** on the same shared spring or curve as the body. An emote that pops out of existence breaks the "one organism" read.
- **Reduced motion:** stop the loops, keep the per-state static pose. Same state machine, no movement.
