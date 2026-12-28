import { describe, expect, it } from 'vitest';
import {
    buildChannels,
    ease,
    lerp,
    resolveLane,
    sampleChannel
} from './sampler';
import { EaseId, FIELD_LANE, Lane, PropertyName, TransformEvent } from './types';

const event = (
    type: PropertyName,
    target: number,
    time = 0,
    length = 0,
    lane: Lane = 1,
    easeId: EaseId = 0
): TransformEvent => ({ type, target, time, length, lane, ease: easeId });

describe('sampler', () => {
    it('implements the spec easing functions', () => {
        expect(ease(0.5, 0)).toBeCloseTo(0.5);
        expect(ease(0.5, 1)).toBeCloseTo(0.25);
        expect(ease(0.5, 2)).toBeCloseTo(0.75);
        expect(ease(0.25, 3)).toBeCloseTo(0.125);
        expect(ease(0.5, 3)).toBeCloseTo(0.5);
        expect(ease(0.75, 3)).toBeCloseTo(0.875);
    });

    it('lerps between values', () => {
        expect(lerp(0, 10, 0.25)).toBeCloseTo(2.5);
        expect(lerp(-10, 10, 0.5)).toBeCloseTo(0);
        expect(lerp(5, 5, 0.7)).toBeCloseTo(5);
    });

    it('starts from the property defaults', () => {
        const channels = buildChannels([]);
        expect(sampleChannel(channels, 1, 'x', 0)).toBe(0);
        expect(sampleChannel(channels, 1, 's', 0)).toBe(1);
        expect(sampleChannel(channels, 1, 'v', 0)).toBe(1);
        expect(sampleChannel(channels, 1, 'z', 0)).toBe(1);
    });

    it('samples running tweens with each easing function', () => {
        const linear = buildChannels([event('x', 10, 0, 2, 1, 0)]);
        expect(sampleChannel(linear, 1, 'x', 1)).toBeCloseTo(5);

        const easeIn = buildChannels([event('x', 10, 0, 2, 1, 1)]);
        expect(sampleChannel(easeIn, 1, 'x', 1)).toBeCloseTo(2.5);

        const easeOut = buildChannels([event('x', 10, 0, 2, 1, 2)]);
        expect(sampleChannel(easeOut, 1, 'x', 1)).toBeCloseTo(7.5);

        const easeInOut = buildChannels([event('x', 10, 0, 2, 1, 3)]);
        expect(sampleChannel(easeInOut, 1, 'x', 1)).toBeCloseTo(5);
    });

    it('holds the target after a tween finishes', () => {
        const channels = buildChannels([event('x', 10, 0, 2)]);
        expect(sampleChannel(channels, 1, 'x', 3)).toBe(10);
    });

    it('treats zero-length events as instant', () => {
        const channels = buildChannels([event('x', 10, 0, 0)]);
        expect(sampleChannel(channels, 1, 'x', -0.1)).toBe(0);
        expect(sampleChannel(channels, 1, 'x', 0)).toBe(10);
        expect(sampleChannel(channels, 1, 'x', 1)).toBe(10);
    });

    it('layers overlapping tweens instead of replacing them', () => {
        const channels = buildChannels([
            event('x', 10, 0, 2),
            event('x', 20, 1, 2)
        ]);

        expect(sampleChannel(channels, 1, 'x', 1.5)).toBeCloseTo(10.625);
        expect(sampleChannel(channels, 1, 'x', 2)).toBeCloseTo(15);
        expect(sampleChannel(channels, 1, 'x', 3)).toBeCloseTo(20);
    });

    it('uses a same-step instant as the start value for a following tween', () => {
        const channels = buildChannels([
            event('x', -10, 0, 0),
            event('x', 10, 0, 1)
        ]);

        expect(sampleChannel(channels, 1, 'x', 0)).toBeCloseTo(-10);
        expect(sampleChannel(channels, 1, 'x', 0.5)).toBeCloseTo(0);
        expect(sampleChannel(channels, 1, 'x', 1)).toBeCloseTo(10);
    });

    it('sorts events by time while keeping chart order for ties', () => {
        const channels = buildChannels([
            event('x', 10, 1),
            event('x', 20, -1),
            event('x', 30, 0),
            event('x', 40, 0)
        ]);

        expect(sampleChannel(channels, 1, 'x', 0)).toBe(40);
        expect(sampleChannel(channels, 1, 'x', 0.5)).toBe(40);
        expect(sampleChannel(channels, 1, 'x', 1)).toBe(10);
    });

    it('composes lane and playfield channels', () => {
        const channels = buildChannels([
            event('x', 10, 0, 0, FIELD_LANE),
            event('y', 5, 0, 0, FIELD_LANE),
            event('a', 30, 0, 0, FIELD_LANE),
            event('s', 2, 0, 0, FIELD_LANE),
            event('v', 0.5, 0, 0, FIELD_LANE),
            event('z', 3, 0, 0, FIELD_LANE),
            event('x', 5, 0, 0, 1),
            event('y', -2, 0, 0, 1),
            event('a', 15, 0, 0, 1),
            event('s', 3, 0, 0, 1),
            event('v', 2, 0, 0, 1),
            event('z', 2, 0, 0, 1)
        ]);

        expect(resolveLane(channels, 1, 1)).toEqual({
            x: 15,
            y: 3,
            a: 45,
            s: 6,
            v: 1,
            z: 6
        });
    });

    it('returns only playfield values when resolving the playfield itself', () => {
        const channels = buildChannels([
            event('x', 10, 0, 0, FIELD_LANE),
            event('s', 2, 0, 0, FIELD_LANE)
        ]);

        expect(resolveLane(channels, FIELD_LANE, 1)).toMatchObject({ x: 10, s: 2 });
    });

    it('keeps lanes independent', () => {
        const channels = buildChannels([
            event('x', 10, 0, 0, 1),
            event('x', 20, 0, 0, 2)
        ]);

        expect(sampleChannel(channels, 1, 'x', 1)).toBe(10);
        expect(sampleChannel(channels, 2, 'x', 1)).toBe(20);
        expect(sampleChannel(channels, 3, 'x', 1)).toBe(0);
    });
});
