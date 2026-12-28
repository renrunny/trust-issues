"use client";

/**
 * His way home, a foot above the ground: along the bar, down the street,
 * through the front yard, and what is behind the door.
 *
 * Every place is three strips of paint that pass at different speeds. One
 * strip is two phones long and then begins again. Sideways a phone's width is
 * 390 units, whatever it measures. Up and down a unit is a point, with y = 0
 * at the lower edge of the glass, so that shelves and curbs go on on the next
 * phone at the same height.
 */

import { memo, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { Parts } from "./scene";

export type PlaceName = "bar" | "street" | "yard" | "home";
export const placeOf = (stretch: number): PlaceName => (["bar", "street", "yard"] as const)[stretch - 1] ?? "yard";

/** How fast a strip passes, in phones for every phone that he walks. */
export const SPEEDS = { far: 0.14, mid: 0.5, floor: 1 } as const;
export type Strip = keyof typeof SPEEDS;
const TALL = { far: 900, mid: 440, floor: 160 } as const;

const ink = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const thin = { ...ink, strokeWidth: 3, fill: "none" } as const;
const soft = (colour: string, w: number) => ({ fill: "none", stroke: colour, strokeWidth: w, strokeLinecap: "round", strokeLinejoin: "round" }) as const;

/* ------------------------------------------------------------------ */
/* Along the bar: polished wood, wet rings, bottles                     */
/* ------------------------------------------------------------------ */

const BOTTLES = {
  whisky: "M-22 0V-62C-22 -76 -9 -78 -9 -92V-112H9V-92C9 -78 22 -76 22 -62V0Z",
  wine: "M-15 0V-74C-15 -94 -7 -94 -7 -112V-134H7V-112C7 -94 15 -94 15 -74V0Z",
  round: "M-26 0C-38 -22 -34 -56 -10 -62V-92H10V-62C34 -56 38 -22 26 0Z",
  gin: "M-20 0V-86L-10 -96V-114H10V-96L20 -86V0Z",
  small: "M-14 0V-46C-14 -56 -6 -56 -6 -66V-80H6V-66C6 -56 14 -56 14 -46V0Z",
} as const;
const Bottle = ({ kind, x, y, fill, label }: { kind: keyof typeof BOTTLES; x: number; y: number; fill: string; label?: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={BOTTLES[kind]} fill={fill} />
    {label && <path d="M-13 -42H13V-16H-13Z" fill={label} />}
  </g>
);

const BarFar = (
  <>
    <path d="M0 -900H780V0H0Z" fill="#43192f" />
    {/* The mirror behind the bottles, with the lamps of the room in it */}
    {[14, 274, 534].map((x, i) => (
      <g key={x}>
        <path d={`M${x} -262V-560Q${x + 116} -640 ${x + 232} -560V-262Z`} fill="#6b2f38" />
        <path d={`M${x + 14} -276V-548Q${x + 116} -616 ${x + 218} -548V-276Z`} fill="#7d3a3a" />
        <path d={`M${x + 34 + i * 30} -530L${x + 84 + i * 30} -560L${x + 40 + i * 30} -290H${x + 14 + i * 30}Z`} fill="#8f4a40" />
      </g>
    ))}
    <Bottle kind="whisky" x={56} y={-402} fill="#51203c" label="#a8573f" />
    <Bottle kind="wine" x={98} y={-402} fill="#2f3b43" />
    <Bottle kind="round" x={146} y={-402} fill="#5b2440" />
    <Bottle kind="gin" x={196} y={-402} fill="#3c4a4e" label="#b46a4a" />
    <Bottle kind="wine" x={316} y={-402} fill="#51203c" />
    <Bottle kind="wine" x={352} y={-402} fill="#5e2a35" label="#a8573f" />
    <Bottle kind="round" x={404} y={-402} fill="#33443f" />
    <Bottle kind="whisky" x={458} y={-402} fill="#5b2440" />
    <Bottle kind="gin" x={576} y={-402} fill="#51203c" label="#a8573f" />
    <Bottle kind="small" x={616} y={-402} fill="#33443f" />
    <Bottle kind="whisky" x={660} y={-402} fill="#5e2a35" />
    <Bottle kind="wine" x={712} y={-402} fill="#2f3b43" label="#b46a4a" />
    <Bottle kind="round" x={52} y={-262} fill="#33443f" />
    <Bottle kind="wine" x={104} y={-262} fill="#5b2440" label="#a8573f" />
    <Bottle kind="whisky" x={150} y={-262} fill="#51203c" />
    <Bottle kind="small" x={200} y={-262} fill="#5e2a35" />
    <Bottle kind="gin" x={318} y={-262} fill="#5b2440" />
    <Bottle kind="whisky" x={368} y={-262} fill="#33443f" label="#b46a4a" />
    <Bottle kind="wine" x={420} y={-262} fill="#51203c" />
    <Bottle kind="round" x={470} y={-262} fill="#5e2a35" />
    <Bottle kind="wine" x={574} y={-262} fill="#33443f" />
    <Bottle kind="gin" x={620} y={-262} fill="#51203c" label="#a8573f" />
    <Bottle kind="round" x={672} y={-262} fill="#5b2440" />
    <Bottle kind="small" x={722} y={-262} fill="#2f3b43" />
    {[-402, -262].map((y) => (
      <g key={y}>
        <path d={`M0 ${y}H780V${y + 15}H0Z`} fill="#2b0f22" />
        <path d={`M0 ${y + 2}H780`} stroke="#9c5842" strokeWidth="3" />
      </g>
    ))}
    <path d="M0 -247H780V-130H0Z" fill="#35122a" />
    {[60, 190, 320, 450, 580, 710].map((x) => (
      <path key={x} d={`M${x - 52} -226H${x + 52}V-140H${x - 52}Z`} fill="#401732" />
    ))}
  </>
);

const Pint = ({ x, beer, full = 1 }: { x: number; beer: string; full?: number }) => (
  <g transform={`translate(${x} -128)`}>
    <path d="M-25 0L-31 -98H31L25 0Z" fill="#8d6a72" fillOpacity="0.55" />
    <path d={`M-25 0L${-25 - 6 * full} ${-90 * full}H${25 + 6 * full}L25 0Z`} fill={beer} />
    <path d={`M${-25 - 6 * full} ${-90 * full}q8 -13 18 -5q8 -11 17 -1q10 -9 ${3 + 18 * full} 6v8H${-25 - 6 * full}Z`} fill="#e9d0b4" />
    <path d="M-25 0L-31 -98H31L25 0Z" {...ink} fill="none" />
    <path d="M-18 -14L-22 -72" {...soft("#ffffff55", 5)} />
  </g>
);

const BarMid = (
  <>
    {/* Taps: brass, and tall enough to be seen over his back */}
    <g transform="translate(96 -128)">
      <path d="M-13 0V-104H13V0Z" fill="#a4712e" {...ink} />
      <path d="M-74 -104C-74 -136 74 -136 74 -104V-92H-74Z" fill="#c8913a" {...ink} />
      <path d="M-62 -112C-54 -122 -20 -124 0 -124" {...soft("#f0c97a", 5)} />
      {[[-48, "#8e2f45"], [0, "#2f6b62"], [48, "#d8c19a"]].map(([x, fill]) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path d="M-6 -126L-11 -184C-11 -196 11 -196 11 -184L6 -126Z" fill={fill as string} {...ink} />
          <path d="M-7 -92V-76L3 -64H11V-92" fill="#c8913a" {...ink} />
        </g>
      ))}
    </g>
    <Pint x={226} beer="#b4722c" />
    <Pint x={292} beer="#7a3524" full={0.55} />
    {/* Napkins, and a candle in a jar */}
    <g transform="translate(404 -128)">
      <path d="M-34 0V-66L-24 -78H34L26 -66V0Z" fill="#6d7284" {...ink} />
      <path d="M-34 -66H26V0" {...thin} />
      <path d="M-26 -66L-20 -108L0 -96L14 -114L20 -66Z" fill="#dccab4" {...ink} />
    </g>
    <g transform="translate(496 -128)">
      <path d="M-20 0V-54H20V0Z" fill="#a8433f" {...ink} />
      <path d="M-20 -30H20" {...thin} strokeOpacity="0.4" />
      <path d="M0 -60C-13 -76 -4 -88 1 -104C10 -88 13 -76 0 -60Z" fill="#ffc64d" {...ink} />
      <path d="M0 -62C-4 -70 0 -76 2 -82C5 -76 5 -68 0 -62Z" fill="#fff1c2" />
    </g>
    {/* Limes nobody has ordered */}
    <g transform="translate(622 -128)">
      <path d="M-58 -44H58C54 -12 30 0 0 0S-54 -12 -58 -44Z" fill="#5b6f86" {...ink} />
      {[[-30, "#6d9444"], [2, "#86aa4e"], [33, "#6d9444"]].map(([x, fill]) => (
        <path key={x} d={`M${Number(x) - 21} -46C${Number(x) - 21} -76 ${Number(x) + 21} -76 ${Number(x) + 21} -46Z`} fill={fill as string} {...ink} />
      ))}
      <path d="M-46 -28C-40 -12 -26 -8 -16 -7" {...soft("#a5b9cb", 5)} />
    </g>
    <Pint x={724} beer="#c98a35" full={0.8} />
  </>
);

const Ring = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <ellipse rx="30" ry="6.5" fill="none" stroke="#c97b48" strokeWidth="3.5" strokeDasharray="70 14 60 200" strokeLinecap="round" />
  </g>
);
const BarFloor = (
  <>
    <path d="M0 -138H780V0H0Z" fill="#7f3b26" />
    <path d="M0 -138H780V-126H0Z" fill="#5f2720" />
    <path d="M0 -138H780" {...ink} strokeWidth="5" />
    {/* Grain, and what the light does on varnish */}
    <path d="M20 -116H150M190 -112H232M300 -118H420M470 -110H640M690 -116H760M60 -96H120M250 -98H390M440 -94H470M560 -98H610M650 -92H770" {...soft("#a4553180", 4)} />
    <path d="M150 -106H270M520 -120H560M338 -108H352M700 -104H740" {...soft("#d08a52", 3)} />
    <Ring x={84} y={-105} />
    <Ring x={346} y={-102} k={0.86} />
    <Ring x={384} y={-107} k={0.8} />
    <Ring x={610} y={-108} />
    {/* The front edge, the brass rail, the panels under it */}
    <path d="M0 -84H780V-62H0Z" fill="#a8562f" />
    <path d="M0 -78H780" stroke="#d98d52" strokeWidth="4" />
    <path d="M0 -84H780M0 -62H780" {...ink} />
    <path d="M0 -60H780V0H0Z" fill="#451a1d" />
    {[65, 195, 325, 455, 585, 715].map((x) => (
      <path key={x} d={`M${x - 50} -46H${x + 50}V0H${x - 50}Z`} fill="#541f20" />
    ))}
    <path d="M0 -24H780" stroke={INK} strokeWidth="17" />
    <path d="M0 -24H780" stroke="#b8812f" strokeWidth="9" />
    <path d="M0 -26H780" stroke="#f1cd80" strokeWidth="2.5" strokeDasharray="90 40 30 100" />
    {[130, 390, 650].map((x) => (
      <path key={x} d={`M${x - 8} -34H${x + 8}V0H${x - 8}Z`} fill="#b8812f" {...ink} />
    ))}
  </>
);

/* ------------------------------------------------------------------ */
/* Down the street: rain, and neon broken in the puddles                */
/* ------------------------------------------------------------------ */

const Windows = ({ x, y, cols, rows, lit }: { x: number; y: number; cols: number; rows: number; lit: readonly number[] }) => (
  <>
    {Array.from({ length: cols * rows }, (_, i) => (
      <path key={i} d={`M${x + (i % cols) * 30} ${y + Math.floor(i / cols) * 40}h15v23h-15z`} fill={lit.includes(i) ? "#e9a052" : "#2b2468"} />
    ))}
  </>
);
const StreetFar = (
  <>
    <path d="M0 -900H780V0H0Z" fill="#241d58" />
    <path d="M40 -700C60 -730 120 -730 140 -704C180 -716 214 -690 196 -676H30C14 -684 20 -698 40 -700ZM470 -650C496 -684 560 -680 580 -652C614 -660 640 -636 624 -624H462C444 -632 450 -648 470 -650Z" fill="#30276d" />
    <path d="M0 0V-430H70V-520H150V-470H196V-380H282V-560H300V-590H336V-560H384V-420H470V-500H560V-540H610V-500H640V-400H700V-460H780V0Z" fill="#342a78" />
    <Windows x={82} y={-500} cols={2} rows={5} lit={[1, 6]} />
    <Windows x={300} y={-536} cols={3} rows={5} lit={[4, 11]} />
    <Windows x={486} y={-478} cols={4} rows={4} lit={[2, 8, 13]} />
    <Windows x={14} y={-404} cols={2} rows={3} lit={[3]} />
    <Windows x={704} y={-438} cols={2} rows={3} lit={[0]} />
    {/* A bar's sign and a noodle shop's, too far off to read */}
    <g transform="translate(236 -430)">
      <path d="M-34 -30H34L0 8V40M-18 40H18" {...soft("#7a2b6e", 13)} />
      <path d="M-34 -30H34L0 8V40M-18 40H18M12 -34L24 -56" {...soft("#ff6fae", 5)} />
    </g>
    <g transform="translate(664 -350)">
      <path d="M-36 -6H36C34 22 18 34 0 34S-34 22 -36 -6Z" {...soft("#1f5a7d", 13)} />
      <path d="M-36 -6H36C34 22 18 34 0 34S-34 22 -36 -6ZM-14 -16q-8 -9 0 -18M8 -16q-8 -9 0 -18" {...soft("#63e0e6", 5)} />
    </g>
    <path d="M0 0V-250C40 -262 110 -256 160 -248H330C400 -262 470 -256 520 -248H780V0Z" fill="#2c2369" />
  </>
);

const StreetMid = (
  <>
    {/* A shop window, seen from as low as he sees it */}
    <g>
      <path d="M14 -130V-420H218V-130Z" fill="#3a2f80" {...ink} />
      <path d="M34 -168V-420H198V-168Z" fill="#6157b4" {...ink} />
      <path d="M60 -168L120 -420H160L92 -168Z" fill="#7a70cc" />
      <path d="M58 -168V-218H82V-240H102V-218H126V-168Z" fill="#d8845a" {...ink} />
      <path d="M142 -168C140 -206 176 -206 174 -168Z" fill="#e4c25f" {...ink} />
      <path d="M14 -168H218V-150H14Z" fill="#564a9e" {...ink} />
    </g>
    {/* A lamp post, and the hydrant he may not stop at */}
    <g>
      <path d="M262 -130V-440H276V-130Z" fill="#1d1748" {...ink} />
      <path d="M252 -130L256 -168H282L286 -130Z" fill="#1d1748" {...ink} />
    </g>
    <g transform="translate(330 -130)">
      <path d="M-20 0V-82C-20 -104 20 -104 20 -82V0Z" fill="#c23a52" {...ink} />
      <path d="M-28 0V-14H28V0ZM-27 -78H27V-66H-27Z" fill="#c23a52" {...ink} />
      <path d="M-20 -52H-34V-34H-20M20 -52H34V-34H20" fill="#e0566a" {...ink} />
      <circle cy="-43" r="10" fill="#e0566a" {...ink} />
      <path d="M-6 -99V-112H6V-99" fill="#c23a52" {...ink} />
      <path d="M-11 -84C-9 -90 -5 -93 0 -93" {...soft("#ff9aa6", 4)} />
    </g>
    {/* A door on two steps with somebody's light on */}
    <g>
      <path d="M396 -130V-154H414V-420H566V-154H584V-130Z" fill="#2a2263" {...ink} />
      <path d="M430 -166V-420H550V-166Z" fill="#8d3f63" {...ink} />
      <path d="M446 -250H534V-182H446Z" fill="#7a3358" {...ink} strokeWidth="3" />
      <path d="M446 -420V-270H534V-420Z" fill="#f0b45e" {...ink} strokeWidth="3" />
      <path d="M490 -420V-270" {...thin} />
      <circle cx="540" cy="-262" r="6" fill="#f0c97a" {...ink} strokeWidth="3" />
      <path d="M396 -154H584M414 -166H566" {...thin} />
    </g>
    {/* What gets collected on Tuesdays */}
    <g transform="translate(664 -130)">
      <path d="M-34 0L-42 -92H42L34 0Z" fill="#56709a" {...ink} />
      <path d="M-22 -10L-27 -80M0 -10V-80M22 -10L27 -80" {...thin} strokeOpacity="0.5" />
      <path d="M-48 -92C-46 -114 -20 -120 0 -120S46 -114 48 -92Z" fill="#7690ba" {...ink} />
      <path d="M-12 -120C-12 -132 12 -132 12 -120" {...ink} fill="none" />
    </g>
    <g transform="translate(738 -130)">
      <path d="M-26 0C-38 -20 -34 -60 -6 -70L-14 -90H12L4 -70C34 -58 36 -20 24 0Z" fill="#1f1950" {...ink} />
      <path d="M-14 -20C-18 -36 -14 -48 -6 -54" {...soft("#4b4196", 4)} />
    </g>
  </>
);

const StreetFloor = (
  <>
    <path d="M0 -138H780V0H0Z" fill="#4a4191" />
    <path d="M0 -138H780" {...ink} strokeWidth="5" />
    <path d="M0 -138H780V-128H0Z" fill="#393079" />
    {[60, 190, 320, 450, 580, 710].map((x) => (
      <path key={x} d={`M${x + 26} -128L${x} -84`} {...soft("#352c74", 4)} />
    ))}
    {/* Pink and blue, lying in pieces on the wet stone */}
    <path d="M96 -118H166M108 -106H140M150 -96H184M560 -112H616M572 -100H590M600 -92H646" {...soft("#d85a9c", 5)} />
    <path d="M286 -120H352M300 -108H326M340 -97H400M676 -104H712M690 -93H730" {...soft("#4fbcd0", 5)} />
    <path d="M430 -116H500M446 -104H478" {...soft("#e3a55c", 5)} />
    {/* The curb, and a small river on its way to the drain */}
    <path d="M0 -84H780V-60H0Z" fill="#8b82c9" />
    <path d="M0 -79H780" stroke="#b7afe6" strokeWidth="4" />
    <path d="M0 -84H780M0 -60H780" {...ink} />
    {[130, 390, 650].map((x) => (
      <path key={x} d={`M${x} -84V-60`} {...ink} strokeWidth="3.5" />
    ))}
    <path d="M0 -58H780V0H0Z" fill="#251d59" />
    <path d="M0 -58H780V-42C700 -34 640 -46 560 -40S400 -34 320 -42S120 -34 0 -42Z" fill="#3f63a8" />
    <path d="M30 -50H92M150 -49H176M260 -50H330M420 -50H452M520 -49H600M680 -50H740" {...soft("#9fd4f2", 3.5)} />
    <path d="M120 -24H210M300 -14H346M480 -22H590M660 -12H720M20 -10H60" {...soft("#3a3079", 5)} />
    <path d="M232 -20H290M604 -24H646" {...soft("#a84a86", 4)} />
  </>
);

/* ------------------------------------------------------------------ */
/* The front yard, as the porch light sees it. The dark lies on top.    */
/* ------------------------------------------------------------------ */

const YardFar = (
  <>
    <path d="M0 -900H780V0H0Z" fill="#3b4a2e" />
    <path d="M0 0V-520C30 -580 96 -590 120 -540C150 -600 230 -590 240 -520C276 -556 330 -540 336 -490C360 -520 410 -520 424 -486C450 -560 540 -570 560 -510C590 -550 660 -540 668 -490C700 -530 760 -540 780 -520V0Z" fill="#4c6034" />
    <path d="M0 0V-330C40 -372 90 -366 116 -336C150 -380 214 -372 232 -336C268 -366 330 -360 346 -326C380 -362 440 -360 462 -330C498 -372 560 -366 584 -334C616 -372 680 -368 700 -336C730 -366 760 -356 780 -330V0Z" fill="#66803a" />
    {/* The neighbors are asleep too */}
    <g>
      <path d="M452 -330V-430L520 -486L588 -430V-330Z" fill="#59663f" />
      <path d="M436 -424L520 -494L604 -424" {...soft("#3f4b2c", 12)} />
      <path d="M484 -404H508V-370H484ZM532 -404H556V-370H532Z" fill="#3b4a2e" />
    </g>
  </>
);

const Tuft = ({ x, y, k = 1, fill = "#8fa83c" }: { x: number; y: number; k?: number; fill?: string }) => <path transform={`translate(${x} ${y}) scale(${k})`} d="M-20 2C-20 -10 -24 -18 -28 -24C-18 -20 -12 -12 -10 -6C-8 -18 -8 -28 -4 -38C2 -28 4 -16 4 -6C8 -14 14 -22 24 -26C18 -16 18 -8 18 2Z" fill={fill} />;

const YardMid = (
  <>
    {/* A fence that keeps nobody out */}
    {[0, 130, 260, 390, 520, 650].map((x, i) => (
      <g key={x} transform={`rotate(${[0, 1.5, 0, -2, 0, 1][i]} ${x + 60} -130)`}>
        <path d={`M${x + 4} -238H${x + 126}V-222H${x + 4}ZM${x + 4} -176H${x + 126}V-160H${x + 4}Z`} fill="#c8b768" {...ink} />
        {[14, 54, 94].map((d) => (
          <path key={d} d={`M${x + d} -128V-272L${x + d + 14} -292L${x + d + 28} -272V-128Z`} fill="#e6d68c" {...ink} />
        ))}
      </g>
    ))}
    {/* A gnome. He has seen things. */}
    <g transform="translate(196 -128)">
      <path d="M-30 0C-36 -44 -20 -70 0 -70S36 -44 30 0Z" fill="#4f7fa0" {...ink} />
      <path d="M-28 -66C-30 -100 30 -100 28 -66C26 -30 12 -14 0 -8C-12 -14 -26 -30 -28 -66Z" fill="#fff1d6" {...ink} />
      <path d="M-20 -84C-20 -100 20 -100 20 -84C20 -72 -20 -72 -20 -84Z" fill="#eeb58d" {...ink} />
      <path d="M-34 -88C-20 -104 -8 -140 12 -166C14 -136 26 -106 34 -88C14 -98 -14 -98 -34 -88Z" fill="#d8455a" {...ink} />
      <path d="M-11 -86v4M11 -86v4" {...ink} strokeWidth="5" />
      <circle cy="-78" r="6" fill="#e8917a" {...ink} strokeWidth="3" />
    </g>
    {/* The mailbox */}
    <g transform="translate(574 -128)">
      <path d="M-8 0V-120H8V0Z" fill="#8a5a35" {...ink} />
      <path d="M-46 -120V-160C-46 -196 0 -196 0 -160V-120Z" fill="#5f6f86" {...ink} />
      <path d="M-24 -187H26C50 -187 50 -150 48 -120H0V-160C0 -176 -8 -186 -24 -187Z" fill="#7f91aa" {...ink} />
      <path d="M22 -152H44M36 -152V-206H54V-190H36" fill="#d8455a" {...ink} />
    </g>
    <path d="M350 -124C330 -150 340 -178 362 -180C366 -206 404 -206 408 -182C434 -182 440 -148 422 -124Z" fill="#7d9a3e" {...ink} />
    <circle cx="372" cy="-160" r="8" fill="#ff9d78" {...ink} strokeWidth="3" />
    <circle cx="402" cy="-172" r="8" fill="#ff9d78" {...ink} strokeWidth="3" />
    <circle cx="398" cy="-144" r="8" fill="#ff9d78" {...ink} strokeWidth="3" />
  </>
);

const YardFloor = (
  <>
    <path d="M0 -132C60 -142 130 -138 200 -134S360 -140 440 -134S640 -142 780 -132V0H0Z" fill="#b5bb4e" />
    <path d="M0 -132C60 -142 130 -138 200 -134S360 -140 440 -134S640 -142 780 -132" {...ink} fill="none" strokeWidth="5" />
    {/* Stepping stones: this is the way to the door */}
    {[70, 200, 330, 460, 590, 720].map((x, i) => (
      <g key={x}>
        <path d={`M${x - 50} -${98 + (i % 2) * 3}C${x - 50} -112 ${x + 46} -114 ${x + 52} -${99 - (i % 2) * 2}C${x + 54} -86 ${x + 20} -84 ${x} -84S${x - 52} -86 ${x - 50} -98Z`} fill="#d9cf9c" {...ink} />
        <path d={`M${x - 30} -104C${x - 14} -107 ${x + 8} -107 ${x + 20} -106`} {...soft("#f3ecc4", 4)} />
      </g>
    ))}
    <path d="M0 -70C80 -78 160 -66 260 -72S460 -64 560 -72S700 -66 780 -70V0H0Z" fill="#8fa03c" />
    <Tuft x={34} y={-66} fill="#8fa03c" />
    <Tuft x={150} y={-68} fill="#8fa03c" k={1.1} />
    <Tuft x={262} y={-68} fill="#8fa03c" />
    <Tuft x={398} y={-66} fill="#8fa03c" k={1.15} />
    <Tuft x={530} y={-68} fill="#8fa03c" />
    <Tuft x={660} y={-68} fill="#8fa03c" k={1.1} />
    <path d="M0 -34C90 -42 180 -30 300 -38S520 -28 620 -36S720 -32 780 -34V0H0Z" fill="#6f8433" />
    <Tuft x={96} y={-32} fill="#6f8433" k={1.2} />
    <Tuft x={330} y={-34} fill="#6f8433" k={1.3} />
    <Tuft x={486} y={-30} fill="#6f8433" k={1.1} />
    <Tuft x={716} y={-32} fill="#6f8433" k={1.3} />
    {[[206, -48], [444, -50], [612, -46]].map(([x, y]) => (
      <g key={x} transform={`translate(${x} ${y})`}>
        <path d="M0 0V24" {...soft("#5a6d2a", 4)} />
        <circle cx="-7" cy="-2" r="6.5" fill="#fff1d6" />
        <circle cx="7" cy="-2" r="6.5" fill="#fff1d6" />
        <circle cy="-9" r="6.5" fill="#fff1d6" />
        <circle cy="4" r="6.5" fill="#fff1d6" />
        <circle cy="-2" r="4.5" fill="#e8a33c" />
      </g>
    ))}
  </>
);

/* ------------------------------------------------------------------ */
/* Home: one very long couch, all the way through the house             */
/* ------------------------------------------------------------------ */

const Flower = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M0 -12C8 -12 8 0 0 0S-8 -12 0 -12ZM0 12C8 12 8 0 0 0S-8 12 0 12ZM-12 0C-12 -8 0 -8 0 0S-12 8 -12 0ZM12 0C12 -8 0 -8 0 0S12 8 12 0Z" fill="#c96f4c" />
  </g>
);
const HomeFar = (
  <>
    <path d="M0 -900H780V0H0Z" fill="#e7a45a" />
    {Array.from({ length: 48 }, (_, i) => (
      <Flower key={i} x={32 + (i % 12) * 65} y={-280 - Math.floor(i / 12) * 92 - (i % 2) * 46} />
    ))}
    {/* Him, him, and him */}
    <g>
      <path d="M52 -470H172V-380H52Z" fill="#fff1d6" {...ink} />
      <path d="M66 -404C66 -424 88 -424 96 -420H140C150 -434 162 -424 158 -410L152 -396H76Z" fill="#dc8c4a" {...ink} strokeWidth="3" />
      <path d="M452 -520H548V-396H452Z" fill="#fff1d6" {...ink} />
      <path d="M478 -396C470 -440 480 -474 506 -478C530 -474 536 -446 526 -396Z" fill="#dc8c4a" {...ink} strokeWidth="3" />
      <path d="M494 -452v3M512 -452v3M497 -438h12l-6 6z" {...ink} strokeWidth="3.5" />
    </g>
  </>
);
const HomeMid = (
  <>
    {[0, 260, 520].map((x) => (
      <path key={x} d={`M${x + 4} -60V-268C${x + 8} -304 ${x + 250} -304 ${x + 256} -268V-60Z`} fill="#4f7d7a" {...ink} />
    ))}
    {[0, 260, 520].map((x) => (
      <path key={x} d={`M${x + 28} -270C${x + 70} -284 ${x + 130} -284 ${x + 170} -282`} {...soft("#7fb0a6", 6)} />
    ))}
    {[86, 172, 346, 432, 606, 692].map((x) => (
      <circle key={x} cx={x} cy="-222" r="6" fill="#36605f" {...ink} strokeWidth="3" />
    ))}
  </>
);
const HomeFloor = (
  <>
    <path d="M0 -122H780V0H0Z" fill="#649590" />
    <path d="M0 -122H780" {...ink} strokeWidth="5" />
    <path d="M0 -112H780" stroke="#8cc0b2" strokeWidth="6" />
    {[130, 390, 650].map((x) => (
      <path key={x} d={`M${x} -122C${x - 5} -100 ${x - 4} -84 ${x} -66`} {...ink} fill="none" />
    ))}
    <path d="M0 -66H780V0H0Z" fill="#4f7d7a" />
    <path d="M0 -66H780" {...ink} />
    <path d="M0 -14H780V0H0Z" fill="#7a3f2c" />
    <path d="M0 -14H780" {...ink} />
  </>
);

/* ------------------------------------------------------------------ */
/* Putting it together                                                 */
/* ------------------------------------------------------------------ */

const PAINT: Readonly<Record<PlaceName, Record<Strip, ReactNode>>> = {
  bar: { far: BarFar, mid: BarMid, floor: BarFloor },
  street: { far: StreetFar, mid: StreetMid, floor: StreetFloor },
  yard: { far: YardFar, mid: YardMid, floor: YardFloor },
  home: { far: HomeFar, mid: HomeMid, floor: HomeFloor },
};
/** What is above the painting on a very tall phone. */
export const SKY: Readonly<Record<PlaceName, string>> = { bar: "#43192f", street: "#241d58", yard: "#3b4a2e", home: "#e7a45a" };

/** One place. Its three strips are moved by name: `far:bar`, `mid:bar`, `floor:bar`. */
export const World = memo(function World({ name, hold }: { name: PlaceName; hold: Parts["hold"] }) {
  return (
    <>
      {(["far", "mid", "floor"] as const).map((strip) => (
        <div key={strip} ref={hold(`${strip}:${name}`)} className="long-dog-strip" style={{ height: `${TALL[strip]}px` }}>
          <svg viewBox={`0 ${-TALL[strip]} 1170 ${TALL[strip]}`} preserveAspectRatio="none" aria-hidden>
            <g id={`long-dog-${name}-${strip}`}>{PAINT[name][strip]}</g>
            <use href={`#long-dog-${name}-${strip}`} x="780" />
            <use href={`#long-dog-${name}-${strip}`} x="-780" />
          </svg>
        </div>
      ))}
    </>
  );
});
