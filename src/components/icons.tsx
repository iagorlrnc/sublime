type IconProps = { className?: string };

export function InstagramIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

export function WhatsAppIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.05 21.5h-.01a9.43 9.43 0 0 1-4.8-1.32l-.35-.2-3.57.93.96-3.48-.23-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44a9.38 9.38 0 0 1 6.68 2.77 9.38 9.38 0 0 1 2.76 6.68c0 5.21-4.24 9.44-9.45 9.44zm8.04-17.48A11.3 11.3 0 0 0 12.05.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.3l5.7-1.5a11.33 11.33 0 0 0 5.77 1.47h.01c6.26 0 11.36-5.1 11.37-11.36 0-3.04-1.18-5.89-3.34-8.04z" />
    </svg>
  );
}

export function ShirtIllustration({ color = "#1D1FD8", className }: { color?: string; className?: string }) {
  const isLight = ["#ffffff", "#fff", "#facc15"].includes(color.toLowerCase());
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`g-${color.replace("#", "")}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity={0.82} />
        </linearGradient>
      </defs>
      <path
        d="M70 30 L50 36 L18 62 L34 92 L52 82 L52 172 L148 172 L148 82 L166 92 L182 62 L150 36 L130 30 C 126 44, 114 52, 100 52 C 86 52, 74 44, 70 30 Z"
        fill={`url(#g-${color.replace("#", "")})`}
        stroke={isLight ? "#cbd5e1" : "rgba(0,0,0,0.12)"}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <path d="M70 30 C 74 44, 86 52, 100 52 C 114 52, 126 44, 130 30" fill="none" stroke={isLight ? "#cbd5e1" : "rgba(255,255,255,0.35)"} strokeWidth={3} />
      <text x="100" y="120" textAnchor="middle" fontFamily="var(--font-montserrat), Arial Black, sans-serif" fontWeight={900} fontStyle="italic" fontSize={34} fill={isLight ? "#1D1FD8" : "rgba(255,255,255,0.9)"}>
        63
      </text>
    </svg>
  );
}
