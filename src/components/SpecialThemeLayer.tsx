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

  // 1: Hátulról álló, kócos hajú gitáros sziluett balra nyúló gitárnyakkal
  if (variant === 1) {
    return (
      <svg
        className="special-motif special-motif-br"
        viewBox="0 0 220 260"
        width="210"
        height="250"
        fill="currentColor"
      >
        {/* Balra nyúló gitárnyak + hangolófej */}
        <path
          d="M118 118 L34 80 L30 74 C22 72 18 78 24 84 L32 88 L114 128 Z"
          opacity="0.82"
        />
        {/* Hangolókulcsok */}
        <circle cx="28" cy="72" r="1.8" opacity="0.85" />
        <circle cx="33" cy="74" r="1.8" opacity="0.85" />
        <circle cx="38" cy="76" r="1.8" opacity="0.85" />
        <circle cx="43" cy="78" r="1.8" opacity="0.85" />
        {/* Kócos haj + hátulról álló alak sziluett */}
        <path
          d="M126 32 L133 18 L139 30 L150 16 L151 31 L165 21 L161 36 L176 33 L167 46 L181 51 L168 58 L176 68 L161 67 C160 72 156 76 152 78 C164 84 170 96 170 116 L167 160 L158 162 L156 218 L160 248 L142 248 L138 206 L133 176 L126 210 L122 248 L104 248 L108 198 L108 160 L100 158 L102 126 C102 104 108 86 122 80 C118 76 116 70 118 64 L106 60 L117 52 L106 42 L119 41 L115 28 Z"
          opacity="0.78"
        />
      </svg>
    );
  }

  // 2: Elektromos gitár sziluett + apró vörös szív (Friday I'm in Love / Wish hangulat)
  if (variant === 2) {
    return (
      <svg
        className="special-motif special-motif-bl"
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

  // 3: Éjszakai félhold + denevérek + vörös csillag
  return (
    <svg
      className="special-motif special-motif-tr"
      viewBox="0 0 220 220"
      width="210"
      height="210"
      fill="currentColor"
    >
      {/* Félhold */}
      <path
        d="M148 34a36 36 0 1 0 34 49 28 28 0 1 1-34-49z"
        opacity="0.65"
      />
      {/* Denevér 1 */}
      <path
        d="M72 88 C62 78 48 80 42 90 C50 88 56 91 58 96 C64 92 68 94 72 98 C76 94 80 92 86 96 C88 91 94 88 102 90 C96 80 82 78 72 88 Z"
        opacity="0.75"
      />
      {/* Denevér 2 */}
      <path
        d="M136 132 C129 125 118 126 113 134 C119 132 124 135 126 138 C130 135 133 137 136 140 C139 137 142 135 146 138 C148 135 153 132 159 134 C154 126 143 125 136 132 Z"
        opacity="0.65"
      />
      {/* Vörös csillag */}
      <path
        d="M104 42l2.4 7.2 7.2 2.4-7.2 2.4-2.4 7.2-2.4-7.2-7.2-2.4 7.2-2.4z"
        fill="var(--accent)"
        opacity="0.85"
      />
    </svg>
  );
}

function PridePrejudiceMotif({ variant }: { variant: number }) {
  // 0: Regency táncoló pár sziluett (Büszkeség és balítélet bál hangulat)
  if (variant === 0) {
    return (
      <svg
        className="special-motif special-motif-br"
        viewBox="0 0 240 240"
        width="230"
        height="230"
        fill="currentColor"
      >
        {/* Női alak (empire ruha + konty) */}
        <path
          d="M92 64a11 11 0 1 1 0.1 0z M78 60a6 6 0 1 1 0.1 0z"
          opacity="0.8"
        />
        <path
          d="M90 78 C98 78 106 86 114 96 L128 92 L130 98 L112 106 C106 114 106 124 114 148 C122 174 130 200 134 218 L60 218 C64 194 72 162 78 132 C80 118 78 104 82 90 C84 82 86 78 90 78 Z"
          opacity="0.78"
        />
        {/* Férfi alak (frakk + meghajló tartás) */}
        <path d="M150 58a11 11 0 1 1 0.1 0z" opacity="0.8" />
        <path
          d="M148 72 C160 72 168 82 168 98 L168 136 L176 168 L166 168 L158 140 L152 218 L138 218 L142 156 L134 218 L122 218 L132 134 L126 100 L114 96 L116 90 L132 90 C136 80 140 72 148 72 Z"
          opacity="0.78"
        />
        {/* Finom díszítő ív alul */}
        <path
          d="M52 224 Q120 232 188 224"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.85"
        />
      </svg>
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

  // 4: Pemberley vidéki kúria & kerti boltív
  return (
    <svg
      className="special-motif special-motif-bl"
      viewBox="0 0 240 200"
      width="240"
      height="200"
      fill="none"
      stroke="currentColor"
    >
      {/* Kúria homlokzat */}
      <g strokeWidth="2" opacity="0.82">
        <polygon points="120,48 64,84 176,84" fill="currentColor" opacity="0.2" />
        <polygon points="120,48 64,84 176,84" />
        <rect x="44" y="84" width="152" height="84" />
        {/* Oszlopok */}
        <line x1="84" y1="84" x2="84" y2="168" />
        <line x1="108" y1="84" x2="108" y2="168" />
        <line x1="132" y1="84" x2="132" y2="168" />
        <line x1="156" y1="84" x2="156" y2="168" />
        {/* Íves bejárat */}
        <path d="M110 168 V136 A10 10 0 0 1 130 136 V168" fill="var(--accent)" opacity="0.45" />
        {/* Oldalsó ablakok */}
        <rect x="56" y="102" width="14" height="22" rx="2" />
        <rect x="170" y="102" width="14" height="22" rx="2" />
        <line x1="24" y1="168" x2="216" y2="168" strokeWidth="2.4" />
      </g>
    </svg>
  );
}
