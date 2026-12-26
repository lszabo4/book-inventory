import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PRESETS = [
  { id: 'erdozold', primaryColor: '#14532d' },
  { id: 'bordo', primaryColor: '#7f1d1d' },
  { id: 'borostyan', primaryColor: '#f59e0b' },
  { id: 'the-cure', primaryColor: '#18181b' },
  { id: 'pride-prejudice', primaryColor: '#3f5a46' },
];

const WHITE = { r: 255, g: 255, b: 255 };
const BLACK = { r: 0, g: 0, b: 0 };

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function srgbToLinear(channel) {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function getContrastTextColor(hex) {
  const { r, g, b } = hexToRgb(hex);
  const luminance =
    0.2126 * srgbToLinear(r) +
    0.7152 * srgbToLinear(g) +
    0.0722 * srgbToLinear(b);
  const contrastWithWhite = 1.05 / (luminance + 0.05);
  const contrastWithDark = (luminance + 0.05) / 0.05;
  return contrastWithWhite >= contrastWithDark ? '#ffffff' : '#0f172a';
}

function mixHex(hex, target, ratio) {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(
    r + (target.r - r) * ratio,
    g + (target.g - g) * ratio,
    b + (target.b - b) * ratio,
  );
}

function buildAppIconSvg(primary) {
  const contrast = getContrastTextColor(primary);
  const bgStart = mixHex(primary, WHITE, 0.08);
  const bgEnd = mixHex(primary, BLACK, 0.28);
  const spineStart = mixHex(primary, WHITE, 0.14);
  const spineEnd = mixHex(primary, BLACK, 0.1);
  const subtitleBar =
    contrast === '#ffffff'
      ? mixHex(primary, WHITE, 0.35)
      : mixHex(primary, BLACK, 0.25);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bgStart}" />
      <stop offset="100%" stop-color="${bgEnd}" />
    </linearGradient>
    <linearGradient id="cover" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fefcf6" />
      <stop offset="100%" stop-color="#efe9db" />
    </linearGradient>
    <linearGradient id="spine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${spineStart}" />
      <stop offset="100%" stop-color="${spineEnd}" />
    </linearGradient>
    <clipPath id="bookClip">
      <rect x="122" y="92" width="268" height="328" rx="28" />
    </clipPath>
  </defs>
  <rect width="512" height="512" fill="url(#bg)" />
  <path d="M312 382 H350 V452 L331 434 L312 452 Z" fill="#eba63d" />
  <g clip-path="url(#bookClip)">
    <rect x="122" y="92" width="268" height="328" fill="url(#cover)" />
    <rect x="122" y="92" width="54" height="328" fill="url(#spine)" />
    <rect x="174" y="92" width="2.5" height="328" fill="#ffffff" opacity="0.22" />
    <rect x="176" y="382" width="214" height="38" fill="#ded6c4" />
    <line x1="186" y1="394" x2="382" y2="394" stroke="#c2b8a3" stroke-width="2" />
    <line x1="186" y1="405" x2="382" y2="405" stroke="#c2b8a3" stroke-width="2" />
    <rect x="198" y="120" width="168" height="238" rx="14" fill="none" stroke="#cca35c" stroke-width="3.5" opacity="0.65" />
    <rect x="222" y="158" width="120" height="18" rx="9" fill="${primary}" opacity="0.92" />
    <rect x="240" y="192" width="84" height="12" rx="6" fill="${subtitleBar}" opacity="0.78" />
    <polygon points="282,250 301,274 282,298 263,274" fill="#e6a33d" />
  </g>
</svg>
`;
}

const publicDir = path.resolve('public');
const themesIconDir = path.join(publicDir, 'icons', 'themes');
fs.mkdirSync(themesIconDir, { recursive: true });

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'book-theme-icons-'));

try {
  for (const preset of PRESETS) {
    const svgPath = path.join(tmpDir, `${preset.id}.svg`);
    fs.writeFileSync(svgPath, buildAppIconSvg(preset.primaryColor), 'utf8');

    execFileSync('qlmanage', ['-t', '-s', '512', '-o', tmpDir, svgPath], {
      stdio: 'pipe',
    });

    const renderedPng = path.join(tmpDir, `${preset.id}.svg.png`);
    const out512 = path.join(themesIconDir, `${preset.id}-512.png`);
    const out192 = path.join(themesIconDir, `${preset.id}-192.png`);

    fs.copyFileSync(renderedPng, out512);
    execFileSync('sips', ['-z', '192', '192', out512, '--out', out192], {
      stdio: 'pipe',
    });

    const manifest = {
      name: 'Könyvtáram – Saját könyvnyilvántartó',
      short_name: 'Könyvtáram',
      description: 'Offline-first saját könyvnyilvántartó és ISBN kereső PWA',
      lang: 'hu',
      theme_color: preset.primaryColor,
      background_color: '#f8fafc',
      display: 'standalone',
      orientation: 'portrait',
      start_url: './',
      scope: './',
      icons: [
        {
          src: `icons/themes/${preset.id}-192.png`,
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any maskable',
        },
        {
          src: `icons/themes/${preset.id}-512.png`,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any maskable',
        },
      ],
    };

    const manifestPath = path.join(publicDir, `manifest-${preset.id}.webmanifest`);
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    console.log(`Generated icons and manifest for ${preset.id} (${preset.primaryColor})`);
  }
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
