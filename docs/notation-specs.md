# Chart Notation Specification

**Status:** Draft 0.1

A compact, text-based notation for charting a 10-lane rhythm game. A chart is one string made of *steps*. Each step holds *commands* that happen at the same moment: notes, timing directives, and lane or playfield transform events.

---

## 1. Overview

```
chart   := step*
step    := command ( "/" command )* ","
command := directive | lane_select | note | event
```

- `,` ends a step and advances time by one grid division.
- `/` separates commands that occur at the same moment (chords, note plus event, and so on).
- Whitespace (including newlines) is ignored, so charts can be formatted freely.
- The final `,` is optional.
- Empty steps (`,,`) are rests and still advance time.
- A step that contains only directives (for example `b140/d8,`) **still advances time**. Put initial directives in the same step as the first note or event.

---

## 2. Timing model

| State  | Default | Meaning                                    |
|--------|---------|--------------------------------------------|
| `bpm`  | 120     | Beats (quarter notes) per minute           |
| `div`  | 4       | Grid steps per whole note (4 beats)        |
| `time` | 0       | Current chart position, in seconds         |

- Step duration is `240 / (bpm × div)` seconds.
- `div` examples: `4` quarter notes, `8` eighths, `16` sixteenths, `12` quarter-note triplets, `24` eighth-note triplets.
- **The divisor only affects placement**, meaning where a note or event starts. **All lengths are always in beats**, regardless of `div`. Seconds = `(60 / bpm) × beats`.
- Commands in a step are processed left to right, so `b180/d8/1,` applies the new BPM and divisor to that step.
- Lengths are converted to seconds at parse time using the BPM current at that moment. A later BPM change does not stretch a hold or tween already placed.

### Directives

| Syntax       | Name    | Argument                  | Effect                                                        |
|--------------|---------|---------------------------|---------------------------------------------------------------|
| `b<float>`   | BPM     | beats per minute, `> 0`   | Sets `bpm`                                                    |
| `d<int>`     | Divisor | steps per whole note, `≥ 1` | Sets `div`                                                  |
| `o<float>`   | Offset  | seconds, may be negative  | Adds to `time` immediately, shifting everything after it      |

---

## 3. Lanes

| Written | Meaning                          |
|---------|----------------------------------|
| `1`–`9` | Lanes 1–9, left to right         |
| `0`     | Lane 10 (right-most)             |
| `-1`    | The playfield (affects all lanes) |

Reading order of the digit string `1234567890` is left to right. Internally, implementations should normalize written `0` to lane `10`, so lanes sort in screen order.

### Lane select: `l<lane>`

```
l<lane>      lane ∈ { -1, 0, 1, 2, ..., 9 }
```

- Selects the target lane for the **following events in the same step**.
- Selection is **step-scoped**: at the start of every step the selection resets to `-1` (the playfield). Events with no `l` therefore target the playfield.
- `l` must appear before the events it applies to within the step. `l1/x-10:1` works, but `x-10:1/l1` targets the playfield.
- `l` does not affect notes. A note's lane is part of the note itself.
- Reserved: multi-lane selection such as `l135` is not part of this version and must be rejected.

---

## 4. Notes

```
<lane>[:<length>]
```

| Field    | Type                    | Default | Meaning                                |
|----------|-------------------------|---------|----------------------------------------|
| `lane`   | single digit `0`–`9`    | required | Target lane (`0` = lane 10)           |
| `length` | float, in beats, `≥ 0`  | `0`     | `0` = tap, `> 0` = hold                |

- Exactly one digit selects the lane. Write simultaneous notes as `1/2`, never `12`.
- Hold duration in seconds is `(60 / bpm) × length`.

Examples:

| Input       | Meaning                                         |
|-------------|-------------------------------------------------|
| `3`         | Tap on lane 3                                   |
| `3:2`       | 2-beat hold on lane 3                           |
| `1/4:0.5`   | Tap on lane 1 plus a half-beat hold on lane 4   |
| `0`         | Tap on lane 10                                  |

---

## 5. Transform events

```
<property><target>[:<length>[:<ease>]]
```

Applied to the currently selected lane (see section 3).

### Properties

| Prop | Name          | Default | Kind       | Composition (lane + playfield) | Units / meaning                                              |
|------|---------------|---------|------------|--------------------------------|--------------------------------------------------------------|
| `x`  | X position    | `0`     | offset     | added                          | pixels, `+` is right                                         |
| `y`  | Y position    | `0`     | offset     | added                          | pixels, `+` is down                                          |
| `a`  | Angle         | `0`     | offset     | added                          | degrees                                                      |
| `s`  | Scale         | `1`     | multiplier | multiplied                     | uniform scale                                                |
| `v`  | Velocity      | `1`     | multiplier | multiplied                     | scroll speed over time (see section 7)                       |
| `z`  | Scroll zoom   | `1`     | multiplier | multiplied                     | instant rescale of on-screen note distance (see section 7)   |

Every lane and the playfield start with the defaults above. Setting a property changes it relative to those defaults: offsets shift, multipliers scale.

### Fields

| Field    | Type                       | Default | Meaning                                       |
|----------|----------------------------|---------|-----------------------------------------------|
| `target` | float, may be negative     | required | **Absolute** value to reach                  |
| `length` | float, in beats, `≥ 0`     | `0`     | Tween duration; `0` = instant                 |
| `ease`   | int `0`–`3`                | `0`     | `0` linear, `1` ease-in, `2` ease-out, `3` ease-in-out |

- Targets are absolute: `l1/x-10:1` twice does not move lane 1 a further 10 pixels.
- `ease` can only be given together with `length`. For an instant change with a non-default ease, write `length` as `0` (which has no visible effect).

### Easing functions

With `t` in `[0, 1]`:

| `ease` | Name        | Function                                         |
|--------|-------------|--------------------------------------------------|
| `0`    | linear      | `t`                                              |
| `1`    | ease-in     | `t²`                                             |
| `2`    | ease-out    | `1 − (1 − t)²`                                   |
| `3`    | ease-in-out | `t < 0.5 ? 2t² : 1 − (−2t + 2)² / 2`            |

---

## 6. Sampling events (overlap rules)

Event state is a **pure function of time**. Nothing is stored between frames, so seeking, rewinding, and practice-mode scrubbing are all safe.

Each `(lane, property)` pair is an independent channel. To sample a channel at time `T`:

1. Start with `value = default`.
2. Take the channel's events sorted by start time (ties keep chart order, so the sort must be **stable**).
3. For each event in order:
   - If `event.start > T`, stop.
   - If `event.start + event.length > T` (still running): `value = lerp(value, event.target, ease(progress))`, where `progress = (T − start) / length`.
   - Otherwise (finished, or instant): `value = event.target`.

Consequences:

- **Later events win.** Once a later-starting event has finished, the channel equals its target, whatever earlier events were doing.
- **Overlapping events layer rather than replace.** A new tween interpolates *from the value the channel would have had without it*, evaluated at the current time. At the new event's start that equals the previous value, so there is no jump. If the earlier tween is still running, the new tween's start point keeps following it until it finishes.
- **Same-step instant + tween is a start value.** For `x-10,` then `x10:1` in the same step, the instant set applies first and the tween runs from `-10` to `10`. Within one step, commands are ordered left to right, for example `x-10/x10:1`.
- **Zero-length events** are instant and never divide by zero, because a zero-length event is always "finished" by the time it is reached.
- **Negative offsets** can place events out of chart order. Sorting by time (stable) defines precedence, not text order.

### Composition

A lane's effective transform at time `T` combines its own channels with the playfield's (`-1`):

```
x_eff = x_lane + x_field        s_eff = s_lane × s_field
y_eff = y_lane + y_field        v_eff = v_lane × v_field
a_eff = a_lane + a_field        z_eff = z_lane × z_field
```

Rotation pivot points and transform order (scale, then rotate, then translate, and so on) are engine-defined and should be stated in your engine docs.

---

## 7. Velocity and scroll zoom

Let `BASE` be the engine's base scroll speed in pixels per second at `v = 1`, `z = 1`.

**Velocity (`v`)** changes how fast notes travel, without disturbing notes already on screen. Distances come from the integral of velocity:

```
vEff(L, t)  = v_lane(L, t) × v_field(t)
P(L, t)     = ∫ from 0 to t of vEff(L, τ) dτ
```

**Scroll zoom (`z`)** rescales whatever is currently on screen. It is evaluated only at the current time and multiplies the whole distance.

The distance of a note on lane `L` from the judgement line at current time `now` is:

```
noteDistance = BASE × zEff(L, now) × ( P(L, noteTime) − P(L, now) )
```

Implications:

- With `v = z = 1` throughout, this reduces to `BASE × (noteTime − now)`.
- Tweening `z` produces a smooth zoom of every visible note. Tweening `v` produces a speed change that notes ride through naturally.
- `v = 0` freezes all notes in place and `v < 0` sends them backwards. Both are allowed. Engines may choose how to cull notes that end up behind the line.
- `z = 0` collapses every note onto the judgement line.
- A hold's head and tail are positioned separately using their own `noteTime` values. While a hold is being played, clamp the head to the judgement line.

**Computing `P`.** Since `v` follows the sampling rules in section 6, precompute a cumulative table per lane. Sample `vEff` at a fine resolution (for example 1–5 ms) and accumulate with the trapezoid rule. Also insert sample points at every event start and end, so instant changes are not smeared. Interpolate linearly within the table at query time.

---

## 8. Examples

### Per-lane and playfield movement

```
l1/x-10:1, l5/x10:1, l-1/y10:1,
```

1. Lane 1 moves to `x = -10` over 1 beat.
2. Lane 5 moves to `x = 10` over 1 beat.
3. The whole playfield moves to `y = 10` over 1 beat.

### Small chart

```
b140/d8/s1/1,   2,   ,   3:2/a45:1:3,   ,   4,
l2/x-20:2:2,    z1.5:0.5:2/5,   v0.5:2,   z1:0.5,
```

At 140 BPM with eighth-note steps:

- Step 0: playfield scale is set to 1 instantly, plus a tap on lane 1.
- Step 1: a tap on lane 2.
- Step 2: a rest.
- Step 3: a 2-beat hold on lane 3, plus a 1-beat ease-in-out rotation of the playfield to 45°.
- Step 4: a rest.
- Step 5: a tap on lane 4.
- Step 6: lane 2 eases out to `x = -20` over 2 beats.
- Step 7: the playfield zooms to 1.5 over half a beat (ease-out), plus a tap on lane 5.
- Step 8: playfield velocity ramps to 0.5 over 2 beats.
- Step 9: zoom returns to 1 over half a beat.

---

## 9. Errors

Parsers should reject, with the position of the offending command:

- Unknown command characters.
- Note lanes that are not a single digit, and `l` arguments other than `-1` or a single digit.
- Missing required fields (for example `x` with no target).
- `b ≤ 0`, `d < 1`, negative `length`, or `ease` outside `0`–`3`.
- More than the allowed number of `:` fields for the command.

---

## 10. Reference implementation (Python)

### Parser

```py
FIELD = -1

def parse_lane(text, allow_field=False):
    if allow_field and text == "-1":
        return FIELD
    if len(text) == 1 and text.isdigit():
        return 10 if text == "0" else int(text)
    raise ValueError(f"Invalid lane: {text!r}")

def beats(bpm, value):
    return 60 / bpm * float(value)

def parse(code):
    code = "".join(code.split())
    notes, events = [], []
    bpm, div, time = 120.0, 4, 0.0

    for step in code.split(","):
        lane = FIELD                                   # step-scoped selection
        for cmd in filter(None, step.split("/")):
            kind, args = cmd[0], cmd[1:]

            if kind.isdigit():                         # note
                parts = cmd.split(":")
                if len(parts) > 2:
                    raise ValueError(f"Bad note: {cmd!r}")
                notes.append({
                    "time": time,
                    "lane": parse_lane(parts[0]),
                    "length": beats(bpm, parts[1]) if len(parts) > 1 else 0,
                })
                continue

            if kind == "b":
                bpm = float(args)
                if bpm <= 0: raise ValueError("bpm must be > 0")
            elif kind == "d":
                div = int(args)
                if div < 1: raise ValueError("div must be >= 1")
            elif kind == "o":
                time += float(args)
            elif kind == "l":
                lane = parse_lane(args, allow_field=True)
            elif kind in "xyasvz":
                parts = args.split(":")
                if len(parts) > 3:
                    raise ValueError(f"Bad event: {cmd!r}")
                ease_id = int(parts[2]) if len(parts) > 2 else 0
                if ease_id not in (0, 1, 2, 3):
                    raise ValueError(f"Bad ease: {cmd!r}")
                events.append({
                    "type": kind,
                    "time": time,
                    "lane": lane,
                    "target": float(parts[0]),
                    "length": beats(bpm, parts[1]) if len(parts) > 1 else 0,
                    "ease": ease_id,
                })
            else:
                raise ValueError(f"Unknown command: {cmd!r}")

        time += 240 / bpm / div                         # every step, even empty

    notes.sort(key=lambda n: n["time"])                 # stable
    events.sort(key=lambda e: e["time"])                # stable
    return notes, events
```

### Sampler

```py
DEFAULTS = {"x": 0.0, "y": 0.0, "a": 0.0, "s": 1.0, "v": 1.0, "z": 1.0}

def ease(t, kind):
    if kind == 1: return t * t
    if kind == 2: return 1 - (1 - t) * (1 - t)
    if kind == 3: return 2 * t * t if t < 0.5 else 1 - (-2 * t + 2) ** 2 / 2
    return t

def lerp(a, b, t):
    return a + (b - a) * t

def build_channels(events):
    channels = {}
    for e in events:                                    # already time-sorted
        channels.setdefault((e["lane"], e["type"]), []).append(e)
    return channels

def sample(channels, lane, prop, time):
    value = DEFAULTS[prop]
    for e in channels.get((lane, prop), []):
        if e["time"] > time:
            break
        if e["time"] + e["length"] > time:              # running (length > 0)
            t = (time - e["time"]) / e["length"]
            value = lerp(value, e["target"], ease(t, e["ease"]))
        else:                                           # finished or instant
            value = e["target"]
    return value

def resolve(channels, lane, time):
    f = {k: sample(channels, FIELD, k, time) for k in DEFAULTS}
    l = {k: sample(channels, lane,  k, time) for k in DEFAULTS}
    return {
        "x": f["x"] + l["x"], "y": f["y"] + l["y"], "a": f["a"] + l["a"],
        "s": f["s"] * l["s"], "v": f["v"] * l["v"], "z": f["z"] * l["z"],
    }
```

### Velocity integration

```py
def bake_position(channels, lane, end_time, dt=0.005, extra_times=()):
    """Cumulative table of P(lane, t). extra_times: event start/end times."""
    times = sorted(set([i * dt for i in range(int(end_time / dt) + 2)]) | set(extra_times))
    table, total, prev_t, prev_v = [(0.0, 0.0)], 0.0, times[0], None

    def v_eff(t):
        return sample(channels, lane, "v", t) * sample(channels, FIELD, "v", t)

    prev_v = v_eff(times[0])
    for t in times[1:]:
        cur = v_eff(t)
        total += (prev_v + cur) / 2 * (t - prev_t)
        table.append((t, total))
        prev_t, prev_v = t, cur
    return table

def position(table, t):
    # binary search + linear interpolation between table entries
    from bisect import bisect_right
    i = bisect_right(table, (t, float("inf"))) - 1
    i = max(0, min(i, len(table) - 2))
    (t0, p0), (t1, p1) = table[i], table[i + 1]
    return p0 if t1 == t0 else lerp(p0, p1, (t - t0) / (t1 - t0))

def note_distance(BASE, channels, table, lane, note_time, now):
    z = resolve(channels, lane, now)["z"]
    return BASE * z * (position(table, note_time) - position(table, now))
```

Performance note: `sample` walks a channel's events from the start each call. That is fine for typical charts. For heavy ones, keep a per-channel cursor and cache the settled value after the last event that finished before the next one begins.

---

## 11. Open items

- **Rotation and scale pivots** (lane center, judgement point, or playfield center) and the order of transforms.
- **Angle direction** (clockwise or counter-clockwise for positive degrees).
- **`o` units.** Offset is in seconds, while every other duration is in beats. This is deliberate (it suits audio sync), but worth keeping in mind.
- **Multi-lane select** (`l135`) is reserved for a future version.
- **Hold-note judgement** while `v` or `z` are changing.
- **Possible future extensions:** time-signature or measure markers, note types (flick, mine), and comments.