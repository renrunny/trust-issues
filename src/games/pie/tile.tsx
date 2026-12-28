import { INK } from "@/components/cast/ink";
import { Person } from "./people";
import { Patience, Pie } from "./props";

/** Box art: everybody has seen it, except a duck with a peanut. */
export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#ff9fb2" />
      <path d="M104 -10H296L350 300H50z" fill="#ffcbd4" />
      {/* The neighbors know. */}
      <g transform="translate(26 296) rotate(-5) scale(1.24)">
        <Person index={31} look="up" arms="none" wear={{}} lively={false} />
      </g>
      <g transform="translate(374 296) rotate(5) scale(1.24)">
        <Person index={8} look="up" arms="none" wear={{}} lively={false} />
      </g>
      <g transform="translate(200 312) scale(1.3)">
        <Person index={21} look="happy" arms="bite" wear={{}} lively={false} />
      </g>
      <path d="M-10 288Q200 283 410 288V310H-10z" fill="#fff6e4" stroke={INK} strokeWidth="6" />
      {/* It isn't in a hurry. */}
      <g transform="translate(201 104) rotate(-7) scale(1.26)">
        <Pie kind="cream" />
        <Patience kind="cream" awake />
      </g>
    </svg>
  );
}
