import {
    DEFAULT_PROPERTIES,
    EaseId,
    FIELD_LANE,
    Lane,
    PropertyName,
    TransformEvent
} from './types';

export type ChannelMap = Map<string, TransformEvent[]>;

export interface ResolvedTransform {
    x: number;
    y: number;
    a: number;
    s: number;
    v: number;
    z: number;
}

export const channelKey = (lane: Lane, prop: PropertyName): string => `${lane}:${prop}`;

export const ease = (t: number, kind: EaseId): number => {
    switch (kind)
    {
        case 1:
            return t * t;
        case 2:
            return 1 - (1 - t) * (1 - t);
        case 3:
            return t < 0.5
                ? 2 * t * t
                : 1 - ((-2 * t + 2) ** 2) / 2;
        default:
            return t;
    }
};

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const buildChannels = (events: readonly TransformEvent[]): ChannelMap => {
    const channels: ChannelMap = new Map();
    const sorted = events
        .map((event, index) => ({ event, index }))
        .sort((a, b) => (a.event.time - b.event.time) || (a.index - b.index))
        .map(({ event }) => event);

    for (const event of sorted)
    {
        const key = channelKey(event.lane, event.type);
        const list = channels.get(key);

        if (list)
        {
            list.push(event);
        }
        else
        {
            channels.set(key, [event]);
        }
    }

    return channels;
};

export const sampleChannel = (
    channels: ChannelMap,
    lane: Lane,
    prop: PropertyName,
    time: number
): number => {
    let value = DEFAULT_PROPERTIES[prop];
    const list = channels.get(channelKey(lane, prop));

    if (!list)
    {
        return value;
    }

    for (const event of list)
    {
        if (event.time > time)
        {
            break;
        }

        if (event.time + event.length > time)
        {
            const progress = (time - event.time) / event.length;
            value = lerp(value, event.target, ease(progress, event.ease));
        }
        else
        {
            value = event.target;
        }
    }

    return value;
};

const sampleAll = (channels: ChannelMap, lane: Lane, time: number): ResolvedTransform => ({
    x: sampleChannel(channels, lane, 'x', time),
    y: sampleChannel(channels, lane, 'y', time),
    a: sampleChannel(channels, lane, 'a', time),
    s: sampleChannel(channels, lane, 's', time),
    v: sampleChannel(channels, lane, 'v', time),
    z: sampleChannel(channels, lane, 'z', time)
});

export const sampleTransform = (
    channels: ChannelMap,
    lane: Lane,
    time: number
): ResolvedTransform => sampleAll(channels, lane, time);

export const composeTransforms = (
    field: ResolvedTransform,
    local: ResolvedTransform
): ResolvedTransform => ({
    x: field.x + local.x,
    y: field.y + local.y,
    a: field.a + local.a,
    s: field.s * local.s,
    v: field.v * local.v,
    z: field.z * local.z
});

export const resolveLane = (
    channels: ChannelMap,
    lane: Lane,
    time: number
): ResolvedTransform => {
    const field = sampleAll(channels, FIELD_LANE, time);

    if (lane === FIELD_LANE)
    {
        return field;
    }

    return composeTransforms(field, sampleAll(channels, lane, time));
};
