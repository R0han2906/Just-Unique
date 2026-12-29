export type Mood = "idle" | "think" | "happy" | "asleep";

const ink = "#17141f";

/** A wavy circle: `waves` bumps, `depth` how strong they are. */
function wavy(waves: number, depth: number, radius: number): string {
  const points = Array.from({ length: 90 }, (_, i) => {
    const angle = (i / 90) * Math.PI * 2;
    const r = radius * (1 + depth * Math.cos(waves * angle));
    return `${(50 + r * Math.sin(angle)).toFixed(1)} ${(50 - r * Math.cos(angle)).toFixed(1)}`;
  });
  return `M${points.join("L")}Z`;
}

// Ten characters, one per seat. Shape and colour both differ, so nobody has to rely on colour.
const characters: { shape: string; color: string; eyeY: number }[] = [
  { shape: wavy(1, 0, 42), color: "#ff6b5e", eyeY: 45 },
  { shape: "M34 8h32a26 26 0 0 1 26 26v32a26 26 0 0 1-26 26H34A26 26 0 0 1 8 66V34A26 26 0 0 1 34 8Z", color: "#5b8cff", eyeY: 45 },
  { shape: wavy(6, 0.09, 40), color: "#ffa23f", eyeY: 45 },
  { shape: "M50 5C61 23 84 39 84 61A34 34 0 0 1 16 61C16 39 39 23 50 5Z", color: "#2fd4a7", eyeY: 57 },
  { shape: wavy(5, 0.14, 39), color: "#b07cff", eyeY: 46 },
  { shape: "M10 52a40 40 0 0 1 80 0v26a14 14 0 0 1-14 14H24a14 14 0 0 1-14-14Z", color: "#ff74c6", eyeY: 48 },
  { shape: wavy(3, 0.13, 41), color: "#4cc9f5", eyeY: 52 },
  { shape: "M50 5a32 32 0 0 1 32 32v26a32 32 0 0 1-64 0V37A32 32 0 0 1 50 5Z", color: "#62cf46", eyeY: 40 },
  { shape: wavy(4, 0.11, 40), color: "#d0915a", eyeY: 45 },
  { shape: wavy(10, 0.05, 42), color: "#9aa3b8", eyeY: 45 },
];

const mouths: Record<Mood, string> = {
  idle: "M42 0h16",
  think: "M45 0h9",
  happy: "M37 -3q13 14 26 0",
  asleep: "M46 0h8",
};

/** `look` moves the eyes: -1 left, 0 ahead, 1 right. Matched players look at each other. */
export function Avatar({
  index,
  mood = "idle",
  look = 0,
  className = "size-12",
}: {
  index: number;
  mood?: Mood;
  look?: -1 | 0 | 1;
  className?: string;
}) {
  const { shape, color, eyeY } = characters[index % characters.length];
  const pupilX = look * 4;
  const pupilY = mood === "think" ? -4 : 0;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={`shrink-0 overflow-visible ${className}`}>
      <path d={shape} fill={mood === "asleep" ? "#d6d1de" : color} stroke={ink} strokeWidth="5" strokeLinejoin="round" />
      {mood === "asleep" ? (
        <path d={`M28 ${eyeY}q7 6 14 0M58 ${eyeY}q7 6 14 0`} fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" />
      ) : (
        <g className="eyes" style={{ animationDelay: `${index * -1.3}s` }}>
          <circle cx="36" cy={eyeY} r="10" fill="#fff" stroke={ink} strokeWidth="3" />
          <circle cx="64" cy={eyeY} r="10" fill="#fff" stroke={ink} strokeWidth="3" />
          <circle cx={36 + pupilX} cy={eyeY + pupilY} r="4.5" fill={ink} />
          <circle cx={64 + pupilX} cy={eyeY + pupilY} r="4.5" fill={ink} />
        </g>
      )}
      <path
        d={mouths[mood]}
        transform={`translate(0 ${eyeY + 21})`}
        fill="none"
        stroke={ink}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
