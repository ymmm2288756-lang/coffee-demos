/* Иллюстрации для карточек и плиток: кофе, зерно, стаканчик, турка (SVG, не фото) */

const INK = "#161210";
const CARD = "#fffaf4";

function Sparkle({ x, y, s = 1, color = "var(--brand)" }) {
  return (
    <path
      d={`M${x} ${y - 12 * s} V${y + 12 * s} M${x - 12 * s} ${y} H${x + 12 * s}`}
      stroke={color}
      strokeWidth={4 * s}
      strokeLinecap="round"
    />
  );
}

function Dots() {
  return (
    <g fill="var(--brand)" opacity=".35">
      <circle cx="56" cy="86" r="4" />
      <circle cx="272" cy="120" r="5" />
      <circle cx="262" cy="318" r="4" />
      <circle cx="58" cy="304" r="3" />
    </g>
  );
}

const BEAN_PATH =
  "M0 -95 C 55 -95 80 -45 73 10 C 68 58 40 95 0 95 C -40 95 -68 58 -73 10 C -80 -45 -55 -95 0 -95 Z";
const BEAN_CREASE = "M-12 -78 C 22 -50 -22 -10 8 28 C 24 48 4 74 -6 84";

export function ArtBean() {
  return (
    <svg viewBox="0 0 320 400" role="presentation" focusable="false">
      <rect width="320" height="400" fill={CARD} />
      <circle cx="160" cy="204" r="122" fill="var(--brand)" opacity=".1" />
      <Dots />
      <g transform="translate(148 198) rotate(-20)">
        <path d={BEAN_PATH} fill="#ffffff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d={BEAN_CREASE} fill="none" stroke="var(--brand)" strokeWidth="9" strokeLinecap="round" />
        <path
          d="M-52 -42 C -62 -14 -60 22 -46 48"
          fill="none"
          stroke={INK}
          strokeWidth="4"
          strokeLinecap="round"
          opacity=".22"
        />
      </g>
      <g transform="translate(240 306) rotate(28) scale(0.42)">
        <path d={BEAN_PATH} fill="var(--brand)" stroke={INK} strokeWidth="8" strokeLinejoin="round" />
        <path d={BEAN_CREASE} fill="none" stroke={CARD} strokeWidth="11" strokeLinecap="round" />
      </g>
      <Sparkle x={242} y={92} s={1.1} />
      <Sparkle x={72} y={262} s={0.75} />
      <Sparkle x={230} y={352} s={0.65} />
    </svg>
  );
}

export function ArtCup() {
  return (
    <svg viewBox="0 0 320 400" role="presentation" focusable="false">
      <rect width="320" height="400" fill={CARD} />
      <circle cx="160" cy="208" r="122" fill="var(--brand)" opacity=".1" />
      <Dots />
      <g fill="none" stroke="var(--brand)" strokeWidth="6" strokeLinecap="round" opacity=".7">
        <path d="M136 88 C 126 72 146 62 136 44" />
        <path d="M160 82 C 150 66 170 56 160 38" />
        <path d="M184 88 C 174 72 194 62 184 44" />
      </g>
      <path
        d="M104 128 H216 L194 322 Q192 336 178 336 H142 Q128 336 126 322 Z"
        fill="#ffffff"
        stroke={INK}
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M116 196 L204 196 L196 266 L124 266 Z" fill="var(--brand)" opacity=".22" />
      <path d="M116 196 L204 196 L196 266 L124 266 Z" fill="none" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <g stroke="var(--brand)" strokeWidth="4" strokeLinecap="round" opacity=".8">
        <path d="M134 208 L130 256" />
        <path d="M152 208 L149 256" />
        <path d="M170 208 L168 256" />
        <path d="M188 208 L186 256" />
      </g>
      <path d="M112 128 H208 L204 112 H116 Z" fill="#ffffff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M98 102 Q160 84 222 102 L216 114 H104 Z" fill="var(--brand)" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <rect x="96" y="98" width="128" height="14" rx="7" fill="var(--brand)" stroke={INK} strokeWidth="5" />
      <Sparkle x={246} y={110} s={1.05} />
      <Sparkle x={74} y={268} s={0.72} />
      <Sparkle x={242} y={330} s={0.62} />
    </svg>
  );
}

export function ArtCezve() {
  return (
    <svg viewBox="0 0 320 400" role="presentation" focusable="false">
      <rect width="320" height="400" fill={CARD} />
      <circle cx="160" cy="206" r="122" fill="var(--brand)" opacity=".1" />
      <Dots />
      <g fill="none" stroke="var(--brand)" strokeWidth="6" strokeLinecap="round" opacity=".7">
        <path d="M138 146 C 128 130 148 120 138 102" />
        <path d="M160 140 C 150 124 170 114 160 96" />
        <path d="M182 146 C 172 130 192 120 182 102" />
      </g>
      <g transform="rotate(-34 198 176)">
        <rect x="190" y="166" width="112" height="18" rx="9" fill="var(--brand)" stroke={INK} strokeWidth="5" />
        <circle cx="304" cy="175" r="15" fill="var(--brand)" stroke={INK} strokeWidth="5" />
      </g>
      <path
        d="M118 192 H202 L184 322 Q182 336 168 336 H152 Q138 336 136 322 Z"
        fill="#ffffff"
        stroke={INK}
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M124 214 L196 214 L190 258 L130 258 Z" fill="var(--brand)" opacity=".24" />
      <path d="M152 212 L148 336" stroke={INK} strokeWidth="3.5" strokeLinecap="round" opacity=".25" />
      <rect x="108" y="174" width="104" height="20" rx="10" fill="var(--brand)" stroke={INK} strokeWidth="5" />
      <path d="M124 192 Q160 204 196 192" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" opacity=".4" />
      <Sparkle x={246} y={88} s={1.1} />
      <Sparkle x={78} y={270} s={0.75} />
      <Sparkle x={236} y={342} s={0.65} />
    </svg>
  );
}

/* Маленькие иконки для плиток и карточек преимуществ */
export function TileIcon({ kind }) {
  if (kind === "bakery") {
    return (
      <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <path
          d="M22 74 C 18 50 42 30 68 36 C 86 40 98 56 96 74 C 92 88 78 90 70 80 C 64 72 58 72 52 80 C 44 90 28 88 22 74 Z"
          fill="var(--brand)"
          fillOpacity=".14"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path d="M42 46 L54 60 M58 42 L70 56 M74 48 L84 62" stroke="var(--brand)" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M32 78 C 38 72 44 72 48 78" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "cafe") {
    return (
      <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <path d="M28 48 H92 V94 H28 Z" fill="var(--brand)" fillOpacity=".14" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M24 48 L32 34 H88 L96 48 Z" fill="var(--brand)" fillOpacity=".2" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M40 48 V80 M60 48 V80 M80 48 V80" stroke="currentColor" strokeWidth="2.2" opacity=".55" />
        <path d="M24 94 H96" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M52 26 C 48 20 56 16 52 10 M68 26 C 64 20 72 16 68 10" stroke="var(--brand)" strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "pin") {
    return (
      <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <path d="M60 18c-16 0-28 12-28 28 0 20 28 54 28 54s28-34 28-54c0-16-12-28-28-28Z" fill="var(--brand)" fillOpacity=".14" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
        <circle cx="60" cy="46" r="10" stroke="var(--brand)" strokeWidth="4" />
      </svg>
    );
  }
  if (kind === "phone") {
    return (
      <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <path
          d="M40 26c-6 2-10 8-9 15 3 22 20 39 42 44 8 2 15-2 18-9l-14-10-8 6c-8-4-15-11-19-19l6-8-8-14c-3-3-5-5-8-5Z"
          fill="var(--brand)"
          fillOpacity=".14"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path d="M68 34c8 2 14 8 16 16M66 46c4 1 7 4 8 8" stroke="var(--brand)" strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <path d="M30 48 H78 V72 Q78 88 62 88 H46 Q30 88 30 72 Z" fill="var(--brand)" fillOpacity=".14" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M78 56 H86 Q96 56 96 66 Q96 76 78 76" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M26 96 H86" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M46 38 C 42 32 50 28 46 20 M62 38 C 58 32 66 28 62 20" stroke="var(--brand)" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

export function FeatureIcon({ kind }) {
  const stroke = { stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" };
  if (kind === "star") {
    return (
      <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <path d="M60 22l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3 11-24Z" fill="var(--brand)" fillOpacity=".14" {...stroke} />
      </svg>
    );
  }
  if (kind === "chat") {
    return (
      <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <path d="M26 32h68a8 8 0 0 1 8 8v34a8 8 0 0 1-8 8H56l-18 14V82H26a8 8 0 0 1-8-8V40a8 8 0 0 1 8-8Z" fill="var(--brand)" fillOpacity=".14" {...stroke} />
        <path d="M38 48h44M38 60h30" {...stroke} />
      </svg>
    );
  }
  if (kind === "clock") {
    return (
      <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <circle cx="60" cy="60" r="36" fill="var(--brand)" fillOpacity=".14" {...stroke} />
        <path d="M60 40v22l14 10" {...stroke} />
      </svg>
    );
  }
  if (kind === "phone") {
    return (
      <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <path
          d="M38 22c-6 2-10 8-9 15 3 23 21 41 44 44 8 2 15-2 18-9l-15-11-8 6c-9-4-16-11-20-20l6-8-9-14c-3-3-5-4-7-3Z"
          fill="var(--brand)"
          fillOpacity=".14"
          {...stroke}
        />
      </svg>
    );
  }
  if (kind === "pin") {
    return (
      <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <path d="M60 16c-16 0-28 12-28 28 0 20 28 56 28 56s28-36 28-56c0-16-12-28-28-28Z" fill="var(--brand)" fillOpacity=".14" {...stroke} />
        <circle cx="60" cy="44" r="10" {...stroke} />
      </svg>
    );
  }
  if (kind === "share") {
    return (
      <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <circle cx="34" cy="60" r="11" fill="var(--brand)" fillOpacity=".14" {...stroke} />
        <circle cx="84" cy="34" r="11" fill="var(--brand)" fillOpacity=".14" {...stroke} />
        <circle cx="84" cy="86" r="11" fill="var(--brand)" fillOpacity=".14" {...stroke} />
        <path d="M44 54l30-15M44 66l30 15" {...stroke} />
      </svg>
    );
  }
  if (kind === "cup") {
    return (
      <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <path d="M32 50 H80 V76 Q80 92 64 92 H48 Q32 92 32 76 Z" fill="var(--brand)" fillOpacity=".14" {...stroke} />
        <path d="M80 58 H88 Q99 58 99 68 Q99 80 80 80" {...stroke} />
        <path d="M28 101 H88" {...stroke} />
        <path d="M48 40 C 44 34 52 30 48 22 M64 40 C 60 34 68 30 64 22" stroke="var(--brand)" strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <path
        d="M60 20 C 92 20 102 52 94 78 C 88 98 74 100 62 96 C 56 104 44 104 38 96 C 26 92 18 74 22 52 C 27 32 42 20 60 20 Z"
        fill="var(--brand)"
        fillOpacity=".14"
        {...stroke}
      />
      <path d="M56 30 C 72 44 48 64 64 88" stroke="var(--brand)" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}

/* Стрелка «наружу» как в Шмульберке */
export function ArrowUpRight() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7 17 17 7M8 7h9v9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowDown() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14m-6-6 6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowUp() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 19V5m-6 6 6-6 6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
