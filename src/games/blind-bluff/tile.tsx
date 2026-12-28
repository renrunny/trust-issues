import { Forehead } from "./forehead";
import "./bluff.css";

/** Everybody can see that it's a two, except the one who has it. */
export default function Tile() {
  return (
    <div className="bb-box" aria-hidden>
      <span className="bb-box-side" data-side="left">
        <Forehead still avatar={22} mood="happy" card="KD" tilt={-5} />
      </span>
      <span className="bb-box-side" data-side="right">
        <Forehead still avatar={14} mood="shock" card="9S" tilt={6} />
      </span>
      <span className="bb-box-me">
        <Forehead still avatar={5} mood="win" card="2C" tilt={-4} />
      </span>
      <span className="bb-box-wood" />
    </div>
  );
}
