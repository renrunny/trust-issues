import { FaceArt, Glove, Hose, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";

const ink = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Somebody in full flight, shouting. `side` is where they come from: -1 is the left. Around the middle of their body. */
function Flying({ who, side }: { who: number; side: -1 | 1 }) {
  const m = memberOf(who);
  const { l, r, y } = m.arms;
  const near = side < 0 ? r - 4 : l + 4;
  const far = side < 0 ? l + 4 : r - 4;
  return (
    <g transform="scale(1.02) translate(-100 -122)">
      {m.legs &&
        [m.legs.l, m.legs.r].map((x) => {
          // Both legs trail behind, the outer one further.
          const kick = (x > 100) === (side > 0) ? 26 : 18;
          return (
            <g key={x}>
              <Hose colour={m.limb} d={`M${x} ${m.legs!.y}q${side * 6} 22 ${side * kick} 26`} />
              <path d="M-13 11c-2 -15 4 -23 14 -23s16 8 14 23z" transform={`translate(${x + side * (kick + 6)} ${m.legs!.y + 27}) rotate(${side * 62})`} fill={m.shoes} {...ink} strokeWidth="5" />
            </g>
          );
        })}
      <Hose colour={m.limb} d={`M${far} ${y}Q${far + side * 34} ${y - 6} ${far + side * 30} ${y - 46}`} />
      <Glove x={far + side * 30} y={y - 50} turn={side * 14} flip={side < 0} />
      {m.body}
      <FaceArt member={m} mood="shock" lively={false} />
      {/* Louder than any face in the game itself. */}
      <g transform={`translate(${m.face.x} ${m.face.y + 34 * m.face.s}) scale(${m.face.s})`}>
        <path d="M-21 -14Q0 -20 21 -14Q26 8 17 20Q10 28 0 28T-17 20Q-26 8 -21 -14z" fill="#7a1030" {...ink} strokeWidth="5" />
        <path d="M-12 23Q-9 11 0 13T12 23Q6 26 0 26T-12 23z" fill="#ff7b92" />
        <path d="M-18.5 -11.5Q0 -17 18.5 -11.5L19.500 -5Q0 -10 -19.500 -5z" fill="#fff" />
      </g>
      {m.over}
      <Hose colour={m.limb} d={`M${near} ${y}Q${near - side * 26} ${y + 6} ${near - side * 34} ${y + 38}`} />
      <Glove x={near - side * 35} y={y + 42} turn={side * 150} flip={side > 0} />
    </g>
  );
}

/** Box art: one chair, and two people who shouted the same name. */
export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#23434f" />
      <rect y="214" width="400" height="86" fill="#b57d42" />
      <path d="M-4 214H404" stroke={INK} strokeWidth="6" />
      <path d="M172 44H228L296 278H104z" fill="#ffe2a0" opacity=".42" />
      <ellipse cx="200" cy="280" rx="98" ry="15" fill="#ffe2a0" opacity=".8" />
      <g transform="translate(200 0)">
        <path d="M0 -4V22" stroke={INK} strokeWidth="6" />
        <ellipse cy="46" rx="24" ry="8" fill="#ffe2a0" stroke={INK} strokeWidth="6" />
        <path d="M-11 14H11V24Q38 28 41 46H-41Q-38 28 -11 24z" fill="#6f8c96" {...ink} />
      </g>
      <g transform="translate(200 280) scale(1.02)">
        <path d="M-32 -64L-37 0M32 -64L37 0M-32 -64L-36 -138M32 -64L36 -138M-12 -64V-136M12 -64V-136" stroke={INK} strokeWidth="16" strokeLinecap="round" />
        <path d="M-32 -64L-37 0M32 -64L37 0M-32 -64L-36 -138M32 -64L36 -138M-12 -64V-136M12 -64V-136" stroke="#f1e3c6" strokeWidth="6" strokeLinecap="round" />
        <path d="M-44 -148Q0 -160 44 -148V-130Q0 -142 -44 -130z" fill="#f1e3c6" {...ink} />
        <path d="M-42 -72H42V-56H-42z" fill="#f1e3c6" {...ink} />
      </g>
      <g transform="translate(106 142) rotate(16)">
        <Flying who={9} side={-1} />
      </g>
      <g transform="translate(294 142) rotate(-16)">
        <Flying who={3} side={1} />
      </g>
    </svg>
  );
}
