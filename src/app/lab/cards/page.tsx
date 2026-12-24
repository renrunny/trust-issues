import { notFound } from "next/navigation";
import { pack } from "@/cards/cards";
import { HandLab } from "./HandLab";
import { CardBack, CardFace, SuitSign } from "@/components/cards/CardFace";

/** Every card there is, for a look. Only in development. */
export default function CardsLab() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="p-8">
      <div className="grid grid-cols-13 gap-3">
        {pack().map((c) => (
          <CardFace key={c} card={c} style={{ width: "100%", height: "auto" }} />
        ))}
        <CardFace card="X1" style={{ width: "100%", height: "auto" }} />
        <CardBack style={{ width: "100%", height: "auto" }} />
        <CardFace card="JD" label="counts as ♥" style={{ width: "100%", height: "auto" }} />
        <CardFace card="7D" dim style={{ width: "100%", height: "auto" }} />
        <CardFace card="KH" raised ring="var(--color-gold)" style={{ width: "100%", height: "auto" }} />
      </div>
      <div className="mt-10 flex" style={{ fontSize: 72, width: 390 }}>
        {["AS", "KS", "QS", "JS", "TS", "9H", "KH", "JH", "TH", "QC", "JC", "TD", "2D"].map((c, i) => (
          <CardFace key={c} card={c} style={{ marginLeft: i ? "-0.63em" : 0 }} dim={i % 3 === 1} raised={i === 4} />
        ))}
      </div>
      <p className="mt-8 text-4xl">
        Spades <SuitSign suit="S" /> hearts <SuitSign suit="H" /> clubs <SuitSign suit="C" /> diamonds <SuitSign suit="D" />
      </p>
      <HandLab />
    </main>
  );
}
