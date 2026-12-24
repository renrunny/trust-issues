import { Portrait } from "@/components/cast/Character";

/** Two friends who should not trust each other. */
export default function Tile() {
  return (
    <div className="relative size-full overflow-hidden" style={{ background: "radial-gradient(90% 90% at 50% 20%, #6b2a7d, #2a1650 70%)" }}>
      <div className="absolute inset-x-0 bottom-0 h-1/4" style={{ background: "#ff5470" }} />
      <div className="absolute bottom-[4%] left-[4%] w-[52%]">
        <Portrait index={27} mood="sly" />
      </div>
      <div className="absolute right-[4%] bottom-[4%] w-[52%] -scale-x-100">
        <Portrait index={0} mood="shock" />
      </div>
    </div>
  );
}
