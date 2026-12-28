import { describe, expect, it } from 'vitest';
import { computePreviewFrame, createPreviewContext } from '../preview/previewModel';
import { parseNotation } from './parser';
import { ParsedChart } from './types';

const parseOk = (code: string): ParsedChart => {
    const result = parseNotation(code);
    if (!result.ok)
    {
        throw new Error(`Expected valid notation, got: ${result.diagnostic.message}`);
    }
    return result.chart;
};

const SMALL_CHART = `b140/d8/s1/1,   2,   ,   3:2/a45:1:3,   ,   4,
l2/x-20:2:2,    z1.5:0.5:2/5,   v0.5:2,   z1:0.5,`;

const MOVEMENT_CHART = 'l1/x-10:1, l5/x10:1, l-1/y10:1,';

describe('spec examples', () => {
    it('parses the small chart example', () => {
        const chart = parseOk(SMALL_CHART);
        const step = 240 / 140 / 8;

        expect(chart.notes).toHaveLength(5);
        expect(chart.notes.map((note) => note.lane)).toEqual([1, 2, 3, 4, 5]);
        expect(chart.notes[0].time).toBeCloseTo(0);
        expect(chart.notes[1].time).toBeCloseTo(step);
        expect(chart.notes[2].time).toBeCloseTo(3 * step);
        expect(chart.notes[2].length).toBeCloseTo((60 / 140) * 2);
        expect(chart.notes[3].time).toBeCloseTo(5 * step);
        expect(chart.notes[4].time).toBeCloseTo(7 * step);

        expect(chart.events).toHaveLength(6);
        expect(chart.events[0]).toMatchObject({ type: 's', lane: -1, target: 1, length: 0 });
        expect(chart.events[1]).toMatchObject({ type: 'a', lane: -1, target: 45, ease: 3 });
        expect(chart.events[1].time).toBeCloseTo(3 * step);
        expect(chart.events[1].length).toBeCloseTo((60 / 140) * 1);
        expect(chart.events[2]).toMatchObject({ type: 'x', lane: 2, target: -20, ease: 2 });
        expect(chart.events[2].time).toBeCloseTo(6 * step);
        expect(chart.events[2].length).toBeCloseTo((60 / 140) * 2);
        expect(chart.events[3]).toMatchObject({ type: 'z', lane: -1, target: 1.5, ease: 2 });
        expect(chart.events[3].time).toBeCloseTo(7 * step);
        expect(chart.events[3].length).toBeCloseTo((60 / 140) * 0.5);
        expect(chart.events[4]).toMatchObject({ type: 'v', lane: -1, target: 0.5, ease: 0 });
        expect(chart.events[4].time).toBeCloseTo(8 * step);
        expect(chart.events[4].length).toBeCloseTo((60 / 140) * 2);
        expect(chart.events[5]).toMatchObject({ type: 'z', lane: -1, target: 1, ease: 0 });
        expect(chart.events[5].time).toBeCloseTo(9 * step);
        expect(chart.events[5].length).toBeCloseTo((60 / 140) * 0.5);
        expect(chart.duration).toBeCloseTo(Math.max(10 * step, 8 * step + (60 / 140) * 2));
    });

    it('renders the small chart example in the expected lanes at time 0', () => {
        const chart = parseOk(SMALL_CHART);
        const frame = computePreviewFrame(createPreviewContext(chart, 'Single'), 0);

        expect(frame.notes.map((note) => note.lane)).toEqual([1, 2, 3]);
        expect(frame.notes[0].headY).toBeCloseTo(190);
        expect(frame.notes[1].headY).toBeCloseTo(190 - 240 * (240 / 140 / 8));
        expect(frame.notes[2].kind).toBe('hold');
    });

    it('parses and samples the per-lane and playfield movement example', () => {
        const chart = parseOk(MOVEMENT_CHART);

        expect(chart.events).toHaveLength(3);
        expect(chart.events[0]).toMatchObject({ type: 'x', lane: 1, target: -10 });
        expect(chart.events[1]).toMatchObject({ type: 'x', lane: 5, target: 10 });
        expect(chart.events[2]).toMatchObject({ type: 'y', lane: -1, target: 10 });

        const context = createPreviewContext(chart, 'Single');

        const atHalf = computePreviewFrame(context, 0.5);
        expect(atHalf.lanes[0].transform.x).toBeCloseTo(-10);
        expect(atHalf.lanes[4].transform.x).toBeCloseTo(0);
        expect(atHalf.playfield.y).toBeCloseTo(0);

        const atThreeQuarters = computePreviewFrame(context, 0.75);
        expect(atThreeQuarters.lanes[4].transform.x).toBeCloseTo(5);

        const atOneAndQuarter = computePreviewFrame(context, 1.25);
        expect(atOneAndQuarter.lanes[4].transform.x).toBeCloseTo(10);
        expect(atOneAndQuarter.playfield.y).toBeCloseTo(5);

        const atEnd = computePreviewFrame(context, 1.5);
        expect(atEnd.playfield.y).toBeCloseTo(10);
    });

    it('ignores lanes 6-10 in Single mode and includes them in Double mode', () => {
        const chart = parseOk('l1/x10/l6/x20/l-1/y5/1/6');
        const single = computePreviewFrame(createPreviewContext(chart, 'Single'), 1);
        const double = computePreviewFrame(createPreviewContext(chart, 'Double'), 1);

        expect(single.notes.map((note) => note.lane)).toEqual([1]);
        expect(single.lanes).toHaveLength(5);
        expect(single.lanes[0].transform).toMatchObject({ x: 10, y: 5 });

        expect(double.notes.map((note) => note.lane)).toEqual([1, 6]);
        expect(double.lanes).toHaveLength(10);
        expect(double.lanes[0].transform).toMatchObject({ x: 10, y: 5 });
        expect(double.lanes[5].transform).toMatchObject({ x: 20, y: 5 });
    });
});
