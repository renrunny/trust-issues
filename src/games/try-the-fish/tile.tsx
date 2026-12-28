import { INK } from "@/components/cast/ink";
import { Dish } from "./food";
import { CLOTH, Lid, WARM } from "./world";

/** Box art: tonight's lasagna, and who is in it. */
export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#5cc8c2" />
      <path d="M0 0H400V40H0zM0 88H400M0 136H400M0 184H400M0 232H400M60 40v48M160 40v48M260 40v48M360 40v48M10 88v48M110 88v48M210 88v48M310 88v48M60 136v48M160 136v48M260 136v48M360 136v48M10 184v48M110 184v48M210 184v48M310 184v48" fill="none" stroke="#3a9f9c" strokeWidth="4" opacity="0.7" />
      <path d="M64 300C34 200 84 50 214 42C344 36 404 170 392 300z" fill={WARM.light} />
      {/* The lid, on its way up */}
      <g transform="translate(334 104) rotate(24) scale(0.52)">
        <Lid w={8} />
      </g>
      <g transform="translate(170 270) scale(1.2)">
        <Dish kind="pasta" w={5.6} k={2} />
      </g>
      <path d="M-4 288Q200 276 404 288V304H-4z" fill={CLOTH.base} stroke={INK} strokeWidth="6" />
    </svg>
  );
}
