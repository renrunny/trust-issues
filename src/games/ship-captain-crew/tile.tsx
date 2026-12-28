import type { CSSProperties } from "react";
import { Die } from "@/games/_shared/Die";
import { Ship, Waves } from "./ship";
import "./ship.css";

/** A proud captain, a crew that is just as proud, and the smallest cargo there is. */
export default function Tile() {
  return (
    <div className="sc-box" aria-hidden>
      <span className="sc-box-sun" />
      <span className="sc-box-ship">
        <Ship still avatar={4} crew={[25, 14, 9]} aboard={{ ship: true, captain: true, crew: true }} load={[1, 1]} mood="win" crewMood="shock" />
      </span>
      <Waves />
      <span className="sc-box-dice">
        {[6, 5, 4].map((face, i) => (
          <Die key={face} value={face} decorative style={{ "--i": i } as CSSProperties} />
        ))}
      </span>
    </div>
  );
}
