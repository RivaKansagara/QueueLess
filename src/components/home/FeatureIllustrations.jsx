import React from 'react';

export const BookingIllustration = () => (
  <svg viewBox="0 0 160 150" fill="none" className="w-full h-full" aria-hidden="true">
    {/* Soft Light Blue Organic Blob */}
    <path
      d="M24 68C18 36 48 16 84 18C122 20 144 46 138 82C132 118 102 136 66 132C34 128 30 98 24 68Z"
      fill="#DBEAFE"
    />
    {/* Subtle Blue Accent Shapes */}
    <path
      d="M26 108C20 92 26 76 38 70C42 86 38 102 26 108Z"
      fill="#2563EB"
      fillOpacity="0.22"
    />
    <path
      d="M128 112C138 98 136 82 126 72C118 84 118 100 128 112Z"
      fill="#2563EB"
      fillOpacity="0.18"
    />

    {/* Angled Phone Body */}
    <g transform="rotate(-7 80 75)">
      <rect x="44" y="20" width="72" height="112" rx="14" fill="#172554" />
      <rect x="49" y="26" width="62" height="100" rx="10" fill="#FFFFFF" />
      {/* Speaker notch */}
      <rect x="70" y="30" width="20" height="3.5" rx="1.75" fill="#DBEAFE" />

      {/* Token Card Inside Screen */}
      <rect
        x="56"
        y="42"
        width="48"
        height="46"
        rx="8"
        fill="#F8FAFC"
        stroke="#2563EB"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <rect x="64" y="49" width="32" height="12" rx="4" fill="#2563EB" />
      <text
        x="80"
        y="57.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="6.5"
        fontWeight="700"
        fontFamily="Inter, sans-serif"
      >
        TOKEN
      </text>
      <text
        x="80"
        y="76"
        textAnchor="middle"
        fill="#172554"
        fontSize="11.5"
        fontWeight="800"
        fontFamily="JetBrains Mono, monospace"
      >
        QL-101
      </text>

      {/* Check Confirmation Circle */}
      <circle cx="80" cy="106" r="11" fill="#2563EB" />
      <path
        d="M75 106.2L78.5 109.6L85.5 102.6"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>

    {/* Royal Blue Sparkle Accents */}
    <path d="M126 36L134 31" stroke="#2563EB" strokeOpacity="0.7" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M128 45L138 43" stroke="#2563EB" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="32" cy="40" r="3.5" fill="#2563EB" fillOpacity="0.55" />
  </svg>
);

export const TrackingIllustration = () => (
  <svg viewBox="0 0 160 150" fill="none" className="w-full h-full" aria-hidden="true">
    {/* Soft Light Blue Backdrop */}
    <path
      d="M22 76C16 42 42 18 82 18C122 18 144 46 138 82C132 118 106 134 68 134C36 134 28 108 22 76Z"
      fill="#DBEAFE"
    />

    {/* Clock Outer Ring & Face */}
    <circle cx="76" cy="70" r="42" fill="#FFFFFF" stroke="#2563EB" strokeWidth="5" />
    <circle cx="76" cy="70" r="34" fill="#F8FAFC" />
    {/* Clock Tick Marks */}
    <line x1="76" y1="40" x2="76" y2="45" stroke="#172554" strokeWidth="2" strokeLinecap="round" />
    <line x1="76" y1="95" x2="76" y2="100" stroke="#172554" strokeWidth="2" strokeLinecap="round" />
    <line x1="46" y1="70" x2="51" y2="70" stroke="#172554" strokeWidth="2" strokeLinecap="round" />
    <line x1="101" y1="70" x2="106" y2="70" stroke="#172554" strokeWidth="2" strokeLinecap="round" />
    {/* Clock Hands */}
    <path
      d="M76 50V70L90 77"
      stroke="#172554"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="76" cy="70" r="3.5" fill="#2563EB" />

    {/* LIVE Badge Pill */}
    <rect x="92" y="24" width="48" height="20" rx="10" fill="#2563EB" />
    <circle cx="103" cy="34" r="3.2" fill="#FFFFFF" />
    <text
      x="110"
      y="37"
      fill="#FFFFFF"
      fontSize="8.5"
      fontWeight="800"
      fontFamily="Inter, sans-serif"
    >
      LIVE
    </text>

    {/* Stylized Queue People Silhouettes */}
    <g>
      <circle cx="52" cy="100" r="8" fill="#2563EB" fillOpacity="0.72" />
      <path d="M38 124C38 114.5 44 109 52 109C60 109 66 114.5 66 124H38Z" fill="#2563EB" fillOpacity="0.72" />
      <circle cx="100" cy="100" r="8" fill="#2563EB" fillOpacity="0.72" />
      <path d="M86 124C86 114.5 92 109 100 109C108 109 114 114.5 114 124H86Z" fill="#2563EB" fillOpacity="0.72" />
      <circle cx="76" cy="97" r="9.5" fill="#172554" />
      <path d="M59 126C59 115 66.5 108 76 108C85.5 108 93 115 93 126H59Z" fill="#172554" />
    </g>
  </svg>
);

export const QrCheckInIllustration = () => (
  <svg viewBox="0 0 160 150" fill="none" className="w-full h-full" aria-hidden="true">
    {/* Soft Light Blue Splash */}
    <path
      d="M26 70C20 38 46 18 82 20C118 22 142 44 136 80C130 116 98 134 64 130C34 126 32 100 26 70Z"
      fill="#DBEAFE"
    />

    {/* Digital QR Pass Card */}
    <g transform="rotate(-6 78 74)">
      <rect
        x="38"
        y="26"
        width="78"
        height="92"
        rx="12"
        fill="#FFFFFF"
        stroke="#172554"
        strokeOpacity="0.14"
        strokeWidth="2"
      />
      <rect x="38" y="26" width="78" height="14" rx="8" fill="#172554" />
      <rect x="46" y="31.5" width="32" height="3" rx="1.5" fill="#DBEAFE" />

      {/* Corner Scanner Brackets */}
      <path d="M50 56V49H57" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M104 56V49H97" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M50 98V105H57" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" />

      {/* Stylized Crisp QR Blocks */}
      <rect x="56" y="54" width="14" height="14" rx="2.5" stroke="#172554" strokeWidth="3" />
      <rect x="60.5" y="58.5" width="5" height="5" fill="#172554" />
      <rect x="84" y="54" width="14" height="14" rx="2.5" stroke="#172554" strokeWidth="3" />
      <rect x="88.5" y="58.5" width="5" height="5" fill="#172554" />
      <rect x="56" y="82" width="14" height="14" rx="2.5" stroke="#172554" strokeWidth="3" />
      <rect x="60.5" y="86.5" width="5" height="5" fill="#172554" />

      <rect x="74" y="56" width="5" height="5" fill="#172554" />
      <rect x="74" y="66" width="5" height="11" fill="#2563EB" />
      <rect x="60" y="73" width="9" height="5" fill="#172554" />
      <rect x="84" y="74" width="6" height="6" fill="#172554" />
      <rect x="93" y="73" width="5" height="9" fill="#2563EB" />
      <rect x="75" y="83" width="6" height="6" fill="#172554" />
      <rect x="75" y="92" width="10" height="4" fill="#172554" />
    </g>

    {/* Verified Security Shield */}
    <path
      d="M116 74L134 81V96C134 108 126 117 116 122C106 117 98 108 98 96V81L116 74Z"
      fill="#2563EB"
      stroke="#FFFFFF"
      strokeWidth="3"
    />
    <path
      d="M109 97L114 102L124 91"
      stroke="#FFFFFF"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    <circle cx="30" cy="44" r="3.5" fill="#2563EB" fillOpacity="0.5" />
  </svg>
);

export const NotificationsIllustration = () => (
  <svg viewBox="0 0 160 150" fill="none" className="w-full h-full" aria-hidden="true">
    {/* Soft Light Blue & Off White Backdrop */}
    <path
      d="M28 74C20 42 46 20 82 20C118 20 142 46 136 82C130 116 100 132 66 130C34 128 34 104 28 74Z"
      fill="#DBEAFE"
    />
    <circle cx="78" cy="76" r="42" fill="#F8FAFC" fillOpacity="0.9" />

    {/* Bell Clapper */}
    <circle cx="78" cy="112" r="9.5" fill="#172554" />

    {/* Royal Blue Bell Body */}
    <path
      d="M78 32C60 32 48 45 48 63V84L38 97C36.5 99.5 38.2 103 41.5 103H114.5C117.8 103 119.5 99.5 118 97L108 84V63C108 45 96 32 78 32Z"
      fill="#2563EB"
    />
    <circle cx="78" cy="29" r="5" fill="#172554" />
    <path
      d="M57 62C57 50 64 42 74 40"
      stroke="#FFFFFF"
      strokeOpacity="0.6"
      strokeWidth="3.5"
      strokeLinecap="round"
    />
    <rect x="40" y="96" width="76" height="7" rx="3.5" fill="#172554" fillOpacity="0.88" />

    {/* Navy Notification Count Badge */}
    <circle cx="108" cy="42" r="14" fill="#172554" stroke="#FFFFFF" strokeWidth="3" />
    <text
      x="108"
      y="46.5"
      textAnchor="middle"
      fill="#FFFFFF"
      fontSize="13"
      fontWeight="800"
      fontFamily="Inter, sans-serif"
    >
      1
    </text>

    {/* Sound Wave Arcs */}
    <path d="M32 54C28 60 28 68 32 74" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M24 49C18 58 18 70 24 79" stroke="#2563EB" strokeOpacity="0.45" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M126 56C130 62 130 70 126 76" stroke="#2563EB" strokeOpacity="0.65" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

export const MultiBusinessIllustration = () => (
  <svg viewBox="0 0 160 150" fill="none" className="w-full h-full" aria-hidden="true">
    {/* Soft Light Blue Splash */}
    <path
      d="M22 76C18 44 42 22 80 20C118 18 144 44 138 80C132 114 102 130 68 130C34 130 26 106 22 76Z"
      fill="#DBEAFE"
    />

    <rect x="20" y="114" width="120" height="6" rx="3" fill="#2563EB" fillOpacity="0.22" />

    {/* Left: Hospital / Clinic Building */}
    <rect x="28" y="54" width="38" height="60" rx="5" fill="#FFFFFF" stroke="#172554" strokeOpacity="0.16" strokeWidth="1.5" />
    <circle cx="47" cy="47" r="10" fill="#2563EB" />
    <path d="M47 42.5V51.5M42.5 47H51.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
    <rect x="35" y="64" width="9" height="9" rx="1.5" fill="#DBEAFE" />
    <rect x="49" y="64" width="9" height="9" rx="1.5" fill="#DBEAFE" />
    <rect x="35" y="79" width="9" height="9" rx="1.5" fill="#DBEAFE" />
    <rect x="49" y="79" width="9" height="9" rx="1.5" fill="#DBEAFE" />
    <rect x="41" y="96" width="12" height="18" rx="2" fill="#172554" />

    {/* Center: Bank Building */}
    <rect x="64" y="42" width="44" height="72" rx="6" fill="#FFFFFF" stroke="#172554" strokeOpacity="0.18" strokeWidth="1.5" />
    <path d="M60 44L86 28L112 44H60Z" fill="#172554" />
    <rect x="69" y="49" width="34" height="12" rx="3" fill="#172554" />
    <text
      x="86"
      y="57.5"
      textAnchor="middle"
      fill="#FFFFFF"
      fontSize="7"
      fontWeight="800"
      fontFamily="Inter, sans-serif"
    >
      BANK
    </text>
    <rect x="70" y="67" width="5" height="30" rx="1.5" fill="#2563EB" fillOpacity="0.24" />
    <rect x="83.5" y="67" width="5" height="30" rx="1.5" fill="#2563EB" fillOpacity="0.24" />
    <rect x="97" y="67" width="5" height="30" rx="1.5" fill="#2563EB" fillOpacity="0.24" />
    <rect x="78" y="97" width="16" height="17" rx="2" fill="#2563EB" />

    {/* Right: Salon / Service Storefront */}
    <rect x="104" y="68" width="34" height="46" rx="5" fill="#F8FAFC" stroke="#172554" strokeOpacity="0.18" strokeWidth="1.5" />
    <path d="M101 68H141L137 78H105L101 68Z" fill="#2563EB" />
    <rect x="111" y="84" width="20" height="14" rx="2.5" fill="#DBEAFE" stroke="#2563EB" strokeOpacity="0.65" strokeWidth="1.2" />
    <rect x="116" y="102" width="10" height="12" rx="1.5" fill="#172554" />

    {/* Geometric Blue Accent Pillar / Lamp */}
    <circle cx="24" cy="95" r="8.5" fill="#2563EB" fillOpacity="0.35" />
    <rect x="22.5" y="103" width="3" height="11" rx="1.5" fill="#172554" />
  </svg>
);

export const AnalyticsIllustration = () => (
  <svg viewBox="0 0 160 150" fill="none" className="w-full h-full" aria-hidden="true">
    {/* Soft Light Blue Backdrop */}
    <path
      d="M24 72C18 40 44 18 80 20C116 22 142 46 136 82C130 116 102 132 66 130C34 128 30 102 24 72Z"
      fill="#DBEAFE"
    />

    {/* Laptop Screen */}
    <rect x="30" y="42" width="96" height="64" rx="8" fill="#172554" />
    <rect x="36" y="48" width="84" height="52" rx="4" fill="#FFFFFF" />
    {/* Laptop Keyboard Base */}
    <path d="M22 108H134L126 116H30L22 108Z" fill="#172554" />
    <rect x="66" y="110" width="24" height="2.5" rx="1.25" fill="#DBEAFE" />

    {/* Bar Chart + Trend Line */}
    <rect x="43" y="80" width="8" height="13" rx="2" fill="#DBEAFE" />
    <rect x="54" y="72" width="8" height="21" rx="2" fill="#2563EB" fillOpacity="0.55" />
    <rect x="65" y="65" width="8" height="28" rx="2" fill="#2563EB" />
    <path
      d="M44 74L56 64L68 60L78 54"
      stroke="#172554"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="78" cy="54" r="2.5" fill="#2563EB" />

    {/* Donut / Pie Chart */}
    <circle cx="98" cy="76" r="14" fill="#DBEAFE" />
    <path d="M98 76V62A14 14 0 0 1 112 76H98Z" fill="#2563EB" />
    <path d="M98 76H112A14 14 0 0 1 92 88.5L98 76Z" fill="#172554" />
    <circle cx="98" cy="76" r="5" fill="#FFFFFF" />

    {/* Floating Insight Metric Pill */}
    <circle cx="118" cy="36" r="15" fill="#2563EB" stroke="#FFFFFF" strokeWidth="3" />
    <rect x="111" y="36" width="3.5" height="7" rx="1" fill="#DBEAFE" />
    <rect x="116.5" y="31" width="3.5" height="12" rx="1" fill="#FFFFFF" />
    <rect x="122" y="34" width="3.5" height="9" rx="1" fill="#DBEAFE" />
  </svg>
);
