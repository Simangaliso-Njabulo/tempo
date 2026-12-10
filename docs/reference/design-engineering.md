# Design-engineering craft notes

Adopted 2026-12-10 (D-045). This page records which external craft guidance TEMPO uses, what it is allowed to change, and where it stops.

## Source

- [Emil Kowalski — Skills for Designers and Engineers](https://github.com/emilkowalski/skills) — MIT, installed 2026-12-10 as agent guidance only.
- Site: [aiforui.dev/skills](https://aiforui.dev/skills). Author background: Vercel and Linear design engineering.
- Installation is user-level agent config under `~/.agents/skills`, not a repository dependency, script, or runtime origin. Nothing from it ships in the bundle.
- The skills are advisory. They are below the user’s instruction, the spec, the feeling contract, and the decision log in the [source hierarchy](README.md#source-hierarchy).

## What TEMPO uses

| Skill | Used for | TEMPO anchor |
|---|---|---|
| [`gestures`](https://aiforui.dev/skills/gestures) | Drag and sheet interactions that track the finger 1:1, stay interruptible, and survive a mid-gesture release | Pointer Events drag, no HTML5 drag-and-drop, D-023, D-030 |
| [`mobile-native`](https://aiforui.dev/skills/mobile-native) | Sticky hover, tap-highlight flash, `100dvh`, input zoom, laggy taps, safe areas, pull-to-refresh, long-press selection | iOS Home Screen PWA, 44 pt targets, [PWA notes](pwa.md) |
| [`animation-performance`](https://aiforui.dev/skills/animation-performance) | Composite-only properties, main-thread cost, frame drops, `will-change` discipline | 50 ms drag budget, INP p75 ≤ 200 ms |
| [`apple-design`](https://aiforui.dev/skills/apple-design) | Restraint, feedback, spatial consistency, reduced motion, spring and momentum behaviour | [Feel contract](../design/feel-contract.md), [Apple HIG](apple-hig/README.md) |
| [`break-ui`](https://aiforui.dev/skills/break-ui) | Worst-case data sweeps: long titles, long routine names, huge counts, empty lists, non-Latin text | Timeline and tray copy limits, a11y gate |
| [`review-animations`](https://aiforui.dev/skills/review-animations), [`interrupt-ui`](https://aiforui.dev/skills/interrupt-ui) | Reviewing motion that already exists; interruption instead of restart | Now-line invariant, undo, sheet dismissal |

## What TEMPO does not adopt

- **Libraries.** `pick-ui-library` and Sonner guidance do not apply. Adding a package is a stack decision with a reference note and a supply-chain review, never a craft suggestion.
- **Decorative motion.** Scroll scenes, shader backgrounds, hero entrances, and ambient animation are out. The now line is the only thing that moves on its own (D-027); everything else moves only when the user moves it.
- **Fake native promises.** `animate-expo`, `write-swift`, and haptic advice are out of scope. No haptics, haptic-like feedback, push, or native wrappers.
- **Google Fonts, remote photographs, icon packs.** Every asset stays same-origin and locally licensed; the typed sprite is the only icon source.
- **A parallel design system.** `learn-taste`-style `DESIGN.md` output is not added. Corrections go into the feeling contract and the decision log, which already exist.

## How to cite it

Craft guidance does not outrank a control. Cite the skill next to the decision it supports, and cite the deciding source when they differ:

```text
Decision: D-044
References: feel contract §3.6; design-engineering notes — gestures; MDN Pointer events
Verification: drag test + iPhone pass
```

If a skill recommends something a contract or security rule forbids, the contract wins and the conflict is recorded in [`docs/design/decisions.md`](../design/decisions.md). Do not follow a craft note into a third-party origin, a new dependency, or a weakened gate.

## Freshness

The skills are global agent config and update independently of the repo. Re-read them before a design-heavy change; if the recommendation changes in a way that affects the contract, update this page and the decision log rather than silently following the newer text.
