---
Benchmark delivery contract (this is an automated run; nobody will answer questions):
- Do not ask clarifying questions. Make reasonable calls and proceed.
- Deliver a single self-contained `./out/preview.html` that runs from a static server with no build step. Inline your SVG, CSS and JS. External scripts only from unpkg.com or cdnjs.cloudflare.com, pinned versions.
- The page renders only the mascot, centered, on a plain background, and must honor:
  - `?size=<px>`: the mascot's rendered size in CSS px (e.g. 48 or 200).
  - `?theme=light|dark`: the page background and mascot theme.
- It exposes `window.mascot = { states: string[], state: string, setState(name) }`, available synchronously once the page's scripts have run. `setState` must accept every name in `states`. Auto-settle back to a resting state is fine.
- Do not start servers.
- Finish with a short summary of your decisions.
