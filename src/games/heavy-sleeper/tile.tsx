import { FaceArt, Glove, Hose, Leg, memberOf, type Mood } from "@/components/cast/Character";
import { Belly, Blanket, Feet, FurArm, Head, Mattress, Toy } from "./Bear";

/** One of them, with everything but the arms: those are on the mattress, or ought to be. */
function Body({ index, mood }: { index: number; mood: Mood }) {
  const m = memberOf(index);
  return (
    <>
      <Leg x={m.legs!.l} y={m.legs!.y} side={-1} m={m} />
      <Leg x={m.legs!.r} y={m.legs!.y} side={1} m={m} />
      {m.body}
      <FaceArt member={m} mood={mood} lively={false} />
    </>
  );
}

/** Box art: he is asleep, one of them is lifting, and the other one is thinking about it. */
export default function Tile() {
  const pickle = memberOf(0);
  const toast = memberOf(2);
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#1b2447" />
      <rect y="244" width="400" height="56" fill="#131933" />
      <g transform="translate(221 194) rotate(-12) scale(.585)">
        <Mattress />
        <Feet />
        <Belly />
        <Blanket />
        <FurArm d="M-130 -160C-104 -190 -80 -200 -62 -200" x={-56} y={-202} turn={-6} width={38} />
        <g transform="translate(-14 -212) rotate(-66)">
          <Toy />
        </g>
        <FurArm d="M-130 -118C-80 -146 -40 -180 0 -188" x={6} y={-190} turn={-10} />
        <g transform="translate(-206 -140) rotate(-28)">
          <Head look={{ ears: "down", eyes: "shut", mouth: "sleep" }} />
        </g>
      </g>
      {/* The high end */}
      <g transform="translate(346 292) scale(.61) translate(-100 -222)">
        <Body index={2} mood="shock" />
        <Hose colour={toast.limb} d={`M${toast.arms.l + 4} ${toast.arms.y}Q-4 88 52 30`} />
        <Hose colour={toast.limb} d={`M${toast.arms.r - 4} ${toast.arms.y}Q208 80 154 12`} />
        <Glove x={54} y={24} turn={14} flip />
        <Glove x={150} y={5} turn={-14} />
      </g>
      {/* The low end */}
      <g transform="translate(37 292) scale(-.65 .65) translate(-100 -222)">
        <Body index={0} mood="sly" />
        <Hose colour={pickle.limb} d={`M${pickle.arms.r - 4} ${pickle.arms.y}q30 30 -6 44`} />
        <Hose colour={pickle.limb} d={`M${pickle.arms.l + 4} ${pickle.arms.y}q-30 30 6 44`} />
      </g>
    </svg>
  );
}
