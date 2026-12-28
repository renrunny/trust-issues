import { INK } from "@/components/cast/ink";
import { DOG, HEAD } from "./dog";

/** His back: over the cat it goes up. */
const BACK = "M100 172C132 172 152 132 201 132S268 172 304 172H326";
const PHONES = [14, 140, 266] as const;

/** Box art: one dog, three phones, and only the legs in the middle hop. */
export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#ffb84d" />
      <path d="M0 236Q120 224 210 234T400 230V300H0z" fill="#a4502f" />
      {PHONES.map((x) => (
        <g key={x}>
          <rect x={x} y="26" width="120" height="238" rx="19" fill={INK} />
          <rect x={x + 8} y="35" width="104" height="220" rx="11" fill="#3b2f86" />
          <path d={`M${x + 8} 226H${x + 112}V244Q${x + 112} 255 ${x + 101} 255H${x + 19}Q${x + 8} 255 ${x + 8} 244z`} fill="#6f9a4c" />
        </g>
      ))}
      <circle cx="222" cy="74" r="22" fill="#fff0c2" />
      <g fill="#fff0c2">
        <circle cx="46" cy="58" r="3.5" />
        <circle cx="164" cy="60" r="3" />
        <circle cx="300" cy="66" r="3.5" />
        <circle cx="340" cy="112" r="3" />
      </g>
      <Cat />
      <Dog />
    </svg>
  );
}

/** Asleep, and she stays that way. */
function Cat() {
  return (
    <g fill="#b7b2e0" stroke={INK} strokeWidth="6.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M160 236Q152 246 166 247H214" fill="none" strokeWidth="17" />
      <path d="M161 241Q156 206 190 203Q222 201 229 241Z" />
      <path d="M160 236Q152 246 166 247H214" fill="none" stroke="#b7b2e0" strokeWidth="6" />
      <path d="M203 208L205 191L217 200Q223 198 229 200L241 191L242 210Q250 232 235 240Q222 246 209 240Q196 230 203 208Z" />
      <path d="M210 221q4 5 8 0M227 221q4 5 8 0" fill="none" strokeWidth="4.5" />
      <path d="M220 230h5" strokeWidth="5" />
    </g>
  );
}

function Dog() {
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d="M340 164Q378 146 372 98" stroke={INK} strokeWidth="25" />
      <path d="M340 164Q378 146 372 98" stroke={DOG.coat} strokeWidth="13" />
      <Legs x={112} />
      <Legs x={322} />
      <path d="M102 168L86 122" stroke={INK} strokeWidth="50" />
      <path d={BACK} stroke={INK} strokeWidth="64" />
      <path d="M102 168L86 122" stroke={DOG.coat} strokeWidth="38" />
      <path d={BACK} stroke={DOG.coat} strokeWidth="52" />
      <path d={BACK} transform="translate(0 18)" stroke={DOG.light} strokeWidth="12" />
      {/* Folded up, like the legs of a card table */}
      <path d="M192 152Q168 158 158 176" stroke={INK} strokeWidth="29" />
      <path d="M210 152Q234 158 244 176" stroke={INK} strokeWidth="29" />
      <path d="M192 152Q168 158 158 176" stroke={DOG.dark} strokeWidth="17" />
      <path d="M210 152Q234 158 244 176" stroke={DOG.coat} strokeWidth="17" />
      <path d="M194 146H210" stroke={DOG.coat} strokeWidth="24" />
      <path d="M72 148Q92 158 118 142" stroke={INK} strokeWidth="21" />
      <path d="M72 148Q92 158 118 142" stroke={DOG.collar} strokeWidth="11" />
      <circle cx="82" cy="166" r="9" fill={DOG.tag} stroke={INK} strokeWidth="5" />
      <g transform="translate(90 98) rotate(8) scale(.86)" strokeWidth="6.5">
        <path d={HEAD.skull} fill={DOG.coat} />
        <path d={HEAD.muzzle} fill={DOG.light} />
        <path d={HEAD.skull} stroke={INK} />
        <ellipse cx="-106" cy="-9" rx="13" ry="11" fill={DOG.nose} />
        <circle cx="-22" cy="-19" r="13" fill="#fff" stroke={INK} strokeWidth="5" />
        <circle cx="-26" cy="-16" r="6.5" fill={INK} />
        <path d="M-37 -22A15 15 0 0 1 -7 -22Q-22 -19 -37 -22Z" fill={DOG.coat} stroke={INK} strokeWidth="5" />
        <path d={HEAD.ear} transform="translate(4 -6) scale(.86)" fill={DOG.ear} stroke={INK} />
      </g>
    </g>
  );
}

function Legs({ x }: { x: number }) {
  return (
    <>
      {([-13, 11] as const).map((dx) => (
        <g key={dx}>
          <path d={`M${x + dx} 190V229M${x + dx - 8} 229H${x + dx}`} stroke={INK} strokeWidth="28" />
          <path d={`M${x + dx} 190V229M${x + dx - 8} 229H${x + dx}`} stroke={dx < 0 ? DOG.dark : DOG.coat} strokeWidth="16" />
        </g>
      ))}
    </>
  );
}
