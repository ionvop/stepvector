# Implementation Plan: Chart Code Editor and Notation Preview

Source spec: `docs/notation-specs.md`

## Overview

Add a live notation code editor to the existing `ChartEditor` scene. The user edits chart notation in a textarea and sees a time-accurate preview rendered in the existing playfield. The implementation is split into a pure TypeScript notation engine (parser, sampler, velocity integration), a pure preview-frame model, and a DOM/SVG renderer. Single mode renders only lanes 1–5 and ignores lane-targeted notes/events for lanes 6–10; playfield events still apply. Double mode renders all 10 lanes.

## Architecture Decisions

- **Pure notation engine under `src/game/notation/`.** Parser, sampler, and velocity integration have no Phaser or DOM dependencies. This keeps the spec math deterministic and unit-testable, and makes seeking/rewinding safe because event state is a pure function of time.
- **Parser follows the spec, not the reference implementation's trailing-comma behavior.** The final `,` is optional and must not create an extra step. Empty steps such as `,,` still advance time. The parser tracks original source locations so diagnostics can report line, column, and command text even though whitespace is ignored.
- **Preview model is separate from rendering.** `src/game/preview/previewModel.ts` computes lane geometry, effective transforms, note/hold positions, culling, and single-mode filtering. The DOM/SVG renderer only applies that model, so layout and filtering can be tested without a browser.
- **Reuse the existing `ChartEditor` scene.** The existing "Chart Code Editor" button toggles a split panel with a monospace textarea while the existing playfield becomes the preview. This reuses the current audio element, transport controls, background, and judgement arrows instead of duplicating them in a new scene.
- **Single-mode filtering happens at the preview boundary.** The parser validates the entire chart, including lanes 6–10. In Single mode, the preview model drops notes and lane-targeted events for lanes 6–10; playfield (`-1`) events still apply. Double mode includes all lanes.
- **Transform conventions are explicit and documented.** Positive `x` is right, positive `y` is down, and positive angle is clockwise. Lane transforms pivot at the lane center on the judgement line; playfield transforms pivot at the playfield center on the judgement line. Transform order is scale, then rotate, then translate. `BASE` scroll speed is a configurable constant, initially `240` px/s.
- **Velocity tables are cached per parsed chart.** `P(L, t)` is precomputed per lane at 5 ms resolution plus every event start/end time, using the trapezoid rule and linear interpolation at query time. Tables are rebuilt only when the chart changes.
- **Tests use Vitest.** Add `test` and `typecheck` scripts early so parser, sampler, velocity, and preview-model behavior are verified before UI integration.

## Task List

### Phase 1: Notation Engine Foundation

- [x] Task 1: Add test/typecheck tooling and notation domain types
- [x] Task 2: Implement the notation parser with source diagnostics
- [x] Task 3: Implement event sampling, easing, and lane/playfield composition
- [x] Task 4: Implement velocity integration and note-distance math

### Checkpoint: Notation Engine

- [x] All notation tests pass
- [x] `npm run typecheck` and `npm run build` pass
- [ ] Engine API reviewed before UI work

### Phase 2: Preview Model and Renderer

- [x] Task 5: Build the pure preview-frame model with single-mode filtering
- [x] Task 6: Build the DOM/SVG preview renderer and integrate it into `ChartEditor`
- [x] Task 7: Add the code editor panel with live parsing and diagnostics

### Checkpoint: End-to-End Preview

- [x] Editing valid notation updates the preview
- [x] Invalid notation shows a diagnostic and keeps the last valid preview
- [x] Single mode ignores lanes 6–10; Double mode renders all 10 lanes
- [ ] Review with a human before playback polish

### Phase 3: Playback, Regression Tests, and Polish

- [x] Task 8: Wire preview updates to transport, audio, seek, and code changes
- [x] Task 9: Add spec regression tests and update engine documentation

### Checkpoint: Complete

- [x] All acceptance criteria met
- [x] Full test, typecheck, and build pass
- [ ] Manual end-to-end check in Single and Double modes
- [x] Ready for review

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Parser source locations are lost when whitespace is stripped | Medium | Track original offsets while tokenizing; test line/column diagnostics with multiline input |
| Trailing comma behavior differs from the Python reference | Medium | Follow the spec's "final `,` is optional" rule; add explicit tests for `1,`, `1,,`, and `,,` |
| Velocity integration smears instant `v` changes | High | Insert event start/end times into the table; test instant changes and `v = 0` / `v < 0` |
| Single-mode filtering leaks lane 6–10 events | High | Centralize filtering in the preview model; test notes and lane events separately from playfield events |
| DOM note rendering becomes expensive on dense charts | Medium | Cull offscreen notes and update only visible elements; keep per-frame work proportional to visible notes |
| Audio/seek desync | High | Keep preview sampling pure in time; render on every time update and verify seek/rewind manually |
| Transform pivot/order ambiguity | Medium | Choose and document pivots, order, and angle direction in `docs/preview-engine.md` |
| No existing test framework | Medium | Add Vitest and typecheck scripts in Task 1 before parser work |

## Open Questions

- **Editor UX:** The plan assumes a split panel inside `ChartEditor`. Confirm whether a dedicated scene is preferred instead.
- **Initial content:** The plan assumes seeding the editor with the spec's small chart example so the preview is visible immediately. Confirm if it should start empty.
- **Single-mode errors:** The plan assumes syntax errors in lanes 6–10 still block the preview because the whole chart is parsed. Confirm if ignored lanes should be skipped before validation.
- **Persistence:** The plan assumes code stays in memory while toggling the panel, but is not preserved when navigating back to Chart Setup/Home. Confirm if persistence is required.
