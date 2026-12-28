import { ChartMode } from '../chartDetails';
import {
    ChannelMap,
    ResolvedTransform,
    buildChannels,
    composeTransforms,
    sampleTransform
} from '../notation/sampler';
import { FIELD_LANE, Lane, Note, ParsedChart } from '../notation/types';
import {
    BASE_SCROLL_SPEED,
    VELOCITY_SAMPLE_DT,
    VelocityTable,
    bakeVelocityTable,
    noteDistance
} from '../notation/velocity';
import { PreviewGeometry, getPreviewGeometry } from './geometry';

export interface Matrix2D {
    a: number;
    b: number;
    c: number;
    d: number;
    e: number;
    f: number;
}

export const IDENTITY_MATRIX: Matrix2D = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

export const multiplyMatrices = (first: Matrix2D, second: Matrix2D): Matrix2D => ({
    a: first.a * second.a + first.c * second.b,
    b: first.b * second.a + first.d * second.b,
    c: first.a * second.c + first.c * second.d,
    d: first.b * second.c + first.d * second.d,
    e: first.a * second.e + first.c * second.f + first.e,
    f: first.b * second.e + first.d * second.f + first.f
});

export const transformPoint = (matrix: Matrix2D, x: number, y: number): { x: number; y: number } => ({
    x: matrix.a * x + matrix.c * y + matrix.e,
    y: matrix.b * x + matrix.d * y + matrix.f
});

export const createTransformMatrix = (
    transform: Pick<ResolvedTransform, 'x' | 'y' | 'a' | 's'>,
    pivotX: number,
    pivotY: number
): Matrix2D => {
    const radians = (transform.a * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const a = transform.s * cos;
    const b = transform.s * sin;
    const c = -transform.s * sin;
    const d = transform.s * cos;

    return {
        a,
        b,
        c,
        d,
        e: pivotX - (a * pivotX + c * pivotY) + transform.x,
        f: pivotY - (b * pivotX + d * pivotY) + transform.y
    };
};

export interface PreviewContextOptions {
    baseSpeed?: number;
    geometry?: PreviewGeometry;
}

export interface PreviewContext {
    chart: ParsedChart;
    mode: ChartMode;
    geometry: PreviewGeometry;
    baseSpeed: number;
    channels: ChannelMap;
    notes: Note[];
    tables: Map<Lane, VelocityTable>;
    endTime: number;
}

export interface PreviewTransform extends ResolvedTransform {
    matrix: Matrix2D;
}

export interface PreviewLane {
    lane: Lane;
    centerX: number;
    width: number;
    transform: PreviewTransform;
}

export interface PreviewNote {
    lane: Lane;
    kind: 'tap' | 'hold';
    time: number;
    endTime: number;
    x: number;
    width: number;
    headY: number;
    tailY: number;
    headDistance: number;
    tailDistance: number;
    active: boolean;
}

export interface PreviewFrame {
    time: number;
    mode: ChartMode;
    geometry: PreviewGeometry;
    playfield: PreviewTransform;
    lanes: PreviewLane[];
    notes: PreviewNote[];
}

const isLaneVisible = (lane: Lane, mode: ChartMode): boolean => {
    if (lane === FIELD_LANE)
    {
        return true;
    }

    return mode === 'Double' || lane <= 5;
};

export const createPreviewContext = (
    chart: ParsedChart,
    mode: ChartMode,
    options: PreviewContextOptions = {}
): PreviewContext => {
    const geometry = options.geometry ?? getPreviewGeometry(mode);
    const baseSpeed = options.baseSpeed ?? BASE_SCROLL_SPEED;
    const events = chart.events.filter((event) => isLaneVisible(event.lane, mode));
    const channels = buildChannels(events);
    const notes = chart.notes.filter((note) => isLaneVisible(note.lane, mode));

    let endTime = Math.max(0, chart.duration);
    for (const note of notes)
    {
        endTime = Math.max(endTime, note.time + note.length);
    }
    for (const event of events)
    {
        endTime = Math.max(endTime, event.time + event.length);
    }

    const tables = new Map<Lane, VelocityTable>();

    for (const laneGeometry of geometry.lanes)
    {
        const extraTimes: number[] = [];

        for (const event of events)
        {
            if (event.lane === laneGeometry.lane || event.lane === FIELD_LANE)
            {
                extraTimes.push(event.time, event.time + event.length);
            }
        }

        tables.set(
            laneGeometry.lane,
            bakeVelocityTable(channels, laneGeometry.lane, endTime, VELOCITY_SAMPLE_DT, extraTimes)
        );
    }

    return {
        chart,
        mode,
        geometry,
        baseSpeed,
        channels,
        notes,
        tables,
        endTime
    };
};

export const computePreviewFrame = (context: PreviewContext, time: number): PreviewFrame => {
    const { channels, geometry, mode, baseSpeed, tables, notes } = context;
    const fieldValues = sampleTransform(channels, FIELD_LANE, time);
    const fieldMatrix = createTransformMatrix(fieldValues, geometry.width / 2, geometry.judgementY);
    const playfield: PreviewTransform = { ...fieldValues, matrix: fieldMatrix };

    const lanes: PreviewLane[] = geometry.lanes.map((laneGeometry) => {
        const local = sampleTransform(channels, laneGeometry.lane, time);
        const effective = composeTransforms(fieldValues, local);
        const laneMatrix = createTransformMatrix(local, laneGeometry.centerX, geometry.judgementY);
        const matrix = multiplyMatrices(fieldMatrix, laneMatrix);

        return {
            lane: laneGeometry.lane,
            centerX: laneGeometry.centerX,
            width: laneGeometry.width,
            transform: { ...effective, matrix }
        };
    });

    const previewNotes: PreviewNote[] = [];

    for (const note of notes)
    {
        const laneGeometry = geometry.laneByLane.get(note.lane);
        const table = tables.get(note.lane);

        if (!laneGeometry || !table)
        {
            continue;
        }

        const endTime = note.time + note.length;
        const isHold = note.length > 0;
        const active = isHold && time >= note.time && time <= endTime;
        let headDistance = noteDistance(baseSpeed, channels, table, note.lane, note.time, time);

        if (active)
        {
            headDistance = 0;
        }

        const tailDistance = isHold
            ? noteDistance(baseSpeed, channels, table, note.lane, endTime, time)
            : headDistance;
        const headY = geometry.judgementY - headDistance;
        const tailY = geometry.judgementY - tailDistance;
        const minY = Math.min(headY, tailY);
        const maxY = Math.max(headY, tailY);

        if (maxY < 0 || minY > geometry.height)
        {
            continue;
        }

        previewNotes.push({
            lane: note.lane,
            kind: isHold ? 'hold' : 'tap',
            time: note.time,
            endTime,
            x: laneGeometry.centerX,
            width: laneGeometry.width,
            headY,
            tailY,
            headDistance,
            tailDistance,
            active
        });
    }

    return {
        time,
        mode,
        geometry,
        playfield,
        lanes,
        notes: previewNotes
    };
};
