"use client";

/**
 * One wide painting: from the living room, out of the front door, down three
 * steps, past the neighbor and across the field into the woods. It slides by
 * behind the mattress, one place for every heave.
 *
 * World units are scene units: at place 1 the painting lies exactly under the
 * scene, at place 2 it has moved APART to the left, and so on. No outlines and
 * at most two shades for each thing: the ink belongs to the bear and the people.
 */

import { useMemo, useRef, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { easeInOut, Paint, Place, ramp, useFrames } from "@/party";
import { rem } from "./Bear";
import { useHanded, useNow } from "./clock";
import { showTimes } from "./engine";
import type { View } from "./rules";
import { APART, camera, CLEARING, DROP } from "./stage";

const SKY = "#1a2348";
const HILLS = "#212c58";
const HEDGE = "#17203f";
const GRASS = "#1d3a49";
const GRASS_DARK = "#152c3b";
const PATH = "#38456f";
const WALL = "#35335f";
const WALL_DARK = "#2a294f";
const FLOOR = "#4d3e58";
const FLOOR_DARK = "#413449";
const WOOD = "#6b5560";
const WOOD_DARK = "#564450";
/** The only warm light there is: windows, one lamp and the ranger's lantern. */
export const WARM = "#ffd27a";

/** Where the wall or the horizon meets the ground. */
const BACK = 352;
/** The window of the house, seen from the clearing: its middle, and its size. */
export const HOME = { x: 98, y: 288, w: 76, h: 54 } as const;
const END = CLEARING * APART + 1400;
/** The front door, on the way from place 3 to place 4. */
const DOOR = 2 * APART + 946;
const STEP = { x: 3 * APART + 22, w: 88 } as const;

/** Something at a place: x as it would be on the screen while they are there. */
function Here({ place, children }: { place: number; children: ReactNode }) {
  return <g transform={`translate(${(place - 1) * APART} ${place >= 4 ? DROP : 0})`}>{children}</g>;
}

/* ------------------------------------------------------------------ */
/* Far away                                                            */
/* ------------------------------------------------------------------ */

/** Hills behind the garden. They move more slowly than the rest. */
function Hills() {
  const w = 1500;
  return (
    <>
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i} transform={`translate(${-700 + i * w} 0)`}>
          <path d="M0 420V262q170 -76 380 -18t420 -38q190 -46 330 20t370 36V420z" fill={HILLS} />
        </g>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Indoors                                                             */
/* ------------------------------------------------------------------ */

function House() {
  const boards = [392, 440, 500, 576];
  return (
    <>
      <rect x="-760" y="-120" width={DOOR + 760} height={BACK + 120} fill={WALL} />
      <rect x="-760" y="-120" width={DOOR + 760} height="150" fill={WALL_DARK} />
      <rect x="-760" y={BACK - 18} width={DOOR + 760} height="18" fill={WALL_DARK} />
      <rect x="-760" y={BACK} width={STEP.x + 760} height="600" fill={FLOOR} />
      {boards.map((y, i) => (
        <rect key={y} x="-760" y={y} width={STEP.x + 760} height={3 + i} fill={FLOOR_DARK} />
      ))}
      <rect x="-760" y="640" width={STEP.x + 760} height="400" fill={FLOOR_DARK} />
    </>
  );
}

function LivingRoom() {
  return (
    <Here place={1}>
      {/* The sofa has been pushed aside for the bear. */}
      <path d="M-190 372V262q0 -26 26 -26H96q26 0 26 26V372z" fill="#4a4a82" />
      <path d="M-210 384V310q0 -20 20 -20t20 20v34H100V310q0 -20 20 -20t20 20v74z" fill="#3f3f73" />
      {/* His woods, in oil */}
      <path d="M-24 82H128V194H-24z" fill={WALL_DARK} />
      <path d="M-14 92H118V184H-14z" fill="#3d4a7c" />
      <path d="M-14 184V162l24 -30 22 26 20 -40 28 44 22 -18 16 14v26z" fill="#27325e" />
      <circle cx="1128" cy="150" r="178" fill={WARM} opacity="0.1" />
      <circle cx="1128" cy="150" r="108" fill={WARM} opacity="0.12" />
      <path d="M1124 170h9V396h-9z" fill="#201d42" />
      <path d="M1092 392q36 -16 72 0v8h-72z" fill="#201d42" />
      <path d="M1092 92h72l26 86H1066z" fill={WARM} />
      <path d="M196 396H1020q14 0 20 12l52 96q8 18 -14 18H138q-22 0 -14 -18l52 -96q6 -12 20 -12z" fill="#a43c4c" />
      <path d="M206 410H1010l54 98H152z" fill="none" stroke="#c7675f" strokeWidth="6" />
    </Here>
  );
}

function Television() {
  return (
    <Here place={2}>
      <path d="M1012 306H1250V384H1012z" fill="#28264c" />
      <path d="M1012 306H1250v12H1012z" fill="#201d42" />
      <path d="M1022 142H1240V288H1022z" fill="#171531" />
      <path d="M1122 288h18v18h-18z" fill="#171531" />
      <path d="M1032 152H1230V278H1032z" fill="#a9c4f5" />
      <path d="M1032 246H1230V278H1032z" fill="#7f9ad2" />
      {/* It's them. It has always been them. */}
      <g fill="#3c4a80">
        <path d="M1066 226q22 -26 50 -6 16 2 14 14h-72z" />
        <rect x="1052" y="234" width="86" height="8" rx="3" />
        <path d="M1046 250v-16a7 7 0 0 1 14 0v16zM1130 250v-16a7 7 0 0 1 14 0v16z" />
        <rect x="1168" y="196" width="46" height="32" rx="3" />
        <path d="M1186 228h10v16h-10z" />
      </g>
      <rect x="1173" y="201" width="36" height="22" fill="#a9c4f5" />
    </Here>
  );
}

/** The wall is cut open, like a doll's house. He goes out feet first. */
function FrontDoor() {
  return (
    <g transform={`translate(${DOOR} 0)`}>
      <rect x="0" y="-120" width="40" height="296" fill="#1f1d42" />
      <path d="M40 176H40V352H40z" fill={WALL} />
      {/* The way out, and the door that is standing open */}
      <rect x="-14" y="164" width="68" height="16" fill={WOOD} />
      <path d="M40 180L136 196V380L40 352z" fill="#8f3b48" />
      <path d="M56 200L120 210V270L56 264zM56 284L120 292V356L56 340z" fill="#7a303d" />
      <circle cx="122" cy="284" r="6" fill="#e9c98f" />
      <rect x="-6" y="180" width="12" height="172" fill={WOOD} />
      <rect x="34" y="180" width="8" height="172" fill={WOOD_DARK} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Outdoors                                                            */
/* ------------------------------------------------------------------ */

const PICKETS = Array.from({ length: 60 }, (_, i) => i);

function Garden() {
  const from = STEP.x + 3 * STEP.w;
  const g = BACK + DROP;
  return (
    <>
      <rect x={DOOR + 40} y={BACK - 74} width={END} height={DROP + 160} fill={HEDGE} />
      <rect x={from - 200} y={g} width={END} height="700" fill={GRASS} />
      <path d={`M${from - 10} ${g + 34}H${7 * APART}q160 6 300 22T${CLEARING * APART + 400} ${g + 60}V${g + 190}q-300 -4 -560 -8T${7 * APART} ${g + 172}H${from - 10}z`} fill={PATH} />
      <rect x={from - 200} y={g + 236} width={END} height="700" fill={GRASS_DARK} />
      {/* A low fence as far as the field */}
      <g fill="#2f3b68">
        <rect x={from + 40} y={g - 52} width={2 * APART + 420} height="9" />
        <rect x={from + 40} y={g - 24} width={2 * APART + 420} height="9" />
        {PICKETS.map((i) => (
          <path key={i} d={`M${from + 52 + i * 44} ${g + 2}v-66l9 -11 9 11v66z`} />
        ))}
      </g>
    </>
  );
}

function Steps() {
  return (
    <g>
      {[0, 1, 2].map((i) => {
        const x = STEP.x + i * STEP.w;
        const y = BACK + (i * DROP) / 3;
        return (
          <g key={i}>
            <rect x={x} y={y} width={STEP.w + 1} height="700" fill={i % 2 ? WOOD_DARK : "#5f4c58"} />
            <rect x={x - 4} y={y} width={STEP.w + 8} height="13" fill={WOOD} />
            <rect x={x + STEP.w - 7} y={y} width="8" height="700" fill="#3a2f44" />
          </g>
        );
      })}
      <path d={`M${STEP.x - 30} ${BACK - 96}h12V${BACK + 6}h-12zM${STEP.x + 3 * STEP.w + 2} ${BACK - 96 + DROP}h12V${BACK + DROP + 6}h-12z`} fill={WOOD} />
      <path d={`M${STEP.x - 34} ${BACK - 100}L${STEP.x + 3 * STEP.w + 18} ${BACK - 100 + DROP}v12L${STEP.x - 34} ${BACK - 88}z`} fill={WOOD} />
    </g>
  );
}

function Driveway() {
  return (
    <Here place={5}>
      <path d="M930 352H1420V396H930z" fill={PATH} />
      <g transform="translate(1150 372)">
        <path d="M-112 0q-14 -40 26 -48l24 -4 22 -40q4 -8 14 -8h64q12 0 17 10l19 38h28q22 2 20 28l-3 24z" fill="#54719c" />
        <path d="M-52 -54l18 -30q3 -5 9 -5h18v35zM4 -89h30q7 0 10 6l14 29H4z" fill="#1c2549" />
        <path d="M-112 0q-6 -16 0 -28H122l-3 28z" fill="#425a84" />
        <circle cx="-62" cy="2" r="23" fill="#141a35" />
        <circle cx="72" cy="2" r="23" fill="#141a35" />
        <circle cx="-62" cy="2" r="9" fill="#54719c" />
        <circle cx="72" cy="2" r="9" fill="#54719c" />
        {/* The cat has seen stranger things. It is asleep as well. */}
        <path d="M-32 -100c0 -24 20 -34 42 -34 26 0 42 14 42 34z" fill="#e4dfee" />
        <path d="M-40 -102c-6 -20 4 -30 8 -34l8 8q8 -2 14 0l8 -8c6 10 6 24 0 34z" fill="#e4dfee" />
        <path d="M50 -104q18 2 16 -14" fill="none" stroke="#e4dfee" strokeWidth="9" strokeLinecap="round" />
        <path d="M-32 -114q4 4 8 0M-18 -114q4 4 8 0" fill="none" stroke="#54506f" strokeWidth="3" strokeLinecap="round" />
      </g>
    </Here>
  );
}

/** Only the eyes ever move. Lilac on purpose: nobody's skin, so nobody in particular. */
function Neighbor({ eyes }: { eyes: Ref<SVGGElement> }) {
  return (
    <Here place={6}>
      <path d="M962 -200H1560V356H962z" fill="#262f5c" />
      <path d="M940 -200H962V356H940z" fill="#1f284f" />
      {/* Low enough to look in, and for the call to hang above it. */}
      <g transform="translate(0 72)">
        <rect x="1024" y="70" width="206" height="214" rx="5" fill="#cfc3b4" />
        <rect x="1038" y="84" width="178" height="186" fill={WARM} />
        <rect x="1012" y="280" width="230" height="16" rx="4" fill="#cfc3b4" />
        {/* Whoever that is, they were just having some tea. */}
        <path d="M1074 270v-46q0 -34 36 -38v-10h38v10q36 4 36 38v46z" fill="#3a2c52" />
        <path d="M1092 146q0 -40 37 -40t37 40q0 38 -37 38t-37 -38z" fill="#8d87b8" />
        <path d="M1088 138c-6 -48 88 -48 82 0 -14 -14 -68 -14 -82 0z" fill="#3a2c52" />
        <circle cx="1115" cy="144" r="10" fill="#fff" />
        <circle cx="1143" cy="144" r="10" fill="#fff" />
        <g ref={eyes}>
          <circle cx="1115" cy="145" r="5" fill={INK} />
          <circle cx="1143" cy="145" r="5" fill={INK} />
        </g>
        <path d="M1122 167h14" stroke="#2a1f3f" strokeWidth="4" strokeLinecap="round" />
        <path d="M1092 214h34v26q0 10 -10 10h-14q-10 0 -10 -10z" fill="#f4efe2" />
        <path d="M1092 222q-14 2 -12 12t13 6" fill="none" stroke="#f4efe2" strokeWidth="6" />
        <path d="M1184 236q-22 26 -62 6" fill="none" stroke="#8d87b8" strokeWidth="18" strokeLinecap="round" />
      </g>
    </Here>
  );
}

function Field() {
  return (
    <Here place={7}>
      <path d="M176 270H1500V352H60z" fill="#131b38" />
      <path d="M150 352H1700V900H-140z" fill="#16283a" />
      <path d="M138 380H1700v12H132zM118 424H1700v15H110zM90 484H1700v20H80zM54 560H1700v26H42z" fill="#1f384d" />
      <g transform="translate(1108 0)">
        <path d="M-6 130h13V404h-13z" fill="#4e4a6a" />
        <path d="M-104 186h208v13h-208z" fill="#4e4a6a" />
        <path d="M-88 176H88l12 40 -40 -2 -8 96 -22 -14 -18 16 -24 -14 -20 14 -14 -98 -48 4z" fill="#4a5a92" />
        <path d="M-88 176H-60v36l-36 4zM60 176H88l12 40 -40 -2z" fill="#3e4c80" />
        <circle cy="142" r="32" fill="#a89a86" />
        <path d="M-54 126q54 -18 108 0l-22 -12q-6 -42 -34 -40 -28 -2 -32 40z" fill="#7d6a58" />
        <path d="M-15 138l9 9m0 -9l-9 9M8 138l9 9m0 -9l-9 9M-12 158q12 7 24 0" stroke="#3a3350" strokeWidth="4" strokeLinecap="round" fill="none" />
      </g>
    </Here>
  );
}

function Trunk({ x, w, shade, foot = 372 }: { x: number; w: number; shade: string; foot?: number }) {
  return <path d={`M${x - w / 2} -240H${x + w / 2}V${foot - 60}q2 40 ${w * 0.5} 60H${x - w}q${w * 0.48} -20 ${w * 0.5} -60z`} fill={shade} />;
}

function Woods() {
  return (
    <>
      <Here place={8}>
        <path d="M196 -240H2700V360H196z" fill="#141c3a" />
        <path d="M200 352H2700V900H10z" fill="#18323c" />
        {[330, 450, 590, 760, 930, 1070].map((x, i) => (
          <Trunk key={x} x={x} w={34 + ((i * 17) % 22)} shade="#1d2750" foot={360} />
        ))}
        <path d="M168 412q300 -14 520 -12t700 8 1300 -4v104q-600 14 -1300 8t-1270 6z" fill="#26454c" />
        <Trunk x={196} w={96} shade="#10172f" foot={404} />
        <Trunk x={1160} w={100} shade="#10172f" foot={404} />
        <path d="M1130 214q-46 -26 -74 -72l-16 10q24 60 80 92zM220 150q40 -22 66 -62l14 12q-20 50 -74 78z" fill="#10172f" />
      </Here>
      <Clearing />
    </>
  );
}

/** The far side of the clearing: a row of firs, no two of them the same. */
const PINES = `M262 340V236${[54, 82, 40, 70, 96, 48, 64, 88, 44, 76, 58, 92, 50, 72].map((h) => `l32 ${-h}l32 ${h}`).join("")}V340z`;

/** Where he lives. Somebody very heavy has been sleeping here. */
function Clearing() {
  return (
    <Here place={CLEARING}>
      {/* The way home, a long way off, with the light still on */}
      <path d="M-10 -240H200V360H-10z" fill={SKY} />
      <path d="M-10 262q110 -26 210 0v98H-10z" fill={HILLS} />
      <path d="M-10 306q110 -20 210 6v48H-10z" fill={GRASS} />
      <g transform={`translate(${HOME.x} ${HOME.y})`}>
        <path d="M-78 50V-38L-94 -34 0 -99 94 -34 78 -38V50z" fill="#10172f" />
        <path d="M44 -92h20v44h-20z" fill="#10172f" />
        <rect x={-HOME.w / 2} y={-HOME.h / 2} width={HOME.w} height={HOME.h} fill={WARM} />
      </g>
      {/* A hole in the trees, and what comes through it */}
      <path d="M262 -240H1160V330H262z" fill={SKY} />
      <circle cx="1012" cy="112" r="66" fill="#f0e6c6" />
      <circle cx="990" cy="94" r="13" fill="#dccfa6" />
      <circle cx="1034" cy="134" r="9" fill="#dccfa6" />
      <path d={PINES} fill="#131c38" />
      <Trunk x={-20} w={60} shade="#10172f" foot={392} />
      <Trunk x={204} w={66} shade="#10172f" foot={392} />
      <Trunk x={1130} w={80} shade="#10172f" foot={396} />
      <Trunk x={1262} w={100} shade="#0e142a" foot={420} />
      <ellipse cx="640" cy="352" rx="600" ry="66" fill="#2d5a56" />
      {/* The dent. It has ears. */}
      <g fill="#1f4346">
        <ellipse cx="792" cy="342" rx="262" ry="32" />
        <ellipse cx="560" cy="336" rx="78" ry="26" />
        <ellipse cx="500" cy="318" rx="24" ry="11" />
        <ellipse cx="596" cy="314" rx="24" ry="11" />
      </g>
    </Here>
  );
}

/** The whole way, from the sofa to the moss. */
function Way({ eyes }: { eyes: Ref<SVGGElement> }) {
  return (
    <>
      <Garden />
      <Driveway />
      <Neighbor eyes={eyes} />
      <Field />
      <Woods />
      <House />
      <LivingRoom />
      <Television />
      <Steps />
      <FrontDoor />
    </>
  );
}

/** How fast the hills go by. */
const FAR = 0.35;

/**
 * The painting behind the whole TV. It moves only in the first second of an
 * announcement and stands still for the rest of the heave.
 */
export function Night({ view, table }: TvProps<View>) {
  const { phase, stretch, again, result } = view;
  const now = useNow(view, table);
  const { handed } = useHanded(view, table);
  const way = useRef<SVGSVGElement>(null);
  const hills = useRef<SVGSVGElement>(null);
  const eyes = useRef<SVGGElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const walking = phase === "set" && !again && !handed && stretch > 1;
  const end = phase === "signs" || phase === "over";
  /** While somebody in particular is being talked about, there is nothing else to look at. */
  const blame = useMemo(() => (phase === "show" && result && ["late", "early"].includes(result.verdict.kind) ? showTimes(result, stretch) : null), [phase, result, stretch]);
  const looked = useRef("");
  useFrames(table, () => {
    const t = now();
    const at = end ? CLEARING : walking && !table.calm ? stretch - 1 + easeInOut(ramp(t, 0, 0.92)) : stretch;
    const c = camera(at);
    if (way.current) way.current.style.transform = `translate(${rem(-c.x)}, ${rem(-c.y)})`;
    if (hills.current) hills.current.style.transform = `translate(${rem(-c.x * FAR)}, ${rem(-c.y)})`;
    // The window is 519 to the right of the mattress when they are right in front of it.
    const look = Math.max(-1, Math.min(1, (-519 - (6 - at) * APART) / 420));
    const turned = `translate(${(look * 4.5).toFixed(2)} 0)`;
    // Writing the same thing again would make the browser work all through the silence.
    if (looked.current !== turned) eyes.current?.setAttribute("transform", (looked.current = turned));
    const dark = blame ? 0.55 * ramp(t, blame.line, blame.line + 0.25) * (1 - ramp(t, blame.bear - 0.15, blame.bear + 0.1)) : phase === "signs" ? 1 - ramp(t, 0.05, 0.7) : walking && table.calm ? 1 - ramp(t, 0, 0.8) : 0;
    if (shade.current) shade.current.style.opacity = dark.toFixed(3);
  });
  return (
    <>
      <Place sky={SKY} ground={end || stretch > 3 ? GRASS_DARK : FLOOR_DARK}>
        <Paint ref={hills} moves>
          <Hills />
        </Paint>
        <Paint ref={way} moves>
          <Way eyes={eyes} />
        </Paint>
      </Place>
      <div ref={shade} className="absolute inset-0" style={{ background: "#10162f", opacity: 0 }} />
    </>
  );
}
