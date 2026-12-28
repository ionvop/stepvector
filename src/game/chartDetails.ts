export type ChartMode = 'Single' | 'Double';

export interface ChartDetails {
    title: string;
    artist: string;
    difficulty: string;
    mode: ChartMode;
    description: string;
    trackFile: File | null;
    backgroundFile: File | null;
}

export const createDefaultChartDetails = (): ChartDetails => ({
    title: '',
    artist: '',
    difficulty: '',
    mode: 'Single',
    description: '',
    trackFile: null,
    backgroundFile: null
});
