interface CoverArtworkProps {
  presetId?: 'hermes' | 'stoicism' | 'generic';
  title?: string;
}

/**
 * Editorial 16:9 vector thumbnail artwork rendered inside the 1:1 cover crop frame
 * so drag-panning and zoom behave identically to a real 1280x720 YouTube thumbnail.
 */
export function CoverArtwork({ presetId = 'hermes', title }: CoverArtworkProps) {
  if (presetId === 'stoicism') {
    return (
      <svg
        viewBox="0 0 1280 720"
        className="w-full h-full object-cover select-none pointer-events-none"
        role="img"
        aria-label={title || 'Miniatura de conferencia de estoicismo'}
      >
        <defs>
          <linearGradient id="stoic-bg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1E2024" />
            <stop offset="55%" stopColor="#2B2E33" />
            <stop offset="100%" stopColor="#15171A" />
          </linearGradient>
          <radialGradient id="stoic-light" cx="50%" cy="38%" r="55%">
            <stop offset="0%" stopColor="#EAE6DC" stopOpacity="0.24" />
            <stop offset="65%" stopColor="#C8C2B4" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#15171A" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#stoic-bg)" />
        <rect width="1280" height="720" fill="url(#stoic-light)" />

        {/* Architectural Stoa colonnade */}
        <g stroke="#D8D3C8" strokeOpacity="0.22" fill="none">
          <line x1="160" y1="590" x2="1120" y2="590" strokeWidth="2" />
          <line x1="200" y1="612" x2="1080" y2="612" strokeWidth="1.5" />
          <line x1="220" y1="140" x2="1060" y2="140" strokeWidth="2" />
          <line x1="240" y1="162" x2="1040" y2="162" strokeWidth="1" />
        </g>

        {/* Fluted marble columns */}
        {[310, 445, 835, 970].map((x) => (
          <g key={x} opacity="0.22">
            <rect x={x - 24} y="162" width="48" height="428" fill="#E5E0D5" />
            <line x1={x - 10} y1="162" x2={x - 10} y2="590" stroke="#181A1E" strokeWidth="2" />
            <line x1={x + 10} y1="162" x2={x + 10} y2="590" stroke="#181A1E" strokeWidth="2" />
            <rect x={x - 32} y="146" width="64" height="16" fill="#EAE6DC" />
            <rect x={x - 32} y="574" width="64" height="16" fill="#EAE6DC" />
          </g>
        ))}

        {/* Central sundial / compass medallion */}
        <g transform="translate(640 360)">
          <circle r="196" fill="#181A1E" fillOpacity="0.6" stroke="#DED8CC" strokeWidth="1.5" strokeOpacity="0.65" />
          <circle r="168" fill="none" stroke="#DED8CC" strokeWidth="1" strokeDasharray="3 6" strokeOpacity="0.5" />
          <circle r="112" fill="none" stroke="#DED8CC" strokeWidth="1.2" strokeOpacity="0.4" />
          <line x1="-196" y1="0" x2="196" y2="0" stroke="#DED8CC" strokeWidth="1" strokeOpacity="0.3" />
          <line x1="0" y1="-196" x2="0" y2="196" stroke="#DED8CC" strokeWidth="1" strokeOpacity="0.3" />
          <polygon points="0,-138 22,0 0,138 -22,0" fill="#EAE6DC" fillOpacity="0.16" stroke="#EAE6DC" strokeWidth="1.4" />
          <circle r="16" fill="#EAE6DC" fillOpacity="0.88" />
        </g>

        {/* Quiet typographic plate */}
        <text
          x="640"
          y="658"
          textAnchor="middle"
          fill="#EAE6DC"
          fillOpacity="0.72"
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontSize="22"
          letterSpacing="6"
          fontWeight="600"
        >
          ESTOICISMO PRÁCTICO
        </text>
      </svg>
    );
  }

  if (presetId === 'generic') {
    return (
      <svg
        viewBox="0 0 1280 720"
        className="w-full h-full object-cover select-none pointer-events-none"
        role="img"
        aria-label={title || 'Miniatura del video'}
      >
        <defs>
          <linearGradient id="gen-bg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1B2332" />
            <stop offset="100%" stopColor="#111622" />
          </linearGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#gen-bg)" />
        <g transform="translate(640 360)" stroke="#CBD5E1" fill="none" opacity="0.45">
          <circle r="210" strokeWidth="1.5" />
          <circle r="145" strokeWidth="1" strokeDasharray="4 6" />
          <circle r="80" strokeWidth="1.5" />
          <line x1="-260" y1="0" x2="260" y2="0" strokeWidth="1" />
          <line x1="0" y1="-260" x2="0" y2="260" strokeWidth="1" />
        </g>
        <text
          x="640"
          y="368"
          textAnchor="middle"
          fill="#F8FAFC"
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontSize="30"
          fontWeight="600"
          letterSpacing="3"
        >
          VOZZBOOK AUDIO
        </text>
      </svg>
    );
  }

  // Default: Hermes Trismegisto — documentary archaeology warm limestone & Alexandrian geometry
  return (
    <svg
      viewBox="0 0 1280 720"
      className="w-full h-full object-cover select-none pointer-events-none"
      role="img"
      aria-label={title || 'Miniatura de Hermes Trismegisto'}
    >
      <defs>
        <linearGradient id="hermes-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2A231B" />
          <stop offset="48%" stopColor="#3B3126" />
          <stop offset="100%" stopColor="#1B1713" />
        </linearGradient>
        <radialGradient id="hermes-glow" cx="50%" cy="44%" r="52%">
          <stop offset="0%" stopColor="#E6C999" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#C49E66" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#1B1713" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gold-stroke" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F0D8AE" />
          <stop offset="100%" stopColor="#B88E52" />
        </linearGradient>
      </defs>

      <rect width="1280" height="720" fill="url(#hermes-bg)" />
      <rect width="1280" height="720" fill="url(#hermes-glow)" />

      {/* Subtle architectural papyrus grid lines */}
      <g stroke="#E6C999" strokeOpacity="0.11" strokeWidth="1">
        <line x1="0" y1="180" x2="1280" y2="180" />
        <line x1="0" y1="540" x2="1280" y2="540" />
        <line x1="280" y1="0" x2="280" y2="720" />
        <line x1="1000" y1="0" x2="1000" y2="720" />
      </g>

      {/* Stele arch & Hellenistic astrolabe emblem */}
      <g transform="translate(640 340)">
        <path
          d="M -210 250 L -210 -60 A 210 210 0 0 1 210 -60 L 210 250 Z"
          fill="#201B15"
          fillOpacity="0.55"
          stroke="url(#gold-stroke)"
          strokeWidth="1.8"
          strokeOpacity="0.65"
        />
        <path
          d="M -182 232 L -182 -56 A 182 182 0 0 1 182 -56 L 182 232"
          fill="none"
          stroke="#E6C999"
          strokeWidth="1"
          strokeOpacity="0.3"
        />

        {/* Astrolabe & Caduceus geometric relief */}
        <circle cy="-36" r="128" fill="none" stroke="url(#gold-stroke)" strokeWidth="2" strokeOpacity="0.85" />
        <circle cy="-36" r="96" fill="none" stroke="#E6C999" strokeWidth="1.2" strokeDasharray="4 6" strokeOpacity="0.55" />
        <polygon
          points="0,-142 92,16 -92,16"
          fill="none"
          stroke="#E6C999"
          strokeWidth="1.5"
          strokeOpacity="0.7"
        />
        <polygon
          points="0,70 92,-88 -92,-88"
          fill="none"
          stroke="#E6C999"
          strokeWidth="1.2"
          strokeOpacity="0.4"
        />
        <line x1="0" y1="-168" x2="0" y2="112" stroke="url(#gold-stroke)" strokeWidth="2.5" />
        <circle cy="-36" r="22" fill="#2A231B" stroke="url(#gold-stroke)" strokeWidth="2.5" />
        <circle cy="-36" r="7" fill="#F0D8AE" />

        {/* Engraved epigraphic bars */}
        <line x1="-110" y1="144" x2="110" y2="144" stroke="#E6C999" strokeWidth="1.5" strokeOpacity="0.5" />
        <line x1="-70" y1="164" x2="70" y2="164" stroke="#E6C999" strokeWidth="1" strokeOpacity="0.35" />
      </g>

      {/* Editorial documentary title inside the 1:1 center crop region */}
      <text
        x="640"
        y="552"
        textAnchor="middle"
        fill="#F4E5CA"
        fontFamily="Plus Jakarta Sans, sans-serif"
        fontSize="26"
        fontWeight="700"
        letterSpacing="4"
      >
        HERMES TRISMEGISTO
      </text>
      <text
        x="640"
        y="584"
        textAnchor="middle"
        fill="#D5BC94"
        fontFamily="JetBrains Mono, monospace"
        fontSize="14"
        letterSpacing="3"
      >
        EVIDENCIAS ARQUEOLÓGICAS · ALEJANDRÍA
      </text>
    </svg>
  );
}
