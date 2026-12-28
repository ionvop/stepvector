import { Scene } from 'phaser';
import { ChartDetails, createDefaultChartDetails } from '../chartDetails';
import { parseNotation } from '../notation/parser';
import { ChartPreview } from '../preview/ChartPreview';

const JUDGEMENT_ARROWS = [
    { asset: 'blue-arrow', flipped: false },
    { asset: 'red-arrow', flipped: false },
    { asset: 'center-pad', flipped: false },
    { asset: 'red-arrow', flipped: true },
    { asset: 'blue-arrow', flipped: true }
] as const;

const SAMPLE_CHART = `b140/d8/s1/1, 2, , 3:2/a45:1:3, , 4,
l2/x-20:2:2, z1.5:0.5:2/5, v0.5:2, z1:0.5,`;

const formatTime = (seconds: number): string => {
    if (!Number.isFinite(seconds) || seconds < 0)
    {
        return '--:--.--';
    }

    const totalCentis = Math.floor(seconds * 100);
    const minutes = Math.floor(totalCentis / 6000);
    const secs = Math.floor((totalCentis % 6000) / 100);
    const centis = totalCentis % 100;

    return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
};

const escapeHtml = (value: string): string => value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export class ChartEditor extends Scene
{
    private details: ChartDetails = createDefaultChartDetails();
    private audio: HTMLAudioElement | null = null;
    private audioUrl: string | null = null;
    private backgroundUrl: string | null = null;
    private isPlaying = false;
    private virtualTime = 0;
    private chartCode = SAMPLE_CHART;
    private parseTimer: number | null = null;

    private rootEl: HTMLElement | null = null;
    private playfieldEl: HTMLElement | null = null;
    private previewContainerEl: HTMLElement | null = null;
    private preview: ChartPreview | null = null;
    private codePanelEl: HTMLElement | null = null;
    private codeInputEl: HTMLTextAreaElement | null = null;
    private codeErrorEl: HTMLElement | null = null;
    private codeStatusEl: HTMLElement | null = null;
    private codeButton: HTMLButtonElement | null = null;
    private trackStatusEl: HTMLElement | null = null;
    private trackStatusTextEl: HTMLElement | null = null;
    private playButton: HTMLButtonElement | null = null;
    private currentTimeEl: HTMLElement | null = null;
    private totalTimeEl: HTMLElement | null = null;
    private timeSepEl: HTMLElement | null = null;
    private seekEl: HTMLInputElement | null = null;

    constructor ()
    {
        super('ChartEditor');
    }

    init (data?: { details?: ChartDetails })
    {
        this.details = data?.details ?? createDefaultChartDetails();
    }

    create ()
    {
        const { width, height } = this.scale;

        this.isPlaying = false;
        this.virtualTime = 0;
        this.chartCode = SAMPLE_CHART;

        if (this.parseTimer !== null)
        {
            window.clearTimeout(this.parseTimer);
            this.parseTimer = null;
        }

        if (this.preview)
        {
            this.preview.destroy();
            this.preview = null;
        }

        if (this.backgroundUrl)
        {
            URL.revokeObjectURL(this.backgroundUrl);
            this.backgroundUrl = null;
        }

        if (this.details.backgroundFile)
        {
            this.backgroundUrl = URL.createObjectURL(this.details.backgroundFile);
        }

        const background = this.add.graphics();
        background.fillGradientStyle(0x0b1220, 0x0b1220, 0x111c33, 0x111c33, 1);
        background.fillRect(0, 0, width, height);
        background.fillStyle(0x3b82f6, 0.08);
        background.fillCircle(width / 2, 230, 300);
        background.fillStyle(0x8b5cf6, 0.06);
        background.fillCircle(width / 2, 230, 190);

        const root = document.createElement('div');
        root.className = 'chart-editor';
        root.innerHTML = this.createMarkup();

        this.add.dom(width / 2, height / 2, root);

        this.cacheElements(root);
        this.bindEvents(root);
        this.initializePreview();
        this.updateTrackStatus();
        this.setupAudio();

        this.events.once('shutdown', () => {
            if (this.parseTimer !== null)
            {
                window.clearTimeout(this.parseTimer);
                this.parseTimer = null;
            }

            this.preview?.destroy();
            this.preview = null;

            this.cleanupAudio();

            if (this.backgroundUrl)
            {
                URL.revokeObjectURL(this.backgroundUrl);
                this.backgroundUrl = null;
            }
        });
    }

    update (_time: number, delta: number)
    {
        if (!this.isPlaying)
        {
            return;
        }

        if (this.audio)
        {
            this.renderTime(this.audio.currentTime);
        }
        else
        {
            this.virtualTime += delta / 1000;
            this.renderTime(this.virtualTime);
        }
    }

    private createMarkup (): string
    {
        const title = this.details.title.trim() || 'Untitled Chart';
        const artist = this.details.artist.trim();
        const summary = artist ? `${title} — ${artist}` : title;
        const difficulty = this.details.difficulty.trim();
        const difficultyLabel = difficulty ? `Difficulty ${difficulty}` : 'Difficulty —';
        const laneCount = this.details.mode === 'Double' ? 10 : 5;
        const modeLabel = `${this.details.mode} · ${laneCount} lanes`;
        const background = this.backgroundUrl
            ? `
                <div class="chart-editor__background" aria-hidden="true">
                    <img class="chart-editor__background-image" src="${escapeHtml(this.backgroundUrl)}" alt="">
                    <div class="chart-editor__background-dim"></div>
                </div>
            `
            : '';

        return `
            ${background}
            <div class="chart-editor__topbar">
                <button type="button" class="chart-editor__back" data-action="back">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M19 12H5"/>
                        <path d="M12 19l-7-7 7-7"/>
                    </svg>
                    <span>Return to Home</span>
                </button>
                <div class="chart-editor__heading">
                    <h1>Chart Editor</h1>
                    <p>${escapeHtml(summary)}</p>
                </div>
                <div class="chart-editor__actions">
                    <button type="button" class="chart-editor__action" data-action="edit-details">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M12 20h9"/>
                            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/>
                        </svg>
                        <span>Edit chart details</span>
                    </button>
                    <button type="button" class="chart-editor__action chart-editor__action--code" data-action="code-editor" aria-expanded="false" title="Toggle chart code editor">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="m16 18 6-6-6-6"/>
                            <path d="m8 6-6 6 6 6"/>
                        </svg>
                        <span>Chart Code Editor</span>
                    </button>
                </div>
            </div>
            <div class="chart-editor__playfield-header">
                <div class="chart-editor__playfield-info">
                    <h2 class="chart-editor__section-title">Playfield</h2>
                    <span class="chart-editor__badge chart-editor__badge--mode">${escapeHtml(modeLabel)}</span>
                    <span class="chart-editor__badge">${escapeHtml(difficultyLabel)}</span>
                </div>
                <span class="chart-editor__track-status" data-role="track-status">
                    <span class="chart-editor__track-status-dot" aria-hidden="true"></span>
                    <span class="chart-editor__track-status-text" data-role="track-status-text">No track loaded</span>
                </span>
            </div>
            <div class="chart-editor__playfield" data-role="playfield">
                <div class="chart-editor__stage" data-role="stage">
                    ${this.createJudgementArrowsMarkup()}
                    <div class="chart-editor__preview" data-role="preview"></div>
                </div>
            </div>
            <div class="chart-editor__code-panel" data-role="code-panel" hidden>
                <div class="chart-editor__code-header">
                    <h2 class="chart-editor__section-title">Chart Code</h2>
                    <span class="chart-editor__code-status" data-role="code-status">Ready</span>
                </div>
                <textarea class="chart-editor__code-input" data-role="code-input" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Chart notation code" placeholder="Enter chart notation..."></textarea>
                <div class="chart-editor__code-error" data-role="code-error" role="alert" aria-live="polite" hidden></div>
            </div>
            <div class="chart-editor__transport">
                <div class="chart-editor__controls">
                    <button type="button" class="chart-editor__control" data-action="stop" title="Stop and reset" aria-label="Stop and reset">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <rect x="6" y="6" width="12" height="12" rx="2"/>
                        </svg>
                    </button>
                    <button type="button" class="chart-editor__control chart-editor__control--primary" data-action="play" title="Play" aria-label="Play">
                        <svg class="chart-editor__icon-play" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M8 5v14l11-7z"/>
                        </svg>
                        <svg class="chart-editor__icon-pause" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <rect x="6" y="5" width="4" height="14" rx="1"/>
                            <rect x="14" y="5" width="4" height="14" rx="1"/>
                        </svg>
                    </button>
                </div>
                <div class="chart-editor__time">
                    <span class="chart-editor__time-current" data-role="current-time">00:00.00</span>
                    <span class="chart-editor__time-sep" data-role="time-sep">/</span>
                    <span class="chart-editor__time-total" data-role="total-time">--:--.--</span>
                </div>
                <input class="chart-editor__seek" data-role="seek" type="range" min="0" max="1000" value="0" step="1" aria-label="Playback position" title="Load an audio track to enable seeking" disabled>
            </div>
        `;
    }

    private createJudgementArrowsMarkup (): string
    {
        const padCount = this.details.mode === 'Double' ? 2 : 1;
        const pads: string[] = [];

        for (let pad = 0; pad < padCount; pad++)
        {
            pads.push(`<div class="chart-editor__pad">${this.createPadMarkup()}</div>`);
        }

        return `<div class="chart-editor__judgement-arrows">${pads.join('')}</div>`;
    }

    private createPadMarkup (): string
    {
        return JUDGEMENT_ARROWS.map((arrow) => {
            const flippedClass = arrow.flipped ? ' is-flipped' : '';

            return `<img class="chart-editor__judgement-arrow${flippedClass}" src="assets/${arrow.asset}.svg" alt="" draggable="false">`;
        }).join('');
    }

    private cacheElements (root: HTMLElement)
    {
        this.rootEl = root;
        this.playfieldEl = root.querySelector<HTMLElement>('[data-role="playfield"]');
        this.previewContainerEl = root.querySelector<HTMLElement>('[data-role="preview"]');
        this.codePanelEl = root.querySelector<HTMLElement>('[data-role="code-panel"]');
        this.codeInputEl = root.querySelector<HTMLTextAreaElement>('[data-role="code-input"]');
        this.codeErrorEl = root.querySelector<HTMLElement>('[data-role="code-error"]');
        this.codeStatusEl = root.querySelector<HTMLElement>('[data-role="code-status"]');
        this.codeButton = root.querySelector<HTMLButtonElement>('[data-action="code-editor"]');
        this.trackStatusEl = root.querySelector<HTMLElement>('[data-role="track-status"]');
        this.trackStatusTextEl = root.querySelector<HTMLElement>('[data-role="track-status-text"]');
        this.playButton = root.querySelector<HTMLButtonElement>('[data-action="play"]');
        this.currentTimeEl = root.querySelector<HTMLElement>('[data-role="current-time"]');
        this.totalTimeEl = root.querySelector<HTMLElement>('[data-role="total-time"]');
        this.timeSepEl = root.querySelector<HTMLElement>('[data-role="time-sep"]');
        this.seekEl = root.querySelector<HTMLInputElement>('[data-role="seek"]');
    }

    private bindEvents (root: HTMLElement)
    {
        root.querySelector<HTMLButtonElement>('[data-action="back"]')?.addEventListener('click', () => {
            this.scene.start('Home');
        });

        root.querySelector<HTMLButtonElement>('[data-action="edit-details"]')?.addEventListener('click', () => {
            this.scene.start('ChartSetup', { details: this.details });
        });

        root.querySelector<HTMLButtonElement>('[data-action="play"]')?.addEventListener('click', () => {
            this.togglePlayback();
        });

        root.querySelector<HTMLButtonElement>('[data-action="stop"]')?.addEventListener('click', () => {
            this.stopPlayback();
        });

        this.seekEl?.addEventListener('input', () => {
            this.handleSeek();
        });

        this.codeButton?.addEventListener('click', () => {
            this.toggleCodePanel();
        });

        this.codeInputEl?.addEventListener('input', () => {
            this.scheduleParse();
        });
    }

    private initializePreview ()
    {
        if (this.previewContainerEl)
        {
            this.preview = new ChartPreview(this.previewContainerEl);
        }

        if (this.codeInputEl)
        {
            this.codeInputEl.value = this.chartCode;
        }

        this.applyCode(this.chartCode);
    }

    private toggleCodePanel ()
    {
        if (!this.codePanelEl || !this.rootEl)
        {
            return;
        }

        const open = this.codePanelEl.hidden;
        this.codePanelEl.hidden = !open;
        this.rootEl.classList.toggle('is-code-open', open);
        this.codeButton?.classList.toggle('is-active', open);
        this.codeButton?.setAttribute('aria-expanded', String(open));

        if (open)
        {
            this.codeInputEl?.focus();
        }
    }

    private scheduleParse ()
    {
        if (this.parseTimer !== null)
        {
            window.clearTimeout(this.parseTimer);
        }

        this.setCodeStatus('Parsing...');
        this.parseTimer = window.setTimeout(() => {
            this.parseTimer = null;
            this.applyCode(this.codeInputEl?.value ?? '');
        }, 200);
    }

    private applyCode (code: string)
    {
        this.chartCode = code;

        if (code.trim().length === 0)
        {
            this.clearCodeError();
            this.setCodeStatus('Empty');
            this.preview?.clear();
            return;
        }

        const result = parseNotation(code);

        if (!result.ok)
        {
            const { line, column, command, message } = result.diagnostic;
            this.showCodeError(`Line ${line}, column ${column}: ${message} (command: ${command})`);
            this.setCodeStatus('Invalid');
            return;
        }

        this.clearCodeError();
        this.setCodeStatus('Valid');
        this.preview?.setChart(result.chart, this.details.mode);
        this.renderPreview(this.getCurrentTime());
    }

    private showCodeError (message: string)
    {
        if (!this.codeErrorEl)
        {
            return;
        }

        this.codeErrorEl.textContent = message;
        this.codeErrorEl.hidden = false;
    }

    private clearCodeError ()
    {
        if (!this.codeErrorEl)
        {
            return;
        }

        this.codeErrorEl.textContent = '';
        this.codeErrorEl.hidden = true;
    }

    private setCodeStatus (text: string)
    {
        if (this.codeStatusEl)
        {
            this.codeStatusEl.textContent = text;
        }
    }

    private getCurrentTime (): number
    {
        if (this.audio)
        {
            return this.audio.currentTime;
        }

        return this.virtualTime;
    }

    private renderPreview (seconds: number)
    {
        this.preview?.render(seconds);
    }

    private setupAudio ()
    {
        if (!this.details.trackFile)
        {
            this.setTotalVisible(false);
            if (this.seekEl)
            {
                this.seekEl.disabled = true;
                this.seekEl.title = 'Load an audio track to enable seeking';
            }
            return;
        }

        this.audioUrl = URL.createObjectURL(this.details.trackFile);
        const audio = new Audio();
        audio.preload = 'metadata';

        audio.addEventListener('loadedmetadata', () => this.syncDuration());
        audio.addEventListener('durationchange', () => this.syncDuration());
        audio.addEventListener('ended', () => {
            this.setPlaying(false);
            this.renderTime(audio.duration);
        });
        audio.addEventListener('error', () => {
            this.setPlaying(false);
            this.setTrackStatus('Audio could not be loaded', false);
            this.setTotalVisible(false);
            if (this.seekEl)
            {
                this.seekEl.disabled = true;
                this.seekEl.title = 'Load an audio track to enable seeking';
            }
            if (this.audio === audio)
            {
                this.audio = null;
            }
            if (this.audioUrl)
            {
                URL.revokeObjectURL(this.audioUrl);
                this.audioUrl = null;
            }
        });

        this.audio = audio;
        audio.src = this.audioUrl;

        this.setTotalVisible(true);
        this.syncDuration();
    }

    private syncDuration ()
    {
        if (!this.audio)
        {
            return;
        }

        const duration = this.audio.duration;
        const hasDuration = Number.isFinite(duration) && duration > 0;

        if (this.totalTimeEl)
        {
            this.totalTimeEl.textContent = hasDuration ? formatTime(duration) : '--:--.--';
        }

        if (this.seekEl)
        {
            this.seekEl.disabled = !hasDuration;
            this.seekEl.title = hasDuration ? 'Seek playback position' : 'Load an audio track to enable seeking';
        }
    }

    private setTotalVisible (visible: boolean)
    {
        if (this.timeSepEl)
        {
            this.timeSepEl.hidden = !visible;
        }
        if (this.totalTimeEl)
        {
            this.totalTimeEl.hidden = !visible;
        }
    }

    private setTrackStatus (text: string, loaded: boolean)
    {
        if (this.trackStatusTextEl)
        {
            this.trackStatusTextEl.textContent = text;
        }
        if (this.trackStatusEl)
        {
            this.trackStatusEl.classList.toggle('is-loaded', loaded);
        }
    }

    private updateTrackStatus ()
    {
        const file = this.details.trackFile;

        if (file)
        {
            this.setTrackStatus(`Track: ${file.name}`, true);
        }
        else
        {
            this.setTrackStatus('No track loaded', false);
        }
    }

    private togglePlayback ()
    {
        if (this.audio)
        {
            if (this.audio.paused)
            {
                if (this.audio.ended)
                {
                    try
                    {
                        this.audio.currentTime = 0;
                    }
                    catch
                    {
                        // ignore
                    }
                }

                this.setPlaying(true);
                void this.audio.play().catch(() => {
                    this.setPlaying(false);
                });
            }
            else
            {
                this.audio.pause();
                this.setPlaying(false);
                this.renderTime(this.audio.currentTime);
            }
        }
        else
        {
            const next = !this.isPlaying;
            this.setPlaying(next);
            if (!next)
            {
                this.renderTime(this.virtualTime);
            }
        }
    }

    private stopPlayback ()
    {
        if (this.audio)
        {
            this.audio.pause();
            try
            {
                this.audio.currentTime = 0;
            }
            catch
            {
                // ignore
            }
        }

        this.virtualTime = 0;
        this.setPlaying(false);
        this.renderTime(0);
    }

    private handleSeek ()
    {
        if (!this.audio || !this.seekEl)
        {
            return;
        }

        const duration = this.audio.duration;
        if (!Number.isFinite(duration) || duration <= 0)
        {
            return;
        }

        const target = (Number(this.seekEl.value) / 1000) * duration;

        try
        {
            this.audio.currentTime = target;
        }
        catch
        {
            return;
        }

        this.renderTime(target);
    }

    private setPlaying (playing: boolean)
    {
        this.isPlaying = playing;

        if (this.playfieldEl)
        {
            this.playfieldEl.classList.toggle('is-playing', playing);
        }

        if (this.playButton)
        {
            this.playButton.classList.toggle('is-playing', playing);
            const label = playing ? 'Pause' : 'Play';
            this.playButton.setAttribute('aria-label', label);
            this.playButton.title = label;
        }
    }

    private renderTime (seconds: number)
    {
        if (this.currentTimeEl)
        {
            const text = formatTime(seconds);
            if (this.currentTimeEl.textContent !== text)
            {
                this.currentTimeEl.textContent = text;
            }
        }

        if (this.seekEl && this.audio)
        {
            const duration = this.audio.duration;
            if (Number.isFinite(duration) && duration > 0)
            {
                const ratio = Math.min(1, Math.max(0, seconds / duration));
                this.seekEl.value = String(Math.round(ratio * 1000));
            }
        }

        this.renderPreview(seconds);
    }

    private cleanupAudio ()
    {
        if (this.audio)
        {
            this.audio.pause();
            this.audio.removeAttribute('src');
            this.audio = null;
        }

        if (this.audioUrl)
        {
            URL.revokeObjectURL(this.audioUrl);
            this.audioUrl = null;
        }

        this.isPlaying = false;
    }
}
