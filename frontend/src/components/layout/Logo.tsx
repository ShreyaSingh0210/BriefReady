export default function Logo() {
  return (
    <div className="brand" aria-label="BriefReady" role="img">
      <svg aria-hidden="true" viewBox="0 0 88 88">
        <rect x="1" y="1" width="86" height="86" rx="22" fill="var(--cream)" />
        <ellipse
          cx="44"
          cy="46"
          rx="39"
          ry="13"
          transform="rotate(-27 44 46)"
          fill="none"
          stroke="var(--coral)"
          strokeWidth="3"
        />
        <text
          x="43"
          y="66"
          textAnchor="middle"
          fill="var(--navy-900)"
          fontFamily="Lora Variable,serif"
          fontSize="64"
          fontWeight="700"
        >
          B
        </text>
        <path
          d="M12 65 Q24 74 61 50 Q76 40 79 32"
          fill="none"
          stroke="var(--coral)"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
        <circle cx="71" cy="42" r="4.5" fill="var(--coral)" />
      </svg>
      Brief<b>Ready</b>
    </div>
  );
}
