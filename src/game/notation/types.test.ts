import { describe, expect, it } from 'vitest';
import {
    DEFAULT_PROPERTIES,
    EASE_IDS,
    FIELD_LANE,
    PROPERTY_NAMES
} from './types';

describe('notation domain types', () => {
    it('defines the playfield lane constant', () => {
        expect(FIELD_LANE).toBe(-1);
    });

    it('defines the default property values from the spec', () => {
        expect(DEFAULT_PROPERTIES).toEqual({
            x: 0,
            y: 0,
            a: 0,
            s: 1,
            v: 1,
            z: 1
        });
        expect(PROPERTY_NAMES).toEqual(['x', 'y', 'a', 's', 'v', 'z']);
    });

    it('defines the supported easing ids', () => {
        expect(EASE_IDS).toEqual([0, 1, 2, 3]);
    });
});
