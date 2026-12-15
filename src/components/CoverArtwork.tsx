interface CoverArtworkProps {
  presetId?: 'hermes' | 'stoicism' | 'generic';
  title?: string;
}

/**
 * Editorial 16:9 vector thumbnail artwork rendered inside the 1:1 cover crop frame
 * as fallback before a YouTube thumbnail or custom cover is cached.
 */
export function CoverArtwork({ presetId = 'generic', title }: CoverArtworkProps) {
  if (presetId === 'stoicism') {
    return (
      <svg
        viewBox="0 0 1280 720"
        className="w-full h-full object-cover select-none pointer-events-none"
        role="img"
        aria-label={title || 'Miniatura de conferencia'}
      >
        <defs>
          <linearGradient id="stoic-bg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1E2024" />
            <stop offset="55%" stopColor="#2B2E33" />
            <stop offset="100%" stopColor="#15171A" />
          </linearGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#stoic-bg)" />
        <g transform="translate(640 360)">
          <circle
            r="196"
            fill="#181A1E"
            fillOpacity="0.6"
            stroke="#DED8CC"
            strokeWidth="1.5"
            strokeOpacity="0.65"
          />
          <circle r="112" fill="none" stroke="#DED8CC" strokeWidth="1.2" strokeOpacity="0.4" />
          <circle r="16" fill="#EAE6DC" fillOpacity="0.88" />
        </g>
      </svg>
    );
  }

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
        VOZZBOOK SUITE
      </text>
    </svg>
  );
}
