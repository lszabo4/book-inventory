import type { SpecialThemeId } from '../utils/theme';

export const SPECIAL_THEME_VARIANT_COUNT = 4;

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
];

export function pickRandomVariantIndex(exclude?: number): number {
  const candidates = Array.from({ length: SPECIAL_THEME_VARIANT_COUNT }, (_, i) => i).filter(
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
  const idx = Math.abs(variantIndex) % SPECIAL_THEME_VARIANT_COUNT;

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

  // 1: Kócos poszt-punk sziluett + félhold (Robert Smith ihletésű absztrakt sziluett)
  if (variant === 1) {
    return (
      <svg
        className="special-motif special-motif-br"
        viewBox="0 0 220 220"
        width="220"
        height="220"
        fill="currentColor"
      >
        {/* Félhold */}
        <path
          d="M168 32a24 24 0 1 0 22 33 19 19 0 1 1-22-33z"
          opacity="0.5"
        />
        {/* Kócos haj + váll sziluett */}
        <path
          d="M118 220 C118 182 134 166 154 162 C145 154 140 142 141 128 C132 130 124 123 128 114 C118 114 114 103 123 96 C115 88 122 76 134 78 C135 66 149 62 156 71 C164 60 179 65 180 77 C192 73 200 85 192 95 C202 101 198 115 187 117 C194 126 186 137 177 135 C177 146 172 156 165 162 C188 166 204 184 206 220 Z"
          opacity="0.55"
        />
        {/* Apró vörös rúzs-akcentus */}
        <path
          d="M153 136 Q159 140 165 136 Q159 138 153 136 Z"
          fill="var(--accent)"
          opacity="0.85"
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

  // 3: Bakelit lemez + csillagok
  return (
    <svg
      className="special-motif special-motif-br"
      viewBox="0 0 220 220"
      width="220"
      height="220"
      fill="none"
    >
      <g transform="translate(150,150)">
        <circle r="76" fill="currentColor" opacity="0.34" />
        <circle r="64" stroke="currentColor" strokeWidth="1.2" opacity="0.55" />
        <circle r="52" stroke="currentColor" strokeWidth="1.2" opacity="0.5" />
        <circle r="40" stroke="currentColor" strokeWidth="1.2" opacity="0.45" />
        <circle r="24" fill="var(--accent)" opacity="0.6" />
        <circle r="5" fill="#ffffff" opacity="0.9" />
      </g>
      <path
        d="M52 46l2.5 7.5 7.5 2.5-7.5 2.5L52 66l-2.5-7.5L42 56l7.5-2.5z"
        fill="var(--accent)"
        opacity="0.7"
      />
    </svg>
  );
}

function PridePrejudiceMotif({ variant }: { variant: number }) {
  // 0: Elizabeth & Mr. Darcy Regency ovális sziluett-kamea
  if (variant === 0) {
    return (
      <svg
        className="special-motif special-motif-br"
        viewBox="0 0 240 240"
        width="240"
        height="240"
        fill="none"
      >
        {/* Finom ovális kamea keret */}
        <ellipse
          cx="128"
          cy="128"
          rx="86"
          ry="98"
          stroke="currentColor"
          strokeWidth="1.5"
          opacity="0.5"
        />
        <ellipse
          cx="128"
          cy="128"
          rx="80"
          ry="92"
          stroke="var(--accent)"
          strokeWidth="1"
          strokeDasharray="3 4"
          opacity="0.65"
        />
        {/* Bal oldali profil: Elizabeth (Regency konty) */}
        <path
          d="M72 194 C74 170 84 160 94 155 C95 148 93 142 90 137 C95 135 98 131 98 126 C103 124 104 119 100 116 C105 112 104 105 98 103 C97 92 88 86 78 88 C72 82 62 86 64 95 C56 102 58 118 66 126 C64 136 70 146 78 152 C68 160 60 174 58 194 Z"
          fill="currentColor"
          opacity="0.55"
        />
        {/* Jobb oldali profil: Mr. Darcy (magas Regency gallér / nyakkendő) */}
        <path
          d="M196 194 C194 168 184 156 172 152 C170 144 171 138 174 134 C168 133 165 129 166 124 C161 122 160 117 164 113 C159 109 160 102 167 99 C168 88 178 81 189 85 C198 89 202 102 198 114 C196 124 192 132 186 138 C186 145 188 150 192 154 C202 162 208 176 210 194 Z"
          fill="currentColor"
          opacity="0.55"
        />
        {/* Finom alsó dísz */}
        <path
          d="M108 206 Q128 214 148 206"
          stroke="var(--accent)"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.7"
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
        {/* Boríték */}
        <g transform="translate(54,48) rotate(-8)" opacity="0.65">
          <rect x="0" y="0" width="124" height="82" rx="4" strokeWidth="1.5" />
          <path d="M2 2 L62 46 L122 2" strokeWidth="1.4" />
          {/* Viaszpecsét */}
          <circle cx="62" cy="46" r="11" fill="var(--accent)" stroke="none" opacity="0.75" />
        </g>
        {/* Lúdtoll */}
        <g transform="translate(36,112) rotate(-28)" opacity="0.6">
          <path
            d="M0 44 C26 16 66 2 108 4 C90 22 60 36 24 40 Z"
            fill="currentColor"
            opacity="0.35"
          />
          <path d="M-8 50 Q42 22 106 4" strokeWidth="1.4" strokeLinecap="round" />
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
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.55"
        />
        {/* Levelek */}
        <path
          d="M54 166 C34 156 26 140 34 128 C48 134 58 148 54 166 Z"
          fill="currentColor"
          opacity="0.35"
        />
        <path
          d="M98 132 C108 110 124 102 136 108 C128 124 114 134 98 132 Z"
          fill="currentColor"
          opacity="0.35"
        />
        <path
          d="M148 106 C158 122 174 128 186 120 C178 106 164 100 148 106 Z"
          fill="currentColor"
          opacity="0.35"
        />
        {/* Stilízált angol rózsa */}
        <g transform="translate(132,76)" stroke="var(--accent)" strokeWidth="1.5" opacity="0.8">
          <circle r="18" fill="var(--accent)" opacity="0.22" stroke="none" />
          <path d="M0 -4 C6 -10 14 -4 10 4 C6 12 -8 12 -12 2 C-16 -8 -4 -18 8 -14" />
          <circle r="4" fill="var(--accent)" opacity="0.5" stroke="none" />
        </g>
      </svg>
    );
  }

  // 3: Porcelán teáscsésze & nyitott regény
  return (
    <svg
      className="special-motif special-motif-br"
      viewBox="0 0 220 220"
      width="220"
      height="220"
      fill="none"
      stroke="currentColor"
    >
      {/* Finom gőz */}
      <g strokeWidth="1.2" strokeLinecap="round" opacity="0.45">
        <path d="M126 74 Q120 62 128 50" />
        <path d="M144 70 Q138 56 146 44" />
      </g>
      {/* Teáscsésze + csészealj */}
      <g transform="translate(96,86)" strokeWidth="1.5" opacity="0.6">
        <path d="M8 8 H68 C66 36 54 50 38 50 C22 50 10 36 8 8 Z" />
        <path d="M68 14 C82 14 82 36 62 36" />
        <ellipse cx="38" cy="54" rx="42" ry="6" />
      </g>
      {/* Nyitott könyv */}
      <g transform="translate(36,154)" strokeWidth="1.4" opacity="0.55">
        <path d="M6 12 Q40 2 74 14 Q108 2 142 12 V42 Q108 32 74 44 Q40 32 6 42 Z" />
        <line x1="74" y1="14" x2="74" y2="44" />
      </g>
    </svg>
  );
}
