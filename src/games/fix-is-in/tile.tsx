import { Glove } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { HideoutArt, ink, Peel } from "./props";
import { RacerArt } from "./racer";

/** The box: somebody in a sack, hopping along without a care, and a hedge with other plans. */
export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#f2d14b" />
      <path d="M0 176H400V300H0z" fill="#c08a56" />
      <path d="M0 168H400V180H0z" fill="#9f6a3a" />
      <g fill="#fffaf0" stroke={INK} strokeWidth="5" strokeLinejoin="round">
        <path d="M44 88h15v84H44zM212 88h15v84h-15zM372 88h15v84h-15z" />
        <path d="M-10 104H410V120H-10zM-10 136H410V152H-10z" />
      </g>
      <ellipse cx="102" cy="282" rx="62" ry="9" fill={INK} opacity="0.3" />
      <g transform="translate(-20 14) rotate(9 120 230) scale(1.12)">
        <RacerArt cast={16} mood="point" favorite />
      </g>
      <g transform="translate(262 66)">
        <HideoutArt kind="hedge" />
        <g transform="translate(78 104) scale(1.25)">
          <ellipse rx="42" ry="22" fill="#1a1233" />
          <ellipse cx="-16" rx="13" ry="15" fill="#fff" />
          <ellipse cx="16" rx="13" ry="15" fill="#fff" />
          <circle cx="-21" cy="2" r="6.5" fill={INK} />
          <circle cx="11" cy="2" r="6.5" fill={INK} />
        </g>
      </g>
      <path d="M292 226Q252 196 228 226" fill="none" stroke={INK} strokeWidth="19" strokeLinecap="round" />
      <g transform="translate(212 268) scale(1.12)">
        <Peel />
      </g>
      <g transform="translate(222 232) rotate(204) scale(1.75)">
        <path d="M-8 5h16v9h-16z" fill="#fff6dd" {...ink} strokeWidth={3.5} />
        <Glove x={0} y={0} />
      </g>
    </svg>
  );
}
