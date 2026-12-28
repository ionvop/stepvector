# Preview Engine

This document describes the notation engine and preview conventions used by the Chart Editor. The notation grammar and timing rules are defined in `docs/notation-specs.md`.

## Modules

| Path | Responsibility |
|------|----------------|
| `src/game/notation/types.ts` | Shared domain types, lane/property constants, and defaults |
| `src/game/notation/parser.ts` | Pure parser with source diagnostics |
| `src/game/notation/sampler.ts` | Easing, channel sampling, and lane/playfield composition |
| `src/game/notation/velocity.ts` | Cumulative velocity tables `P(L, t)` and note-distance math |
| `src/game/preview/geometry.ts` | Playfield and lane geometry for Single and Double modes |
| `src/game/preview/previewModel.ts` | Pure preview-frame model, transforms, filtering, and culling |
| `src/game/preview/ChartPreview.ts` | DOM/SVG renderer for the preview frame |

The notation engine has no Phaser or DOM dependencies. Sampling is a pure function of time, so seeking and rewinding produce the same frame as playing to that time.

## Coordinate system

- The playfield is `1280 × 720` pixels.
- Positive `x` is right, positive `y` is down.
- Positive angle is clockwise.
- The judgement line is at `y = 190`, aligned with the center of the existing judgement arrows.

## Geometry

- Lane width: `80` px.
- Gap between lanes in a pad: `18` px.
- Gap between the two pads in Double mode: `18` px.
- Single mode: 5 lanes, centered in the playfield. Lane centers are `444, 542, 640, 738, 836`.
- Double mode: 10 lanes in two pads, centered in the playfield. Lane centers are `199, 297, 395, 493, 591` and `689, 787, 885, 983, 1081`.

## Transform conventions

Every lane and the playfield start with the spec defaults: `x = 0`, `y = 0`, `a = 0`, `s = 1`, `v = 1`, `z = 1`.

- **Lane pivot:** lane center on the judgement line, `(laneCenterX, 190)`.
- **Playfield pivot:** playfield center on the judgement line, `(640, 190)`.
- **Transform order:** scale, then rotate, then translate.
- **Composition:** a lane's effective values combine its own channels with the playfield channels: `x`, `y`, and `a` are added; `s`, `v`, and `z` are multiplied.
- **Matrix composition:** the renderer applies the playfield matrix first, then the lane matrix, so a lane's combined matrix is `playfieldMatrix × laneMatrix`.

The preview model exposes both the effective scalar values and the combined 2D affine matrix for each lane.

## Velocity and scroll zoom

`BASE` is the base scroll speed at `v = 1`, `z = 1`. It is `240` px/s (`BASE_SCROLL_SPEED` in `src/game/notation/velocity.ts`).

For each visible lane, `P(L, t)` is precomputed at 5 ms resolution plus every event start and end time that affects the lane or the playfield. The table uses the trapezoid rule and is queried with binary search plus linear interpolation. Tables are rebuilt only when the parsed chart or mode changes.

```
vEff(L, t)    = v_lane(L, t) × v_field(t)
P(L, t)       = ∫ from 0 to t of vEff(L, τ) dτ
noteDistance  = BASE × zEff(L, now) × (P(L, noteTime) − P(L, now))
```

A note's head is drawn at `judgementY − headDistance`. Holds use their own start and end times for the head and tail. While a hold is active (`note.time <= now <= note.time + length`), its head is clamped to the judgement line.

## Single-mode filtering

The parser always validates the entire chart, including lanes 6–10. Filtering happens at the preview boundary:

- In Single mode, notes on lanes 6–10 are dropped.
- In Single mode, lane-targeted events for lanes 6–10 are dropped.
- Playfield (`-1`) events still apply in Single mode.
- Double mode includes all 10 lanes and all events.

Because the whole chart is parsed, a syntax error in lanes 6–10 still blocks the preview in Single mode.

## Preview model and renderer

`createPreviewContext(chart, mode)` builds the filtered channels, filtered notes, geometry, and per-lane velocity tables. `computePreviewFrame(context, time)` returns:

- the playfield transform and matrix,
- each visible lane's effective transform and combined matrix,
- visible notes and holds with head/tail positions, distances, and active-hold state.

Notes are kept in stable time order (chart order for ties). Notes whose head/tail segment does not overlap the playfield viewport are culled. The SVG renderer only draws the notes in the frame, so per-frame work is proportional to visible notes.

## Chart Editor integration

- The **Chart Code Editor** button toggles a split panel with a monospace textarea. The playfield stage scales and shifts so both the editor and preview remain usable at `1280 × 720`.
- The editor is seeded with the spec's small chart example and renders the preview immediately at time 0.
- Input is parsed after a 200 ms debounce. Valid notation updates the preview at the current playback time without resetting playback.
- Invalid notation shows the command and line/column in an accessible error area and keeps the last valid preview visible.
- Empty input clears the preview without showing an error.
- Code is preserved while toggling the panel, but is not persisted when navigating back to Chart Setup or Home.
- Play, pause, stop, seek, virtual playback (no audio track), and valid code edits all render the preview at the current time.

## Known limitations and open items

- Multi-lane select (`l135`) is reserved and rejected.
- Comments, time signatures, and additional note types are not part of this version.
- Hold judgement while `v` or `z` are changing is not implemented; active holds simply clamp their head to the judgement line.
- `o` offsets are in seconds while other durations are in beats.
- Rotation/scale pivots and transform order are engine-defined and documented above.
- Syntax errors in lanes 6–10 block the preview in Single mode because the whole chart is parsed.
