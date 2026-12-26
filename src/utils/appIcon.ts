import {
  DEFAULT_THEME,
  getContrastTextColor,
  mixHex,
  normalizeHexColor,
  THEME_PRESETS,
} from './theme';

const WHITE = { r: 255, g: 255, b: 255 };
const BLACK = { r: 0, g: 0, b: 0 };

const APP_MANIFEST_BASE = {
  name: 'Könyvtáram – Saját könyvnyilvántartó',
  short_name: 'Könyvtáram',
  description: 'Offline-first saját könyvnyilvántartó és ISBN kereső PWA',
  lang: 'hu',
  background_color: '#f8fafc',
  display: 'standalone',
  orientation: 'portrait',
} as const;

let iconRenderGeneration = 0;

export function buildAppIconSvg(primaryColor: string): string {
  const primary = normalizeHexColor(primaryColor, DEFAULT_THEME.primaryColor);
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
</svg>`;
}

export function buildSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function getPresetManifestHref(primaryColor: string): string | null {
  const primary = normalizeHexColor(primaryColor, DEFAULT_THEME.primaryColor);
  const preset = THEME_PRESETS.find(
    (item) => item.theme.primaryColor.toLowerCase() === primary,
  );
  if (!preset) return null;
  if (primary === DEFAULT_THEME.primaryColor) {
    return './manifest.webmanifest';
  }
  return `./manifest-${preset.id}.webmanifest`;
}

export function buildDynamicManifestDataUrl(
  primaryColor: string,
  baseUrl: string,
  icon192DataUrl: string,
  icon512DataUrl: string,
): string {
  const primary = normalizeHexColor(primaryColor, DEFAULT_THEME.primaryColor);
  const rootUrl = new URL('./', baseUrl).href;
  const manifest = {
    ...APP_MANIFEST_BASE,
    theme_color: primary,
    start_url: rootUrl,
    scope: rootUrl,
    icons: [
      {
        src: icon192DataUrl,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any maskable',
      },
      {
        src: icon512DataUrl,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable',
      },
    ],
  };
  return `data:application/manifest+json;charset=utf-8,${encodeURIComponent(JSON.stringify(manifest))}`;
}

function getOrCreateHeadLink(rel: string, extraAttrs?: Record<string, string>): HTMLLinkElement {
  const existing = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (existing) return existing;

  const link = document.createElement('link');
  link.rel = rel;
  if (extraAttrs) {
    for (const [key, value] of Object.entries(extraAttrs)) {
      link.setAttribute(key, value);
    }
  }
  document.head.appendChild(link);
  return link;
}

function renderSvgToPngSizes(
  svgDataUrl: string,
  sizes: number[],
): Promise<Map<number, string> | null> {
  if (typeof Image === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const result = new Map<number, string>();
        for (const size of sizes) {
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0, size, size);
          result.set(size, canvas.toDataURL('image/png'));
        }
        resolve(result);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = svgDataUrl;
  });
}

export function applyAppIconTheme(primaryColor: string): void {
  if (typeof document === 'undefined') return;

  const primary = normalizeHexColor(primaryColor, DEFAULT_THEME.primaryColor);
  const svgDataUrl = buildSvgDataUrl(buildAppIconSvg(primary));

  const faviconLink = getOrCreateHeadLink('icon', { type: 'image/svg+xml' });
  faviconLink.type = 'image/svg+xml';
  faviconLink.href = svgDataUrl;

  const presetManifestHref = getPresetManifestHref(primary);
  if (presetManifestHref) {
    const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (manifestLink) {
      manifestLink.href = presetManifestHref;
    }
  }

  const generation = ++iconRenderGeneration;
  const sizesToRender = presetManifestHref ? [180] : [180, 192, 512];

  void renderSvgToPngSizes(svgDataUrl, sizesToRender).then((rendered) => {
    if (!rendered || generation !== iconRenderGeneration) return;

    const appleIcon = rendered.get(180);
    if (appleIcon) {
      const appleLink = getOrCreateHeadLink('apple-touch-icon', { sizes: '180x180' });
      appleLink.href = appleIcon;
    }

    if (!presetManifestHref) {
      const icon192 = rendered.get(192);
      const icon512 = rendered.get(512);
      if (icon192 && icon512 && typeof window !== 'undefined') {
        const manifestLink = getOrCreateHeadLink('manifest');
        manifestLink.href = buildDynamicManifestDataUrl(
          primary,
          window.location.href,
          icon192,
          icon512,
        );
      }
    }
  });
}
