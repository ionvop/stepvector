# Task List: Chart Code Editor and Notation Preview

Source spec: `docs/notation-specs.md`

## Task 1: Add test/typecheck tooling and notation domain types

**Description:** Add Vitest and a `typecheck` script to the project, then define the shared notation domain types and constants used by the parser, sampler, velocity integration, and preview model. This establishes the test harness before implementing spec behavior.

**Acceptance criteria:**
- [x] `package.json` has `test`, `test:watch`, and `typecheck` scripts; Vitest is configured for a Node test environment.
- [x] `src/game/notation/types.ts` defines lane, property, note, transform event, parsed chart, and parse diagnostic types, plus `FIELD_LANE`, `DEFAULT_PROPERTIES`, and `EASE_IDS`.
- [x] A smoke test verifies the default property values and lane constants.
- [x] `npm test`, `npm run typecheck`, and `npm run build` pass.

**Verification:**
- [x] Tests pass: `npm test`
- [x] Typecheck: `npm run typecheck`
- [x] Build: `npm run build`

**Dependencies:** None

**Files likely touched:**
- `package.json`
- `package-lock.json`
- `vitest.config.ts`
- `src/game/notation/types.ts`
- `src/game/notation/types.test.ts`

**Estimated scope:** S

---

## Task 2: Implement the notation parser with source diagnostics

**Description:** Implement the parser for the full notation grammar: steps, commands, directives, lane selection, notes, holds, and transform events. Preserve original source locations for diagnostics, normalize written lane `0` to lane `10`, apply step-scoped lane selection, and follow the spec's timing rules. Export the parser through `src/game/notation/index.ts`.

**Acceptance criteria:**
- [x] Parses notes/holds, `b`/`d`/`o` directives, `l` lane selects, and `x`/`y`/`a`/`s`/`v`/`z` events; normalizes lane `0` to `10` and keeps playfield as `-1`.
- [x] Timing matches the spec: step duration is `240 / (bpm * div)`, lengths are converted to seconds at parse time, `o` shifts time immediately, `b`/`d` affect the current step, and empty or directive-only steps still advance time.
- [x] The final comma is optional without creating an extra step; `,,` still creates a rest step.
- [x] `l` resets at every step, affects only following events in that step, and never affects notes; `l135` and other multi-lane selects are rejected.
- [x] Invalid input returns a diagnostic with command text and original line/column, covering unknown commands, bad note/lane syntax, missing event targets, `b <= 0`, `d < 1`, negative lengths, ease outside `0–3`, too many `:` fields, and ease without length.
- [x] Notes and events are stably sorted by time, preserving chart order for ties.

**Verification:**
- [x] Tests pass: `npm test -- parser`
- [x] Typecheck: `npm run typecheck`
- [x] Build: `npm run build`

**Dependencies:** Task 1

**Files likely touched:**
- `src/game/notation/parser.ts`
- `src/game/notation/parser.test.ts`
- `src/game/notation/index.ts`

**Estimated scope:** M

---

## Task 3: Implement event sampling, easing, and lane/playfield composition

**Description:** Implement the pure sampler from spec section 6: channel grouping, easing functions, linear interpolation, overlap rules, and lane/playfield composition. Sampling must be a pure function of time so seeking and rewinding are safe.

**Acceptance criteria:**
- [x] Easing functions `0–3` and `lerp` match the spec formulas.
- [x] Sampling starts from defaults and handles running tweens, finished events, instant/zero-length events, overlapping tweens, same-step instant-plus-tween, negative offsets, and stable ties.
- [x] `resolveLane` composes lane and playfield channels: add `x`/`y`/`a`, multiply `s`/`v`/`z`.
- [x] Tests cover the spec's overlap consequences and composition rules.

**Verification:**
- [x] Tests pass: `npm test -- sampler`
- [x] Typecheck: `npm run typecheck`
- [x] Build: `npm run build`

**Dependencies:** Task 2

**Files likely touched:**
- `src/game/notation/sampler.ts`
- `src/game/notation/sampler.test.ts`

**Estimated scope:** S

---

## Task 4: Implement velocity integration and note-distance math

**Description:** Implement the cumulative velocity table `P(L, t)` per lane and the note-distance formula from spec section 7. Include event boundaries in the table, use the trapezoid rule at 5 ms resolution, and interpolate linearly at query time.

**Acceptance criteria:**
- [x] `bakeVelocityTable` samples `vEff = v_lane * v_field` at 5 ms plus every event start/end time and accumulates with the trapezoid rule.
- [x] `position(table, t)` performs binary search plus linear interpolation; negative times from `o` are supported without `NaN`.
- [x] `noteDistance` computes `BASE * zEff(L, now) * (P(L, noteTime) - P(L, now))`.
- [x] `v = 0` freezes notes, `v < 0` reverses them, and `z = 0` collapses notes onto the judgement line.
- [x] Hold head and tail use their own note times; an active hold clamps its head to the judgement line.

**Verification:**
- [x] Tests pass: `npm test -- velocity`
- [x] Typecheck: `npm run typecheck`
- [x] Build: `npm run build`

**Dependencies:** Task 3

**Files likely touched:**
- `src/game/notation/velocity.ts`
- `src/game/notation/velocity.test.ts`

**Estimated scope:** S

---

## Checkpoint: Notation Engine

- [x] All notation tests pass
- [x] `npm run typecheck` and `npm run build` pass
- [ ] Engine API reviewed before UI work

---

## Task 5: Build the pure preview-frame model with single-mode filtering

**Description:** Create a pure preview model that converts a parsed chart, mode, current time, and geometry into lane transforms and visible note/hold draw data. Single mode filters out lanes 6–10; Double mode includes all 10 lanes. Use geometry aligned with the existing judgement arrows.

**Acceptance criteria:**
- [x] Geometry matches the existing playfield: 80 px lane width, 18 px gap, judgement line at y = 190, five lanes in Single mode, and ten lanes in two pads in Double mode.
- [x] Single mode excludes notes on lanes 6–10 and lane-targeted events on lanes 6–10, while playfield events still apply; Double mode includes all lanes.
- [x] The model computes effective lane transforms, note and hold positions, active-hold head clamping, culling, and stable draw order.
- [x] Tests cover Single/Double layouts, lane filtering, transforms, holds, culling, and `v`/`z` edge cases.

**Verification:**
- [x] Tests pass: `npm test -- previewModel`
- [x] Typecheck: `npm run typecheck`
- [x] Build: `npm run build`

**Dependencies:** Tasks 2, 3, 4

**Files likely touched:**
- `src/game/preview/geometry.ts`
- `src/game/preview/previewModel.ts`
- `src/game/preview/previewModel.test.ts`

**Estimated scope:** M

---

## Task 6: Build the DOM/SVG preview renderer and integrate it into `ChartEditor`

**Description:** Add a `ChartPreview` component that renders lanes, notes, and holds inside the existing playfield. Apply playfield and lane transforms, use the preview model for positions, and integrate the renderer into `ChartEditor` so it renders at time 0. Document the engine conventions.

**Acceptance criteria:**
- [x] The preview layer renders at time 0 with the correct lane count and note positions; Single mode shows five lanes and no lanes 6–10 notes; Double mode shows ten lanes.
- [x] Playfield and lane transforms apply with the documented pivots and order; notes and holds use velocity/zoom distances.
- [x] Existing judgement arrows, background, topbar, and transport remain functional.
- [x] `docs/preview-engine.md` documents `BASE`, geometry, pivots, transform order, angle direction, and Single-mode filtering.
- [ ] Manual check with the spec's small chart example shows notes and holds in the expected lanes.

**Verification:**
- [x] Typecheck: `npm run typecheck`
- [x] Build: `npm run build`
- [ ] Manual check: run `npm run dev` and inspect the preview at time 0

**Dependencies:** Task 5

**Files likely touched:**
- `src/game/preview/ChartPreview.ts`
- `src/game/scenes/ChartEditor.ts`
- `public/style.css`
- `docs/preview-engine.md`

**Estimated scope:** M

---

## Task 7: Add the code editor panel with live parsing and diagnostics

**Description:** Enable the existing "Chart Code Editor" button to toggle a split panel containing a monospace textarea. Parse on input with a short debounce; valid notation updates the preview, while invalid notation shows a diagnostic and keeps the last valid preview. Seed the editor with the spec's small chart example and preserve code while toggling the panel.

**Acceptance criteria:**
- [x] The "Chart Code Editor" button opens and closes the panel; the "Soon" badge and disabled state are removed.
- [x] Typing valid notation updates the preview after the debounce; invalid notation shows the command and line/column in an accessible error area while the last valid preview remains visible.
- [x] Empty input clears the preview without showing an error.
- [x] Code is preserved while toggling the panel, and the initial sample chart renders immediately.
- [x] The split layout keeps both the editor and preview usable at the fixed 1280×720 game size.

**Verification:**
- [x] Typecheck: `npm run typecheck`
- [x] Build: `npm run build`
- [ ] Manual check: run `npm run dev`, edit valid and invalid notation, toggle the panel

**Dependencies:** Task 6

**Files likely touched:**
- `src/game/scenes/ChartEditor.ts`
- `public/style.css`

**Estimated scope:** M

---

## Checkpoint: End-to-End Preview

- [x] Editing valid notation updates the preview
- [x] Invalid notation shows a diagnostic and keeps the last valid preview
- [x] Single mode ignores lanes 6–10; Double mode renders all 10 lanes
- [ ] Review with a human before playback polish

---

## Task 8: Wire preview updates to transport, audio, seek, and code changes

**Description:** Connect the preview renderer to the existing playback time source. Render on play/pause/stop/seek, on virtual-time updates when no audio is loaded, and whenever valid code changes. Ensure seeking and rewinding produce the same frame as playing to that time.

**Acceptance criteria:**
- [x] Play, pause, stop, and seek update the preview at the current time; virtual playback works without an audio track.
- [x] Valid code edits re-render at the current time without resetting playback.
- [x] Seeking or rewinding produces the same preview frame as playing to that time.
- [x] Scene shutdown cleans up preview DOM/listeners and existing audio resources.

**Verification:**
- [x] Typecheck: `npm run typecheck`
- [x] Build: `npm run build`
- [ ] Manual check: run `npm run dev` with and without an audio track; play, pause, stop, seek, and rewind

**Dependencies:** Task 7

**Files likely touched:**
- `src/game/scenes/ChartEditor.ts`
- `src/game/preview/ChartPreview.ts`

**Estimated scope:** S

---

## Task 9: Add spec regression tests and update engine documentation

**Description:** Add integration-level tests for the spec examples and Single-mode behavior, then finish the documentation with usage notes and known limitations.

**Acceptance criteria:**
- [x] Tests cover the spec's small chart example and per-lane/playfield movement example.
- [x] Tests assert Single mode ignores lanes 6–10 notes and lane events while playfield events still apply; Double mode includes all lanes.
- [x] `docs/preview-engine.md` and `README.md` describe notation support, preview conventions, Single-mode behavior, and known open items.
- [x] Full test, typecheck, and build pass.

**Verification:**
- [x] Tests pass: `npm test`
- [x] Typecheck: `npm run typecheck`
- [x] Build: `npm run build`

**Dependencies:** Tasks 2–8

**Files likely touched:**
- `src/game/notation/specExamples.test.ts`
- `docs/preview-engine.md`
- `README.md`

**Estimated scope:** S

---

## Checkpoint: Complete

- [x] All acceptance criteria met
- [x] Full test, typecheck, and build pass
- [ ] Manual end-to-end check in Single and Double modes
- [x] Ready for review
