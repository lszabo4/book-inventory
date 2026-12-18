import type { SpecialThemeId } from '../utils/theme';

const THE_CURE_WHISPERS = [
  'Crawley · 1978',
  'A Forest · 1980',
  'Disintegration · 1989',
  'Wish · 1992',
];

// Jane Austen: Pride and Prejudice (1813, közkincs)
const PRIDE_PREJUDICE_WHISPERS = [
  '„There is no enjoyment like reading!”',
  '„Pemberley · 1813”',
  '„Vanity and pride are different things.”',
  '„You have bewitched me, body and soul.”',
  '„Longbourn · Hertfordshire”',
];

export const SPECIAL_THEME_VARIANT_COUNT = 5;

export function getVariantCountForTheme(specialTheme?: SpecialThemeId): number {
  return specialTheme === 'pride-prejudice' ? 5 : 4;
}

export function pickRandomVariantIndex(
  exclude?: number,
  specialTheme?: SpecialThemeId,
): number {
  const count = getVariantCountForTheme(specialTheme);
  const candidates = Array.from({ length: count }, (_, i) => i).filter(
    (i) => i !== exclude,
  );
  return candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
}

export function getSpecialThemeWhisper(
  specialTheme: SpecialThemeId | undefined,
  variantIndex: number,
): string | null {
  if (!specialTheme) return null;
  const list = specialTheme === 'the-cure' ? THE_CURE_WHISPERS : PRIDE_PREJUDICE_WHISPERS;
  return list[Math.abs(variantIndex) % list.length] ?? null;
}

interface SpecialThemeLayerProps {
  specialTheme?: SpecialThemeId;
  variantIndex: number;
}

export function SpecialThemeLayer({ specialTheme, variantIndex }: SpecialThemeLayerProps) {
  if (!specialTheme) return null;
  const count = getVariantCountForTheme(specialTheme);
  const idx = Math.abs(variantIndex) % count;

  return (
    <div className={`special-theme-layer special-theme-${specialTheme}`} aria-hidden="true">
      {specialTheme === 'the-cure' ? (
        <TheCureMotif variant={idx} />
      ) : (
        <PridePrejudiceMotif variant={idx} />
      )}
    </div>
  );
}

function TheCureMotif({ variant }: { variant: number }) {
  // 0: Pókháló a jobb felső sarokban + apró pók fonalon (Lullaby hangulat)
  if (variant === 0) {
    return (
      <svg
        className="special-motif special-motif-tr"
        viewBox="0 0 220 220"
        width="220"
        height="220"
        fill="none"
        stroke="currentColor"
      >
        <g strokeWidth="1.2" opacity="0.65">
          <line x1="220" y1="0" x2="40" y2="20" />
          <line x1="220" y1="0" x2="70" y2="95" />
          <line x1="220" y1="0" x2="125" y2="155" />
          <line x1="220" y1="0" x2="195" y2="195" />
          <path d="M175 5 Q172 32 190 48 Q205 60 216 58" />
          <path d="M130 10 Q125 60 158 92 Q184 115 212 110" />
          <path d="M82 15 Q78 88 126 135 Q164 170 206 164" />
        </g>
        {/* Apró pók fonalon */}
        <line x1="154" y1="90" x2="154" y2="146" strokeWidth="0.9" opacity="0.6" />
        <g transform="translate(154,152)" fill="currentColor" stroke="currentColor">
          <circle cx="0" cy="0" r="4.2" />
          <circle cx="0" cy="-5.2" r="2.5" />
          <path
            d="M-3,-2 L-10,-6 M-4,0 L-11,1 M-3,2 L-9,7 M3,-2 L10,-6 M4,0 L11,1 M3,2 L9,7"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </g>
      </svg>
    );
  }

  // 1: Gitáros alak (saját kép) – egészen a bal szélre tolva
  if (variant === 1) {
    return (
      <img
        src="./themes/tc-guitarist.png"
        alt=""
        className="special-motif special-motif-img special-motif-bl-flush"
      />
    );
  }

  // 2: Elektromos gitár sziluett + apró vörös szív – jobb oldalon
  if (variant === 2) {
    return (
      <svg
        className="special-motif special-motif-br"
        viewBox="0 0 220 220"
        width="220"
        height="220"
        fill="none"
      >
        <g transform="translate(22, 16) rotate(24 100 110)">
          {/* Gitárnyak és fej */}
          <rect x="95" y="10" width="10" height="102" rx="3" fill="currentColor" opacity="0.7" />
          <path
            d="M92 6 C92 0 108 0 109 8 L107 26 L93 26 Z"
            fill="currentColor"
            opacity="0.75"
          />
          {/* Hangolókulcsok */}
          <circle cx="89" cy="9" r="2.2" fill="currentColor" opacity="0.75" />
          <circle cx="89" cy="15" r="2.2" fill="currentColor" opacity="0.75" />
          <circle cx="89" cy="21" r="2.2" fill="currentColor" opacity="0.75" />
          {/* Gitártest (offset Jazzmaster stílus) */}
          <path
            d="M90 106 C76 102 64 112 68 128 C71 138 66 146 60 156 C52 172 64 198 92 202 C122 206 142 186 138 164 C135 150 128 144 130 132 C133 116 122 104 110 108 L105 114 L95 114 Z"
            fill="currentColor"
            opacity="0.65"
          />
          {/* Koptatólap és húrláb */}
          <ellipse cx="100" cy="156" rx="16" ry="22" fill="#ffffff" opacity="0.45" />
          <rect x="88" y="168" width="24" height="5" rx="2" fill="currentColor" opacity="0.85" />
          <rect x="90" y="144" width="20" height="4" rx="1.5" fill="currentColor" opacity="0.85" />
          <rect x="90" y="132" width="20" height="4" rx="1.5" fill="currentColor" opacity="0.85" />
        </g>
        {/* Apró vörös szív */}
        <path
          d="M158 72c-4.5-7.5-15-7.5-18.2.5-3.2 7.5 2.2 15.5 18.2 25 16-9.5 21.4-17.5 18.2-25-3.2-8-13.7-8-18.2-.5z"
          fill="var(--accent)"
          opacity="0.8"
        />
      </svg>
    );
  }

  // 3: Éjszakai félhold + denevérek + vörös csillag – bal oldalon
  return (
    <svg
      className="special-motif special-motif-tl"
      viewBox="0 0 220 220"
      width="210"
      height="210"
      fill="currentColor"
    >
      {/* Félhold */}
      <path
        d="M54 34a36 36 0 1 0 34 49 28 28 0 1 1-34-49z"
        opacity="0.65"
      />
      {/* Denevér 1 */}
      <path
        d="M138 88 C128 78 114 80 108 90 C116 88 122 91 124 96 C130 92 134 94 138 98 C142 94 146 92 152 96 C154 91 160 88 168 90 C162 80 148 78 138 88 Z"
        opacity="0.75"
      />
      {/* Denevér 2 */}
      <path
        d="M78 136 C71 129 60 130 55 138 C61 136 66 139 68 142 C72 139 75 141 78 144 C81 141 84 139 88 142 C90 139 95 136 101 138 C96 130 85 129 78 136 Z"
        opacity="0.65"
      />
      {/* Vörös csillag */}
      <path
        d="M114 42l2.4 7.2 7.2 2.4-7.2 2.4-2.4 7.2-2.4-7.2-7.2-2.4 7.2-2.4z"
        fill="var(--accent)"
        opacity="0.85"
      />
    </svg>
  );
}

function PridePrejudiceMotif({ variant }: { variant: number }) {
  // 0: Elizabeth & Mr. Darcy (saját rajz 1)
  if (variant === 0) {
    return (
      <img
        src="./themes/pp-couple-1.png"
        alt=""
        className="special-motif special-motif-img special-motif-br"
      />
    );
  }

  // 1: Viaszpecsétes levél & lúdtoll (Darcy levele)
  if (variant === 1) {
    return (
      <svg
        className="special-motif special-motif-tr"
        viewBox="0 0 220 220"
        width="220"
        height="220"
        fill="none"
        stroke="currentColor"
      >
        <g transform="translate(52,46) rotate(-8)" opacity="0.85">
          <rect x="0" y="0" width="124" height="82" rx="4" strokeWidth="2.2" />
          <path d="M2 2 L62 46 L122 2" strokeWidth="2" />
          <circle cx="62" cy="46" r="12" fill="var(--accent)" stroke="none" opacity="0.9" />
        </g>
        <g transform="translate(36,112) rotate(-28)" opacity="0.82">
          <path
            d="M0 44 C26 16 66 2 108 4 C90 22 60 36 24 40 Z"
            fill="currentColor"
            opacity="0.5"
          />
          <path d="M-8 50 Q42 22 106 4" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  // 2: Angol rózsa inda
  if (variant === 2) {
    return (
      <svg
        className="special-motif special-motif-bl"
        viewBox="0 0 220 220"
        width="220"
        height="220"
        fill="none"
        stroke="currentColor"
      >
        <path
          d="M20 210 C42 162 76 132 132 114 C160 105 182 88 196 64"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.8"
        />
        <path
          d="M54 166 C34 156 26 140 34 128 C48 134 58 148 54 166 Z"
          fill="currentColor"
          opacity="0.55"
        />
        <path
          d="M98 132 C108 110 124 102 136 108 C128 124 114 134 98 132 Z"
          fill="currentColor"
          opacity="0.55"
        />
        <path
          d="M148 106 C158 122 174 128 186 120 C178 106 164 100 148 106 Z"
          fill="currentColor"
          opacity="0.55"
        />
        <g transform="translate(132,76)" stroke="var(--accent)" strokeWidth="2.2" opacity="0.95">
          <circle r="19" fill="var(--accent)" opacity="0.32" stroke="none" />
          <path d="M0 -4 C6 -10 14 -4 10 4 C6 12 -8 12 -12 2 C-16 -8 -4 -18 8 -14" />
          <circle r="4.5" fill="var(--accent)" opacity="0.7" stroke="none" />
        </g>
      </svg>
    );
  }

  // 3: Porcelán teáscsésze & nyitott regény
  if (variant === 3) {
    return (
      <svg
        className="special-motif special-motif-br"
        viewBox="0 0 220 220"
        width="220"
        height="220"
        fill="none"
        stroke="currentColor"
      >
        <g strokeWidth="1.8" strokeLinecap="round" opacity="0.7">
          <path d="M126 74 Q120 62 128 50" />
          <path d="M144 70 Q138 56 146 44" />
        </g>
        <g transform="translate(96,86)" strokeWidth="2.2" opacity="0.82">
          <path d="M8 8 H68 C66 36 54 50 38 50 C22 50 10 36 8 8 Z" />
          <path d="M68 14 C82 14 82 36 62 36" />
          <ellipse cx="38" cy="54" rx="42" ry="6" />
        </g>
        <g transform="translate(36,154)" strokeWidth="2.1" opacity="0.8">
          <path d="M6 12 Q40 2 74 14 Q108 2 142 12 V42 Q108 32 74 44 Q40 32 6 42 Z" />
          <line x1="74" y1="14" x2="74" y2="44" />
        </g>
      </svg>
    );
  }

  // 4: Elizabeth & Mr. Darcy (saját rajz 2)
  return (
    <img
      src="./themes/pp-couple-2.png"
      alt=""
      className="special-motif special-motif-img special-motif-bl"
    />
  );
}
