import { describe, expect, it } from 'vitest';
import { buildChannels } from './sampler';
import { FIELD_LANE, Lane, PropertyName, TransformEvent } from './types';
import {
    BASE_SCROLL_SPEED,
    bakeVelocityTable,
    noteDistance,
    position
} from './velocity';

const event = (
    type: PropertyName,
    target: number,
    time = 0,
    length = 0,
    lane: Lane = FIELD_LANE
): TransformEvent => ({ type, target, time, length, lane, ease: 0 });

describe('velocity integration', () => {
    it('reduces to BASE * (noteTime - now) when v = z = 1', () => {
        const channels = buildChannels([]);
        const table = bakeVelocityTable(channels, 1, 2);

        expect(position(table, 0)).toBeCloseTo(0);
        expect(position(table, 0.5)).toBeCloseTo(0.5);
        expect(position(table, 1.5)).toBeCloseTo(1.5);

        expect(noteDistance(BASE_SCROLL_SPEED, channels, table, 1, 1, 0)).toBeCloseTo(240);
        expect(noteDistance(BASE_SCROLL_SPEED, channels, table, 1, 1, 0.5)).toBeCloseTo(120);
    });

    it('integrates a velocity tween with the trapezoid rule', () => {
        const channels = buildChannels([event('v', 2, 0, 1)]);
        const table = bakeVelocityTable(channels, 1, 1);

        expect(position(table, 0.5)).toBeCloseTo(0.625);
        expect(position(table, 1)).toBeCloseTo(1.5);
        expect(noteDistance(BASE_SCROLL_SPEED, channels, table, 1, 1, 0)).toBeCloseTo(360);
    });

    it('does not smear instant velocity changes', () => {
        const channels = buildChannels([event('v', 0, 0.5, 0)]);
        const table = bakeVelocityTable(channels, 1, 1, 0.005, [0.5]);

        expect(position(table, 0.5)).toBeCloseTo(0.5);
        expect(position(table, 1)).toBeCloseTo(0.5);
    });

    it('freezes notes when v = 0', () => {
        const channels = buildChannels([event('v', 0, 0, 0)]);
        const table = bakeVelocityTable(channels, 1, 2);

        expect(position(table, 1)).toBeCloseTo(0);
        expect(noteDistance(BASE_SCROLL_SPEED, channels, table, 1, 1, 0)).toBeCloseTo(0);
        expect(noteDistance(BASE_SCROLL_SPEED, channels, table, 1, 1, 0.5)).toBeCloseTo(0);
    });

    it('reverses notes when v < 0', () => {
        const channels = buildChannels([event('v', -1, 0, 0)]);
        const table = bakeVelocityTable(channels, 1, 2);

        expect(position(table, 1)).toBeCloseTo(-1);
        expect(noteDistance(BASE_SCROLL_SPEED, channels, table, 1, 1, 0)).toBeCloseTo(-240);
        expect(noteDistance(BASE_SCROLL_SPEED, channels, table, 1, 1, 0.5)).toBeCloseTo(-120);
    });

    it('collapses notes onto the judgement line when z = 0', () => {
        const channels = buildChannels([event('z', 0, 0, 0)]);
        const table = bakeVelocityTable(channels, 1, 2);

        expect(noteDistance(BASE_SCROLL_SPEED, channels, table, 1, 1, 0)).toBeCloseTo(0);
    });

    it('multiplies distance by z', () => {
        const channels = buildChannels([event('z', 2, 0, 0)]);
        const table = bakeVelocityTable(channels, 1, 2);

        expect(noteDistance(BASE_SCROLL_SPEED, channels, table, 1, 1, 0)).toBeCloseTo(480);
    });

    it('multiplies lane and playfield velocity', () => {
        const channels = buildChannels([
            event('v', 0.5, 0, 0, FIELD_LANE),
            event('v', 2, 0, 0, 1)
        ]);
        const table = bakeVelocityTable(channels, 1, 2);
        const otherLane = bakeVelocityTable(channels, 2, 2);

        expect(position(table, 1)).toBeCloseTo(1);
        expect(position(otherLane, 1)).toBeCloseTo(0.5);
    });

    it('supports negative times without NaN', () => {
        const channels = buildChannels([]);
        const table = bakeVelocityTable(channels, 1, 1, 0.005, [-0.5]);

        expect(Number.isNaN(position(table, -0.5))).toBe(false);
        expect(position(table, -0.5)).toBeCloseTo(-0.5);
        expect(position(table, -1)).toBeCloseTo(-1);
        expect(noteDistance(BASE_SCROLL_SPEED, channels, table, 1, -0.25, -0.5)).toBeCloseTo(60);
    });

    it('uses separate note times for hold heads and tails', () => {
        const channels = buildChannels([]);
        const table = bakeVelocityTable(channels, 1, 3);

        const head = noteDistance(BASE_SCROLL_SPEED, channels, table, 1, 1, 0.5);
        const tail = noteDistance(BASE_SCROLL_SPEED, channels, table, 1, 2, 0.5);

        expect(head).toBeCloseTo(120);
        expect(tail).toBeCloseTo(360);
    });
});
