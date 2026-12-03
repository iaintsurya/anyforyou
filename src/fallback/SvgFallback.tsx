/* ------------------------------------------------------------------ */
/*  SVG fallback                                                      */
/*                                                                     */
/*  Used only when WebGL is unavailable. A static, composed bouquet   */
/*  of layered paths so the artwork still loads and remains beautiful. */
/* ------------------------------------------------------------------ */

export default function SvgFallback({ ariaHidden }: { ariaHidden?: boolean }) {
  return (
    <svg
      viewBox="0 0 400 700"
      preserveAspectRatio="xMidYMid slice"
      style={{ width: '100%', height: '100%', display: 'block', background: '#080a10' }}
      aria-hidden={ariaHidden ?? true}
      role="img"
      aria-label="Midnight bouquet fallback"
    >
      <defs>
        <linearGradient id="leafGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#527c55" />
          <stop offset="100%" stopColor="#a0bf86" />
        </linearGradient>
        <radialGradient id="roseGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f19ab5" />
          <stop offset="100%" stopColor="#d84962" />
        </radialGradient>
        <radialGradient id="daisyGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#eec65d" />
        </radialGradient>
        <radialGradient id="blossomGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e9a7c3" />
          <stop offset="100%" stopColor="#b69bea" />
        </radialGradient>
      </defs>

      {/* stars */}
      <g fill="#ffffff" opacity="0.35">
        <circle cx="60" cy="40" r="0.8" />
        <circle cx="140" cy="95" r="0.6" />
        <circle cx="220" cy="55" r="0.9" />
        <circle cx="300" cy="130" r="0.5" />
        <circle cx="360" cy="70" r="0.7" />
        <circle cx="100" cy="200" r="0.6" />
        <circle cx="320" cy="170" r="0.8" />
        <circle cx="180" cy="260" r="0.5" />
      </g>

      {/* stems */}
      <g fill="none" stroke="#527c55" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M 130 690 Q 130 420 90 260" />
        <path d="M 170 690 Q 170 430 150 240" />
        <path d="M 210 690 Q 210 410 250 270" />
        <path d="M 250 690 Q 240 440 210 230" />
        <path d="M 290 690 Q 280 420 330 250" />
      </g>

      {/* leaves */}
      <g fill="url(#leafGrad)">
        <path d="M 110 430 Q 130 400 115 370 Q 100 410 110 430" />
        <path d="M 190 410 Q 210 380 195 350 Q 180 390 190 410" />
        <path d="M 260 390 Q 240 360 255 330 Q 245 370 260 390" />
        <path d="M 310 360 Q 330 330 320 300 Q 305 340 310 360" />
      </g>

      {/* flowers - bloomed */}
      <g fill="url(#roseGrad)">
        <circle cx="90" cy="250" r="24" />
        <circle cx="160" cy="230" r="22" />
        <circle cx="250" cy="260" r="20" />
        <circle cx="330" cy="240" r="18" />
      </g>
      <g fill="url(#daisyGrad)">
        <circle cx="130" cy="340" r="16" />
        <circle cx="210" cy="320" r="15" />
      </g>
      <g fill="url(#blossomGrad)">
        <circle cx="180" cy="400" r="14" />
        <circle cx="290" cy="380" r="13" />
      </g>
    </svg>
  );
}
