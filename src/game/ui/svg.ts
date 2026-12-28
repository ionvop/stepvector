export const svgToDataUri = (svg: string): string => `data:image/svg+xml;base64,${btoa(svg)}`;

export const createLogoMarkSvg = (): string => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="80" height="80">
    <defs>
        <linearGradient id="logo-badge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#60a5fa"/>
            <stop offset="1" stop-color="#8b5cf6"/>
        </linearGradient>
    </defs>
    <rect x="0" y="0" width="80" height="80" rx="22" fill="url(#logo-badge)"/>
    <path d="M16 60 H32 V44 H48 V28 H64" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M54 18 L64 28 L54 38" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`.trim();

export const createPlayButtonSvg = (): string => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 84" width="320" height="84">
    <defs>
        <linearGradient id="play-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#4f8cff"/>
            <stop offset="1" stop-color="#2563eb"/>
        </linearGradient>
    </defs>
    <rect x="2" y="2" width="316" height="80" rx="22" fill="url(#play-fill)" stroke="#93c5fd" stroke-opacity="0.55" stroke-width="2"/>
    <rect x="5" y="5" width="310" height="36" rx="19" fill="#ffffff" fill-opacity="0.12"/>
    <circle cx="125" cy="42" r="18" fill="#ffffff" fill-opacity="0.18"/>
    <path d="M119 32 L137 42 L119 52 Z" fill="#ffffff"/>
    <text x="155" y="52" font-family="Arial, Helvetica, sans-serif" font-size="28" font-weight="700" fill="#ffffff">Play</text>
</svg>
`.trim();

export const createChartEditorButtonSvg = (): string => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 84" width="320" height="84">
    <defs>
        <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#1e293b"/>
            <stop offset="1" stop-color="#0f172a"/>
        </linearGradient>
    </defs>
    <rect x="2" y="2" width="316" height="80" rx="22" fill="url(#chart-fill)" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="2"/>
    <rect x="5" y="5" width="310" height="36" rx="19" fill="#ffffff" fill-opacity="0.05"/>
    <rect x="70" y="46" width="8" height="14" rx="2" fill="#38bdf8"/>
    <rect x="81" y="38" width="8" height="22" rx="2" fill="#22d3ee"/>
    <rect x="92" y="30" width="8" height="30" rx="2" fill="#60a5fa"/>
    <text x="114" y="51" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="700" fill="#e2e8f0">Chart Editor</text>
</svg>
`.trim();
