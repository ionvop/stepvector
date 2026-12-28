import { describe, expect, it } from 'vitest';
import { parseNotation } from './parser';
import { FIELD_LANE, ParsedChart } from './types';

const parseOk = (code: string): ParsedChart => {
    const result = parseNotation(code);
    if (!result.ok)
    {
        throw new Error(`Expected valid notation, got: ${result.diagnostic.message}`);
    }
    return result.chart;
};

describe('notation parser', () => {
    it('parses notes, holds, directives, lane selects, and events', () => {
        const chart = parseOk('b140/d8/l1/x-10:1:2/1:2, l0/y5, 0, l-1/a45:0.5:3, s2, v0.5:1, z1.5:0.25:1');

        expect(chart.notes).toHaveLength(2);
        expect(chart.notes[0]).toMatchObject({ lane: 1, time: 0 });
        expect(chart.notes[0].length).toBeCloseTo((60 / 140) * 2);
        expect(chart.notes[1]).toMatchObject({ lane: 10, time: 2 * (240 / 140 / 8) });

        expect(chart.events).toHaveLength(6);
        expect(chart.events[0]).toMatchObject({
            type: 'x',
            lane: 1,
            target: -10,
            ease: 2
        });
        expect(chart.events[0].length).toBeCloseTo((60 / 140) * 1);
        expect(chart.events[1]).toMatchObject({ type: 'y', lane: 10, target: 5, length: 0, ease: 0 });
        expect(chart.events[2]).toMatchObject({ type: 'a', lane: FIELD_LANE, target: 45, ease: 3 });
        expect(chart.events[3]).toMatchObject({ type: 's', lane: FIELD_LANE, target: 2, length: 0 });
        expect(chart.events[4]).toMatchObject({ type: 'v', lane: FIELD_LANE, target: 0.5 });
        expect(chart.events[5]).toMatchObject({ type: 'z', lane: FIELD_LANE, target: 1.5, ease: 1 });
    });

    it('normalizes written lane 0 to lane 10 and keeps the playfield as -1', () => {
        const chart = parseOk('0, l0/x1, l-1/y2');

        expect(chart.notes[0].lane).toBe(10);
        expect(chart.events[0].lane).toBe(10);
        expect(chart.events[1].lane).toBe(FIELD_LANE);
    });

    it('uses 240 / (bpm * div) for step duration and applies b/d to the current step', () => {
        const chart = parseOk('b180/d8/1, 2');

        expect(chart.notes[0].time).toBe(0);
        expect(chart.notes[1].time).toBeCloseTo(240 / 180 / 8);
        expect(chart.duration).toBeCloseTo(2 * (240 / 180 / 8));
    });

    it('converts lengths to seconds at parse time using the current bpm', () => {
        const chart = parseOk('b120/1:2, b60/2:2');

        expect(chart.notes[0].length).toBeCloseTo(1);
        expect(chart.notes[1].time).toBeCloseTo(0.5);
        expect(chart.notes[1].length).toBeCloseTo(2);
    });

    it('shifts time immediately with o and keeps negative times', () => {
        const chart = parseOk('o-0.25/1, 2');

        expect(chart.notes[0].time).toBeCloseTo(-0.25);
        expect(chart.notes[1].time).toBeCloseTo(0.25);
    });

    it('advances time for empty and directive-only steps', () => {
        const rests = parseOk(',,1');
        expect(rests.notes[0].time).toBeCloseTo(1);

        const directiveOnly = parseOk('b140/d8, 1');
        expect(directiveOnly.notes[0].time).toBeCloseTo(240 / 140 / 8);
    });

    it('treats the final comma as optional without creating an extra step', () => {
        const withoutComma = parseOk('1');
        const withComma = parseOk('1,');
        expect(withComma.notes).toEqual(withoutComma.notes);
        expect(withComma.duration).toBeCloseTo(withoutComma.duration);
        expect(withComma.duration).toBeCloseTo(0.5);

        const twoSteps = parseOk('1,,');
        expect(twoSteps.notes).toHaveLength(1);
        expect(twoSteps.duration).toBeCloseTo(1);

        const twoRests = parseOk(',,');
        expect(twoRests.notes).toHaveLength(0);
        expect(twoRests.duration).toBeCloseTo(1);

        const oneRest = parseOk(',');
        expect(oneRest.duration).toBeCloseTo(0.5);

        const empty = parseOk('');
        expect(empty.notes).toHaveLength(0);
        expect(empty.events).toHaveLength(0);
        expect(empty.duration).toBe(0);
    });

    it('resets lane selection at every step and only affects following events', () => {
        const chart = parseOk('l1/x-10:1, x10:1, l2/x1:1/x2:1, x-10:1/l1');

        expect(chart.events.map((event) => event.lane)).toEqual([1, FIELD_LANE, 2, 2, FIELD_LANE]);
    });

    it('does not let lane selection affect notes', () => {
        const chart = parseOk('l1/2');

        expect(chart.notes[0].lane).toBe(2);
    });

    it('rejects multi-lane selects and invalid lanes', () => {
        for (const code of ['l135', 'l10', 'l-2', 'l', '12', '1:2:3'])
        {
            const result = parseNotation(code);
            expect(result.ok, code).toBe(false);
        }
    });

    it('reports diagnostics with command text and original line/column', () => {
        const result = parseNotation('1,\n  2,\n  q');
        expect(result.ok).toBe(false);
        if (!result.ok)
        {
            expect(result.diagnostic.command).toBe('q');
            expect(result.diagnostic.line).toBe(3);
            expect(result.diagnostic.column).toBe(3);
            expect(result.diagnostic.message).toContain('Unknown command');
        }
    });

    it('reports diagnostics for malformed commands', () => {
        const cases: Array<[string, string]> = [
            ['x', 'Missing event target'],
            ['x10:1:1:1', 'Too many fields'],
            ['x10::1', 'Missing event length'],
            ['x10:1:4', 'ease must be between 0 and 3'],
            ['x10:1:1.5', 'Invalid ease'],
            ['b0', 'bpm must be > 0'],
            ['b-1', 'bpm must be > 0'],
            ['b', 'Missing bpm'],
            ['d0', 'div must be >= 1'],
            ['d4.5', 'Invalid divisor'],
            ['1:-1', 'Note length must be >= 0'],
            ['1:abc', 'Invalid note length'],
            ['1:', 'Missing note length'],
            ['x10:-1', 'Event length must be >= 0'],
            ['l135', 'Invalid lane']
        ];

        for (const [code, expected] of cases)
        {
            const result = parseNotation(code);
            expect(result.ok, code).toBe(false);
            if (!result.ok)
            {
                expect(result.diagnostic.message, code).toContain(expected);
                expect(result.diagnostic.command, code).toBe(code);
                expect(result.diagnostic.line, code).toBe(1);
                expect(result.diagnostic.column, code).toBe(1);
            }
        }
    });

    it('ignores whitespace while preserving diagnostic positions', () => {
        const chart = parseOk('b140 / d8 /\n 1 : 2');
        expect(chart.notes[0].lane).toBe(1);
        expect(chart.notes[0].length).toBeCloseTo((60 / 140) * 2);

        const result = parseNotation('1,\n  x 10 : 1 : 9');
        expect(result.ok).toBe(false);
        if (!result.ok)
        {
            expect(result.diagnostic.line).toBe(2);
            expect(result.diagnostic.column).toBe(3);
            expect(result.diagnostic.command).toBe('x10:1:9');
        }
    });

    it('stably sorts notes and events by time', () => {
        const chart = parseOk('1, o-1/2, 3/4');

        expect(chart.notes.map((note) => note.lane)).toEqual([2, 1, 3, 4]);
        expect(chart.notes[0].time).toBeCloseTo(-0.5);
        expect(chart.notes[1].time).toBeCloseTo(0);
        expect(chart.notes[2].time).toBeCloseTo(0);
        expect(chart.notes[3].time).toBeCloseTo(0);

        const events = parseOk('x1/x2, o-1/x3, x4');
        expect(events.events.map((event) => event.target)).toEqual([3, 1, 2, 4]);
    });

    it('accepts instant events with an explicit zero length and ease', () => {
        const chart = parseOk('x10:0:2');
        expect(chart.events[0]).toMatchObject({ target: 10, length: 0, ease: 2 });
    });
});
