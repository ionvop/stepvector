import { ChannelMap, lerp, resolveLane, sampleChannel } from './sampler';
import { FIELD_LANE, Lane } from './types';

export const BASE_SCROLL_SPEED = 240;
export const VELOCITY_SAMPLE_DT = 0.005;

export interface VelocityTable {
    times: number[];
    positions: number[];
}

export const bakeVelocityTable = (
    channels: ChannelMap,
    lane: Lane,
    endTime: number,
    dt: number = VELOCITY_SAMPLE_DT,
    extraTimes: readonly number[] = []
): VelocityTable => {
    const timeSet = new Set<number>();
    timeSet.add(0);

    const safeEnd = Number.isFinite(endTime) ? Math.max(0, endTime) : 0;
    const step = Number.isFinite(dt) && dt > 0 ? dt : VELOCITY_SAMPLE_DT;
    const count = Math.ceil(safeEnd / step);

    for (let i = 0; i <= count; i++)
    {
        timeSet.add(Math.min(safeEnd, i * step));
    }
    timeSet.add(safeEnd);

    for (const extra of extraTimes)
    {
        if (Number.isFinite(extra))
        {
            timeSet.add(extra);
        }
    }

    const times = Array.from(timeSet).sort((a, b) => a - b);
    const positions = new Array<number>(times.length).fill(0);
    const zeroIndex = times.indexOf(0);

    const vEff = (t: number): number => sampleChannel(channels, lane, 'v', t)
        * sampleChannel(channels, FIELD_LANE, 'v', t);

    let prevT = times[zeroIndex];
    let prevV = vEff(prevT);

    for (let i = zeroIndex + 1; i < times.length; i++)
    {
        const t = times[i];
        const v = vEff(t);
        positions[i] = positions[i - 1] + ((prevV + v) / 2) * (t - prevT);
        prevT = t;
        prevV = v;
    }

    prevT = times[zeroIndex];
    prevV = vEff(prevT);

    for (let i = zeroIndex - 1; i >= 0; i--)
    {
        const t = times[i];
        const v = vEff(t);
        positions[i] = positions[i + 1] - ((v + prevV) / 2) * (prevT - t);
        prevT = t;
        prevV = v;
    }

    return { times, positions };
};

export const position = (table: VelocityTable, t: number): number => {
    const { times, positions } = table;
    const count = times.length;

    if (count === 0 || !Number.isFinite(t))
    {
        return 0;
    }

    if (count === 1)
    {
        return positions[0];
    }

    if (t <= times[0])
    {
        const t0 = times[0];
        const t1 = times[1];
        const p0 = positions[0];
        const p1 = positions[1];
        return t1 === t0 ? p0 : p0 + ((p1 - p0) / (t1 - t0)) * (t - t0);
    }

    if (t >= times[count - 1])
    {
        const t0 = times[count - 2];
        const t1 = times[count - 1];
        const p0 = positions[count - 2];
        const p1 = positions[count - 1];
        return t1 === t0 ? p1 : p1 + ((p1 - p0) / (t1 - t0)) * (t - t1);
    }

    let low = 0;
    let high = count - 1;

    while (low + 1 < high)
    {
        const mid = (low + high) >> 1;
        if (times[mid] <= t)
        {
            low = mid;
        }
        else
        {
            high = mid;
        }
    }

    const t0 = times[low];
    const t1 = times[low + 1];
    const p0 = positions[low];
    const p1 = positions[low + 1];

    return t1 === t0 ? p0 : lerp(p0, p1, (t - t0) / (t1 - t0));
};

export const noteDistance = (
    base: number,
    channels: ChannelMap,
    table: VelocityTable,
    lane: Lane,
    noteTime: number,
    now: number
): number => {
    const z = resolveLane(channels, lane, now).z;
    return base * z * (position(table, noteTime) - position(table, now));
};
