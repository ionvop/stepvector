import { Scene } from 'phaser';
import {
    createChartEditorButtonSvg,
    createLogoMarkSvg,
    createPlayButtonSvg,
    svgToDataUri
} from '../ui/svg';

export class Home extends Scene
{
    constructor ()
    {
        super('Home');
    }

    preload ()
    {
        this.load.svg('logo-mark', svgToDataUri(createLogoMarkSvg()), { width: 160, height: 160 });
        this.load.svg('play-button', svgToDataUri(createPlayButtonSvg()), { width: 640, height: 168 });
        this.load.svg('chart-editor-button', svgToDataUri(createChartEditorButtonSvg()), { width: 640, height: 168 });
    }

    create ()
    {
        const { width, height } = this.scale;

        const background = this.add.graphics();
        background.fillGradientStyle(0x0b1220, 0x0b1220, 0x111c33, 0x111c33, 1);
        background.fillRect(0, 0, width, height);
        background.fillStyle(0x3b82f6, 0.08);
        background.fillCircle(width / 2, 230, 300);
        background.fillStyle(0x8b5cf6, 0.06);
        background.fillCircle(width / 2, 230, 190);

        this.createLogo(width / 2, 220);

        this.add.image(width / 2, 410, 'play-button').setDisplaySize(320, 84);

        const chartEditorButton = this.add.image(width / 2, 520, 'chart-editor-button').setDisplaySize(320, 84);

        chartEditorButton.setInteractive({ useHandCursor: true });
        chartEditorButton.on('pointerover', () => {
            this.tweens.add({ targets: chartEditorButton, scale: 0.52, duration: 120, ease: 'Quad.easeOut' });
        });
        chartEditorButton.on('pointerout', () => {
            this.tweens.add({ targets: chartEditorButton, scale: 0.5, duration: 120, ease: 'Quad.easeOut' });
        });
        chartEditorButton.on('pointerdown', () => {
            this.scene.start('ChartSetup');
        });
    }

    private createLogo (centerX: number, centerY: number)
    {
        const markSize = 80;
        const gap = 20;
        const textStyle = {
            fontFamily: 'Arial, Helvetica, sans-serif',
            fontSize: '60px',
            fontStyle: 'bold'
        };

        const step = this.add.text(0, 0, 'Step', { ...textStyle, color: '#f8fafc' }).setOrigin(0, 0.5);
        const vector = this.add.text(0, 0, 'Vector', { ...textStyle, color: '#60a5fa' }).setOrigin(0, 0.5);

        const totalWidth = markSize + gap + step.width + vector.width;
        const startX = centerX - totalWidth / 2;

        this.add.image(startX + markSize / 2, centerY, 'logo-mark').setDisplaySize(markSize, markSize);
        step.setPosition(startX + markSize + gap, centerY);
        vector.setPosition(startX + markSize + gap + step.width, centerY);
    }
}
