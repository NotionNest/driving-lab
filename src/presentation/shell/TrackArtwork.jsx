export function TrackArtwork() {
  return (
    <svg className="hero-art" viewBox="0 0 600 410" fill="none" aria-hidden="true">
      <defs>
        <pattern id="hero-grid" width="23" height="23" patternUnits="userSpaceOnUse">
          <path d="M23 0H0v23" stroke="#486052" strokeOpacity=".46" strokeWidth="1" />
        </pattern>
        <radialGradient
          id="track-glow"
          cx="0"
          cy="0"
          r="1"
          gradientTransform="translate(340 190) rotate(88) scale(240 330)"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#6a9350" stopOpacity=".44" />
          <stop offset="1" stopColor="#253f30" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="600" height="410" fill="url(#track-glow)" />
      <rect x="15" y="15" width="570" height="380" fill="url(#hero-grid)" opacity=".65" />
      <g transform="rotate(-25 325 210)">
        <path
          d="M54 262h302c117 0 177-44 177-122"
          stroke="#12221d"
          strokeWidth="124"
          strokeLinecap="round"
        />
        <path
          d="M55 201h300c79 0 118-23 118-61M55 323h300c151 0 239-69 239-183"
          stroke="#7d9d75"
          strokeWidth="1.7"
        />
        <path
          d="M53 262h303c117 0 178-44 178-122"
          stroke="#acbf9c"
          strokeOpacity=".7"
          strokeWidth="2"
          strokeDasharray="10 17"
        />
        <path
          d="M113 207v110m18-110v110m24-110v110"
          stroke="#bbd7ab"
          strokeOpacity=".36"
          strokeWidth="1"
        />
        <path
          d="M176 295h282"
          stroke="#c7f679"
          strokeOpacity=".7"
          strokeDasharray="4 8"
          strokeWidth="2"
        />
        <path d="M433 289l15 6-15 6" stroke="#c7f679" strokeWidth="2" />
        <g transform="translate(310 262)">
          <ellipse cx="5" cy="5" rx="63" ry="36" fill="#a0ea68" opacity=".12" />
          <rect x="-46" y="-21" width="93" height="46" rx="14" fill="#091813" />
          <rect
            x="-45"
            y="-23"
            width="89"
            height="43"
            rx="13"
            fill="#c8f583"
            stroke="#e7ffb8"
            strokeWidth="2"
          />
          <path
            d="M-21-16h39l9 9v14l-9 8h-39l-8-7V-8l8-8Z"
            fill="#2b4439"
            stroke="#7aaf66"
            strokeWidth="2"
          />
          <path d="M-15-13h15v25h-15z" fill="#9fcba0" opacity=".31" />
          <path d="M-38-15v8m0 13v8" stroke="#eab795" strokeWidth="3" strokeLinecap="round" />
          <path d="M37-15v8m0 13v8" stroke="#f3fed7" strokeWidth="3" strokeLinecap="round" />
        </g>
      </g>
      <path
        d="M447 85h111m-111 0v-10m111 10v-10 M75 308v46h45 M522 305h42v-52"
        stroke="#a4c390"
        strokeOpacity=".49"
        strokeWidth="1.2"
      />
      <text x="488" y="68" fill="#a9bc9e" fontSize="12" fontFamily="monospace">
        DL / 01
      </text>
      <text x="429" y="365" fill="#abc99a" fontSize="11" fontFamily="monospace" letterSpacing="2">
        TRAINING GRID
      </text>
    </svg>
  );
}
