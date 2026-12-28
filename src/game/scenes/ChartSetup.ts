import { Scene } from 'phaser';
import { ChartDetails, ChartMode, createDefaultChartDetails } from '../chartDetails';

export class ChartSetup extends Scene
{
    private previewUrl: string | null = null;
    private details: ChartDetails = createDefaultChartDetails();

    constructor ()
    {
        super('ChartSetup');
    }

    init (data?: { details?: ChartDetails })
    {
        this.details = data?.details ?? createDefaultChartDetails();
    }

    create ()
    {
        const { width, height } = this.scale;

        this.previewUrl = null;

        const background = this.add.graphics();
        background.fillGradientStyle(0x0b1220, 0x0b1220, 0x111c33, 0x111c33, 1);
        background.fillRect(0, 0, width, height);
        background.fillStyle(0x3b82f6, 0.08);
        background.fillCircle(width / 2, 230, 300);
        background.fillStyle(0x8b5cf6, 0.06);
        background.fillCircle(width / 2, 230, 190);

        const root = document.createElement('div');
        root.className = 'chart-setup';
        root.innerHTML = this.createMarkup();

        this.add.dom(width / 2, height / 2, root);

        this.hydrateForm(root);
        this.bindEvents(root);

        this.events.once('shutdown', () => {
            if (this.previewUrl)
            {
                URL.revokeObjectURL(this.previewUrl);
                this.previewUrl = null;
            }
        });
    }

    private createMarkup (): string
    {
        return `
            <div class="chart-setup__topbar">
                <button type="button" class="chart-setup__back" data-action="back">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M19 12H5"/>
                        <path d="M12 19l-7-7 7-7"/>
                    </svg>
                    <span>Return to Home</span>
                </button>
                <div class="chart-setup__heading">
                    <h1>Chart Setup</h1>
                    <p>Configure your chart before opening the editor.</p>
                </div>
            </div>
            <div class="chart-setup__card">
                <div class="chart-setup__columns">
                    <section class="chart-setup__column">
                        <h2 class="chart-setup__section-title">Assets</h2>
                        <div class="chart-setup__upload">
                            <div class="chart-setup__upload-icon" data-icon="track">
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <path d="M9 18V5l12-2v13"/>
                                    <circle cx="6" cy="18" r="3"/>
                                    <circle cx="18" cy="16" r="3"/>
                                </svg>
                            </div>
                            <div class="chart-setup__upload-info">
                                <span class="chart-setup__upload-title">Chart Track</span>
                                <span class="chart-setup__upload-hint">Audio file (MP3, WAV, OGG)</span>
                                <span class="chart-setup__file-name" data-file-name="track">No file selected</span>
                            </div>
                            <label class="chart-setup__upload-button" for="chart-track">Choose file</label>
                            <input id="chart-track" class="chart-setup__file-input" type="file" accept="audio/*">
                        </div>
                        <div class="chart-setup__upload">
                            <div class="chart-setup__upload-icon" data-icon="bg">
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <rect x="3" y="3" width="18" height="18" rx="3"/>
                                    <circle cx="8.5" cy="8.5" r="1.5"/>
                                    <path d="M21 15l-5-5L5 21"/>
                                </svg>
                            </div>
                            <img class="chart-setup__preview" data-preview="bg" alt="Background preview" hidden>
                            <div class="chart-setup__upload-info">
                                <span class="chart-setup__upload-title">Chart Background</span>
                                <span class="chart-setup__upload-hint">Image file (PNG, JPG, WEBP)</span>
                                <span class="chart-setup__file-name" data-file-name="bg">No image selected</span>
                            </div>
                            <label class="chart-setup__upload-button" for="chart-bg">Choose file</label>
                            <input id="chart-bg" class="chart-setup__file-input" type="file" accept="image/*">
                        </div>
                    </section>
                    <section class="chart-setup__column">
                        <h2 class="chart-setup__section-title">Song Details</h2>
                        <div class="chart-setup__row">
                            <div class="chart-setup__field">
                                <label for="chart-title">Song Title</label>
                                <input id="chart-title" type="text" placeholder="Enter song title" autocomplete="off">
                            </div>
                            <div class="chart-setup__field">
                                <label for="chart-artist">Song Artist</label>
                                <input id="chart-artist" type="text" placeholder="Enter artist name" autocomplete="off">
                            </div>
                        </div>
                        <div class="chart-setup__row">
                            <div class="chart-setup__field">
                                <label for="chart-difficulty">Chart Difficulty</label>
                                <input id="chart-difficulty" type="number" min="1" step="1" placeholder="e.g. 5">
                            </div>
                            <div class="chart-setup__field">
                                <span class="chart-setup__label">Chart Mode</span>
                                <div class="chart-setup__mode" role="radiogroup" aria-label="Chart Mode">
                                    <label class="chart-setup__mode-option">
                                        <input type="radio" name="chart-mode" value="Single" checked>
                                        <span>Single</span>
                                    </label>
                                    <label class="chart-setup__mode-option">
                                        <input type="radio" name="chart-mode" value="Double">
                                        <span>Double</span>
                                    </label>
                                </div>
                            </div>
                        </div>
                        <div class="chart-setup__field chart-setup__field--description">
                            <label for="chart-description">Chart Description</label>
                            <textarea id="chart-description" rows="4" placeholder="Describe the chart, its style, or any notes..."></textarea>
                        </div>
                    </section>
                </div>
                <div class="chart-setup__footer">
                    <button type="button" class="chart-setup__proceed" data-action="proceed" title="Open the chart editor">
                        <span>Continue to Chart Editor</span>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M5 12h14"/>
                            <path d="M12 5l7 7-7 7"/>
                        </svg>
                    </button>
                </div>
            </div>
        `;
    }

    private hydrateForm (root: HTMLElement)
    {
        const titleInput = root.querySelector<HTMLInputElement>('#chart-title');
        const artistInput = root.querySelector<HTMLInputElement>('#chart-artist');
        const difficultyInput = root.querySelector<HTMLInputElement>('#chart-difficulty');
        const descriptionInput = root.querySelector<HTMLTextAreaElement>('#chart-description');
        const modeInputs = root.querySelectorAll<HTMLInputElement>('input[name="chart-mode"]');
        const trackName = root.querySelector<HTMLElement>('[data-file-name="track"]');
        const bgName = root.querySelector<HTMLElement>('[data-file-name="bg"]');
        const bgPreview = root.querySelector<HTMLImageElement>('[data-preview="bg"]');
        const bgIcon = root.querySelector<HTMLElement>('[data-icon="bg"]');

        if (titleInput)
        {
            titleInput.value = this.details.title;
        }
        if (artistInput)
        {
            artistInput.value = this.details.artist;
        }
        if (difficultyInput)
        {
            difficultyInput.value = this.details.difficulty;
        }
        if (descriptionInput)
        {
            descriptionInput.value = this.details.description;
        }

        modeInputs.forEach((input) => {
            input.checked = input.value === this.details.mode;
        });

        if (trackName)
        {
            trackName.textContent = this.details.trackFile?.name ?? 'No file selected';
        }

        if (bgName)
        {
            bgName.textContent = this.details.backgroundFile?.name ?? 'No image selected';
        }

        if (this.details.backgroundFile && bgPreview && bgIcon)
        {
            this.previewUrl = URL.createObjectURL(this.details.backgroundFile);
            bgPreview.src = this.previewUrl;
            bgPreview.hidden = false;
            bgIcon.hidden = true;
        }
    }

    private readDetails (root: HTMLElement): ChartDetails
    {
        const titleInput = root.querySelector<HTMLInputElement>('#chart-title');
        const artistInput = root.querySelector<HTMLInputElement>('#chart-artist');
        const difficultyInput = root.querySelector<HTMLInputElement>('#chart-difficulty');
        const descriptionInput = root.querySelector<HTMLTextAreaElement>('#chart-description');
        const modeInput = root.querySelector<HTMLInputElement>('input[name="chart-mode"]:checked');

        const mode: ChartMode = modeInput?.value === 'Double' ? 'Double' : 'Single';

        return {
            title: titleInput?.value.trim() ?? '',
            artist: artistInput?.value.trim() ?? '',
            difficulty: difficultyInput?.value.trim() ?? '',
            mode,
            description: descriptionInput?.value ?? '',
            trackFile: this.details.trackFile,
            backgroundFile: this.details.backgroundFile
        };
    }

    private bindEvents (root: HTMLElement)
    {
        const backButton = root.querySelector<HTMLButtonElement>('[data-action="back"]');
        backButton?.addEventListener('click', () => this.scene.start('Home'));

        const trackInput = root.querySelector<HTMLInputElement>('#chart-track');
        const trackName = root.querySelector<HTMLElement>('[data-file-name="track"]');
        trackInput?.addEventListener('change', () => {
            const file = trackInput.files?.[0] ?? null;
            this.details.trackFile = file;

            if (trackName)
            {
                trackName.textContent = file?.name ?? 'No file selected';
            }
        });

        const bgInput = root.querySelector<HTMLInputElement>('#chart-bg');
        const bgName = root.querySelector<HTMLElement>('[data-file-name="bg"]');
        const bgPreview = root.querySelector<HTMLImageElement>('[data-preview="bg"]');
        const bgIcon = root.querySelector<HTMLElement>('[data-icon="bg"]');

        bgInput?.addEventListener('change', () => {
            const file = bgInput.files?.[0] ?? null;
            this.details.backgroundFile = file;

            if (bgName)
            {
                bgName.textContent = file?.name ?? 'No image selected';
            }

            if (this.previewUrl)
            {
                URL.revokeObjectURL(this.previewUrl);
                this.previewUrl = null;
            }

            if (file && bgPreview && bgIcon)
            {
                this.previewUrl = URL.createObjectURL(file);
                bgPreview.src = this.previewUrl;
                bgPreview.hidden = false;
                bgIcon.hidden = true;
            }
            else if (bgPreview && bgIcon)
            {
                bgPreview.hidden = true;
                bgPreview.removeAttribute('src');
                bgIcon.hidden = false;
            }
        });

        const proceedButton = root.querySelector<HTMLButtonElement>('[data-action="proceed"]');
        proceedButton?.addEventListener('click', () => {
            this.scene.start('ChartEditor', { details: this.readDetails(root) });
        });
    }
}
