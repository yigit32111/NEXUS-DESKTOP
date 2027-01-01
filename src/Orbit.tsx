// The Nexus mark and a fine wireframe orbit, drawn locally at display resolution.
export function Orbit() {
  return (
    <svg className="orbit" viewBox="0 0 340 142" fill="none" aria-hidden>
      <defs>
        <radialGradient id="glow">
          <stop stopColor="#ffda37" stopOpacity=".14" />
          <stop offset="1" stopColor="#ffda37" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="beam" x1="0" y1="0" x2="0.95" y2="0.5">
          <stop stopColor="#fff5b1" />
          <stop offset=".45" stopColor="#ffdb49" />
          <stop offset="1" stopColor="#f9b816" />
        </linearGradient>
      </defs>
      <ellipse cx="170" cy="71" rx="164" ry="70" fill="url(#glow)" />
      {Array.from({ length: 10 }, (_, i) => (
        <ellipse
          key={i}
          cx="170"
          cy="71"
          rx={116 - i * 4}
          ry={26 + i * 2.4}
          stroke="#f6cc41"
          strokeOpacity={i === 0 ? 0.5 : 0.19}
          strokeWidth=".65"
          transform={`rotate(${-18 + i * 4} 170 71)`}
        />
      ))}
      <g transform="translate(139 39) scale(.69)">
        <path fill="url(#beam)" d="M0 0H22L90 68V89H68L0 21Z" />
        <path fill="#faf8ec" d="M0 27L22 49V89H0ZM68 0H90V62L68 40Z" />
      </g>
      <g fill="#ffe481">
        <circle cx="68" cy="85" r="3.5" />
        <circle cx="273" cy="52" r="2.5" />
        <path d="M239 21l1.7 6.3L247 29l-6.3 1.7L239 37l-1.7-6.3L231 29l6.3-1.7z" />
        <path d="M99 97l1.2 4.8L105 103l-4.8 1.2L99 109l-1.2-4.8L93 103l4.8-1.2z" />
      </g>
    </svg>
  );
}
