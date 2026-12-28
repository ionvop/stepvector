import { ChartMode } from '../chartDetails';
import { ParsedChart } from '../notation/types';
import {
    PreviewContext,
    PreviewFrame,
    computePreviewFrame,
    createPreviewContext
} from './previewModel';

export interface ChartPreviewOptions {
    baseSpeed?: number;
}

const formatNumber = (value: number): string => {
    if (!Number.isFinite(value))
    {
        return '0';
    }
    return String(Number(value.toFixed(4)));
};

const formatMatrix = (matrix: { a: number; b: number; c: number; d: number; e: number; f: number }): string => (
    `matrix(${formatNumber(matrix.a)} ${formatNumber(matrix.b)} ${formatNumber(matrix.c)} ${formatNumber(matrix.d)} ${formatNumber(matrix.e)} ${formatNumber(matrix.f)})`
);

export class ChartPreview
{
    private readonly root: HTMLElement;
    private readonly svg: SVGSVGElement;
    private readonly baseSpeed: number | undefined;
    private context: PreviewContext | null = null;
    private lastTime: number | null = null;
    private lastContext: PreviewContext | null = null;

    constructor (container: HTMLElement, options: ChartPreviewOptions = {})
    {
        this.baseSpeed = options.baseSpeed;
        this.root = document.createElement('div');
        this.root.className = 'chart-preview';
        this.root.setAttribute('aria-hidden', 'true');

        this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        this.svg.setAttribute('class', 'chart-preview__svg');
        this.svg.setAttribute('viewBox', '0 0 1280 720');
        this.svg.setAttribute('width', '1280');
        this.svg.setAttribute('height', '720');
        this.svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

        this.root.appendChild(this.svg);
        container.appendChild(this.root);
    }

    setChart (chart: ParsedChart | null, mode: ChartMode): void
    {
        if (!chart)
        {
            this.clear();
            return;
        }

        this.context = createPreviewContext(chart, mode, { baseSpeed: this.baseSpeed });
        this.lastTime = null;
        this.lastContext = null;
    }

    setContext (context: PreviewContext | null): void
    {
        this.context = context;
        this.lastTime = null;
        this.lastContext = null;

        if (!context)
        {
            this.svg.innerHTML = '';
        }
    }

    render (time: number): void
    {
        if (!this.context)
        {
            this.svg.innerHTML = '';
            return;
        }

        if (this.context === this.lastContext && time === this.lastTime)
        {
            return;
        }

        this.lastContext = this.context;
        this.lastTime = time;

        const frame = computePreviewFrame(this.context, time);
        this.renderFrame(frame);
    }

    clear (): void
    {
        this.context = null;
        this.lastTime = null;
        this.lastContext = null;
        this.svg.innerHTML = '';
    }

    destroy (): void
    {
        this.clear();
        this.root.remove();
    }

    private renderFrame (frame: PreviewFrame): void
    {
        const parts: string[] = [];
        const laneMatrices = new Map(frame.lanes.map((lane) => [lane.lane, lane.transform.matrix]));

        for (const lane of frame.lanes)
        {
            const left = lane.centerX - lane.width / 2;
            parts.push(
                `<g class="chart-preview__lane" data-lane="${lane.lane}" transform="${formatMatrix(lane.transform.matrix)}">`,
                `<rect class="chart-preview__lane-track" x="${formatNumber(left)}" y="0" width="${formatNumber(lane.width)}" height="${formatNumber(frame.geometry.height)}" rx="12"/>`,
                '</g>'
            );
        }

        for (const note of frame.notes)
        {
            const matrix = laneMatrices.get(note.lane);
            if (!matrix)
            {
                continue;
            }

            const width = note.width - 16;
            const left = note.x - width / 2;
            const transform = formatMatrix(matrix);

            if (note.kind === 'hold')
            {
                const top = Math.min(note.headY, note.tailY);
                const height = Math.abs(note.headY - note.tailY);
                const activeClass = note.active ? ' is-active' : '';

                parts.push(
                    `<g class="chart-preview__note chart-preview__note--hold${activeClass}" data-lane="${note.lane}" transform="${transform}">`
                );

                if (height > 0)
                {
                    parts.push(
                        `<rect class="chart-preview__hold-body" x="${formatNumber(left)}" y="${formatNumber(top)}" width="${formatNumber(width)}" height="${formatNumber(height)}" rx="8"/>`
                    );
                }

                parts.push(
                    `<rect class="chart-preview__hold-head" x="${formatNumber(left)}" y="${formatNumber(note.headY - 9)}" width="${formatNumber(width)}" height="18" rx="8"/>`,
                    '</g>'
                );
            }
            else
            {
                parts.push(
                    `<g class="chart-preview__note chart-preview__note--tap" data-lane="${note.lane}" transform="${transform}">`,
                    `<rect class="chart-preview__tap" x="${formatNumber(left)}" y="${formatNumber(note.headY - 9)}" width="${formatNumber(width)}" height="18" rx="8"/>`,
                    '</g>'
                );
            }
        }

        this.svg.innerHTML = parts.join('');
    }
}
