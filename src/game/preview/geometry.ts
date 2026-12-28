import { ChartMode } from '../chartDetails';
import { Lane } from '../notation/types';

export const PLAYFIELD_WIDTH = 1280;
export const PLAYFIELD_HEIGHT = 720;
export const LANE_WIDTH = 80;
export const LANE_GAP = 18;
export const PAD_GAP = 18;
export const LANES_PER_PAD = 5;
export const JUDGEMENT_Y = 190;

export interface LaneGeometry {
    lane: Lane;
    /** Center x of the lane in playfield coordinates. */
    centerX: number;
    width: number;
    pad: number;
    indexInPad: number;
}

export interface PreviewGeometry {
    mode: ChartMode;
    width: number;
    height: number;
    judgementY: number;
    lanes: LaneGeometry[];
    laneByLane: Map<Lane, LaneGeometry>;
}

export const getPreviewGeometry = (mode: ChartMode): PreviewGeometry => {
    const laneCount = mode === 'Double' ? 10 : 5;
    const padCount = mode === 'Double' ? 2 : 1;
    const padWidth = LANES_PER_PAD * LANE_WIDTH + (LANES_PER_PAD - 1) * LANE_GAP;
    const totalWidth = padCount * padWidth + (padCount - 1) * PAD_GAP;
    const left = (PLAYFIELD_WIDTH - totalWidth) / 2;
    const lanes: LaneGeometry[] = [];

    for (let lane = 1; lane <= laneCount; lane++)
    {
        const pad = lane <= LANES_PER_PAD ? 0 : 1;
        const indexInPad = (lane - 1) % LANES_PER_PAD;
        const padLeft = left + pad * (padWidth + PAD_GAP);
        const centerX = padLeft + indexInPad * (LANE_WIDTH + LANE_GAP) + LANE_WIDTH / 2;

        lanes.push({
            lane: lane as Lane,
            centerX,
            width: LANE_WIDTH,
            pad,
            indexInPad
        });
    }

    return {
        mode,
        width: PLAYFIELD_WIDTH,
        height: PLAYFIELD_HEIGHT,
        judgementY: JUDGEMENT_Y,
        lanes,
        laneByLane: new Map(lanes.map((lane) => [lane.lane, lane]))
    };
};
