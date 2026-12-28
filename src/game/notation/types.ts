export type Lane = -1 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type PropertyName = 'x' | 'y' | 'a' | 's' | 'v' | 'z';

export type EaseId = 0 | 1 | 2 | 3;

export const FIELD_LANE = -1 as const;

export const PROPERTY_NAMES: readonly PropertyName[] = ['x', 'y', 'a', 's', 'v', 'z'];

export const EASE_IDS: readonly EaseId[] = [0, 1, 2, 3];

export const DEFAULT_PROPERTIES: Readonly<Record<PropertyName, number>> = {
    x: 0,
    y: 0,
    a: 0,
    s: 1,
    v: 1,
    z: 1
};

export interface SourceLocation {
    /** 1-based line number in the original source. */
    line: number;
    /** 1-based column number in the original source. */
    column: number;
    /** Zero-based character offset in the original source. */
    offset: number;
}

export interface Note {
    /** Start time in seconds. */
    time: number;
    lane: Lane;
    /** Hold duration in seconds. Zero for a tap. */
    length: number;
}

export interface TransformEvent {
    type: PropertyName;
    /** Start time in seconds. */
    time: number;
    lane: Lane;
    /** Absolute target value. */
    target: number;
    /** Tween duration in seconds. Zero for an instant change. */
    length: number;
    ease: EaseId;
}

export interface ParsedChart {
    notes: Note[];
    events: TransformEvent[];
    /** End of the chart in seconds (last step boundary or last note/event end). */
    duration: number;
}

export interface ParseDiagnostic {
    message: string;
    line: number;
    column: number;
    command: string;
    offset: number;
}

export type ParseResult =
    | { ok: true; chart: ParsedChart }
    | { ok: false; diagnostic: ParseDiagnostic };
