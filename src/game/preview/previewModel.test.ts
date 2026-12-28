import { describe, expect, it } from 'vitest';
import { parseNotation } from '../notation/parser';
import { ParsedChart } from '../notation/types';
import { getPreviewGeometry } from './geometry';
import {
    computePreviewFrame,
    createPreviewContext,
    transformPoint
} from './previewModel';

const parseOk = (code: string): ParsedChart => {
    const result = parseNotation(code);
    if (!result.ok)
    {
        throw new Error(`Expected valid notation, got: ${result.diagnostic.message}`);
    }
    return result.chart;
};

describe('preview geometry', () => {
    it('matches the existing Single playfield layout', () => {
        const geometry = getPreviewGeometry('Single');

        expect(geometry.lanes).toHaveLength(5);
        expect(geometry.judgementY).toBe(190);
        expect(geometry.lanes[0]).toMatchObject({ lane: 1, centerX: 444, width: 80 });
        expect(geometry.lanes[4]).toMatchObject({ lane: 5, centerX: 836, width: 80 });
        expect(geometry.lanes[1].centerX - geometry.lanes[0].centerX).toBe(98);
    });

    it('matches the existing Double playfield layout', () => {
        const geometry = getPreviewGeometry('Double');

        expect(geometry.lanes).toHaveLength(10);
        expect(geometry.lanes[0]).toMatchObject({ lane: 1, centerX: 199, width: 80 });
        expect(geometry.lanes[4]).toMatchObject({ lane: 5, centerX: 591, width: 80 });
        expect(geometry.lanes[5]).toMatchObject({ lane: 6, centerX: 689, width: 80 });
        expect(geometry.lanes[9]).toMatchObject({ lane: 10, centerX: 1081, width: 80 });
        expect(geometry.lanes[5].centerX - geometry.lanes[4].centerX).toBe(98);
    });
});

describe('preview model', () => {
    it('filters lanes 6-10 in Single mode while keeping playfield events', () => {
        const chart = parseOk('l1/x10/l6/x20/l-1/y5/1/5/6/0');
        const single = createPreviewContext(chart, 'Single');
        const singleFrame = computePreviewFrame(single, 1);

        expect(singleFrame.lanes.map((lane) => lane.lane)).toEqual([1, 2, 3, 4, 5]);
        expect(singleFrame.notes.map((note) => note.lane)).toEqual([1, 5]);
        expect(singleFrame.lanes[0].transform).toMatchObject({ x: 10, y: 5 });
        expect(singleFrame.lanes[4].transform).toMatchObject({ x: 0, y: 5 });

        const double = createPreviewContext(chart, 'Double');
        const doubleFrame = computePreviewFrame(double, 1);

        expect(doubleFrame.lanes.map((lane) => lane.lane)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
        expect(doubleFrame.notes.map((note) => note.lane)).toEqual([1, 5, 6, 10]);
        expect(doubleFrame.lanes[5].transform).toMatchObject({ x: 20, y: 5 });
    });

    it('computes effective lane transforms and combined matrices', () => {
        const chart = parseOk('l-1/x10/y5/a30/s2, l1/x5/y-2/a15/s3');
        const frame = computePreviewFrame(createPreviewContext(chart, 'Single'), 1);
        const lane1 = frame.lanes[0];

        expect(lane1.transform).toMatchObject({ x: 15, y: 3, a: 45, s: 6 });
        expect(frame.playfield).toMatchObject({ x: 10, y: 5, a: 30, s: 2 });
    });

    it('applies lane translation around the lane judgement pivot', () => {
        const chart = parseOk('l1/x10/y5');
        const frame = computePreviewFrame(createPreviewContext(chart, 'Single'), 0.5);
        const matrix = frame.lanes[0].transform.matrix;

        expect(transformPoint(matrix, 444, 190)).toEqual({ x: 454, y: 195 });
        expect(transformPoint(matrix, 444, 100)).toEqual({ x: 454, y: 105 });
    });

    it('applies playfield translation to every lane', () => {
        const chart = parseOk('l-1/x10/y5');
        const frame = computePreviewFrame(createPreviewContext(chart, 'Single'), 0.5);

        expect(transformPoint(frame.lanes[0].transform.matrix, 444, 190)).toEqual({ x: 454, y: 195 });
        expect(transformPoint(frame.lanes[4].transform.matrix, 836, 190)).toEqual({ x: 846, y: 195 });
    });

    it('rotates the playfield around its center on the judgement line', () => {
        const chart = parseOk('l-1/a90');
        const frame = computePreviewFrame(createPreviewContext(chart, 'Single'), 0.5);
        const point = transformPoint(frame.lanes[0].transform.matrix, 444, 190);

        expect(point.x).toBeCloseTo(640);
        expect(point.y).toBeCloseTo(-6);
    });

    it('scales the playfield around its center on the judgement line', () => {
        const chart = parseOk('l-1/s2');
        const frame = computePreviewFrame(createPreviewContext(chart, 'Single'), 0.5);
        const point = transformPoint(frame.lanes[0].transform.matrix, 444, 190);

        expect(point.x).toBeCloseTo(248);
        expect(point.y).toBeCloseTo(190);
    });

    it('rotates and scales a lane around its own judgement pivot', () => {
        const rotated = parseOk('l1/a90');
        const rotatedFrame = computePreviewFrame(createPreviewContext(rotated, 'Single'), 0.5);
        const rotatedPoint = transformPoint(rotatedFrame.lanes[0].transform.matrix, 444, 100);

        expect(rotatedPoint.x).toBeCloseTo(534);
        expect(rotatedPoint.y).toBeCloseTo(190);

        const scaled = parseOk('l1/s2');
        const scaledFrame = computePreviewFrame(createPreviewContext(scaled, 'Single'), 0.5);
        const scaledPoint = transformPoint(scaledFrame.lanes[0].transform.matrix, 444, 100);

        expect(scaledPoint.x).toBeCloseTo(444);
        expect(scaledPoint.y).toBeCloseTo(10);
    });

    it('positions notes using BASE scroll speed', () => {
        const chart = parseOk('1, 2');
        const context = createPreviewContext(chart, 'Single');

        const atZero = computePreviewFrame(context, 0);
        expect(atZero.notes).toHaveLength(2);
        expect(atZero.notes[0]).toMatchObject({ lane: 1, headY: 190, tailY: 190, kind: 'tap' });
        expect(atZero.notes[1]).toMatchObject({ lane: 2, headY: 70, tailY: 70 });

        const atQuarter = computePreviewFrame(context, 0.25);
        expect(atQuarter.notes[0].headY).toBeCloseTo(250);
        expect(atQuarter.notes[1].headY).toBeCloseTo(130);
    });

    it('culls notes outside the viewport', () => {
        const chart = parseOk('1, 2, 3');
        const context = createPreviewContext(chart, 'Single');

        const atZero = computePreviewFrame(context, 0);
        expect(atZero.notes.map((note) => note.lane)).toEqual([1, 2]);

        const atHalf = computePreviewFrame(context, 0.5);
        expect(atHalf.notes.map((note) => note.lane)).toEqual([1, 2, 3]);

        const atTen = computePreviewFrame(context, 10);
        expect(atTen.notes).toHaveLength(0);
    });

    it('positions hold heads and tails separately and clamps active heads', () => {
        const chart = parseOk('1:1');
        const context = createPreviewContext(chart, 'Single');

        const atStart = computePreviewFrame(context, 0);
        expect(atStart.notes[0]).toMatchObject({
            kind: 'hold',
            active: true,
            headDistance: 0,
            headY: 190,
            tailY: 70
        });

        const mid = computePreviewFrame(context, 0.25);
        expect(mid.notes[0]).toMatchObject({ active: true, headY: 190 });
        expect(mid.notes[0].tailY).toBeCloseTo(130);

        const atEnd = computePreviewFrame(context, 0.5);
        expect(atEnd.notes[0]).toMatchObject({ active: true, headY: 190 });
        expect(atEnd.notes[0].tailY).toBeCloseTo(190);

        const after = computePreviewFrame(context, 0.75);
        expect(after.notes[0]).toMatchObject({ active: false });
        expect(after.notes[0].headY).toBeCloseTo(370);
        expect(after.notes[0].tailY).toBeCloseTo(250);
    });

    it('handles v = 0, v < 0, and z = 0', () => {
        const frozen = createPreviewContext(parseOk('v0, 1'), 'Single');
        expect(computePreviewFrame(frozen, 0.25).notes[0].headY).toBeCloseTo(190);
        expect(computePreviewFrame(frozen, 1).notes[0].headY).toBeCloseTo(190);

        const reversed = createPreviewContext(parseOk('v-1, 1'), 'Single');
        expect(computePreviewFrame(reversed, 0.25).notes[0].headY).toBeCloseTo(250);
        expect(computePreviewFrame(reversed, 0).notes[0].headY).toBeCloseTo(310);

        const collapsed = createPreviewContext(parseOk('z0, 1'), 'Single');
        expect(computePreviewFrame(collapsed, 0.25).notes[0].headY).toBeCloseTo(190);
    });

    it('keeps a stable draw order for notes at the same time', () => {
        const chart = parseOk('1/2, 3');
        const frame = computePreviewFrame(createPreviewContext(chart, 'Single'), 0);

        expect(frame.notes.map((note) => note.lane)).toEqual([1, 2, 3]);
    });

    it('applies playfield events in Single mode', () => {
        const chart = parseOk('l-1/y10, 1');
        const frame = computePreviewFrame(createPreviewContext(chart, 'Single'), 1);

        expect(frame.lanes[0].transform.y).toBe(10);
        expect(frame.notes[0].lane).toBe(1);
    });
});
