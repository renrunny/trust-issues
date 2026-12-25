"use client";

/**
 * The scenery. Every game has a set of its own behind it: the same ink
 * outlines as the cast, painted in the game's colour and kept dark, so that
 * it gives each game a place without competing with the words in front.
 * At most one thing moves on any set.
 *
 * Drawn on a 1280 x 720 stage whose floor is at y = 588; the players' strip
 * stands on the apron below it.
 */

import { memo, type ReactNode } from "react";
import type { ClientView, RoundKind, SeasonId } from "@/game/types";
import { GAMES } from "@/components/games";
import { vars } from "./bits";

type SetName = "theatre" | "finale" | RoundKind | "wolves" | "street";

/** Two of the dilemmas don't happen indoors. */
function placeOf(kind: RoundKind, sub: string | undefined): SetName {
  if (kind === "dilemma" && sub === "unique") return "wolves";
  if (kind === "dilemma" && sub === "rob") return "street";
  return kind;
}

const SHOW_TONE = "#7a5cff";
const FINALE_TONE = "#ff4f6d";
/** The Lie Detector's room is cold, so that the chair is the only warm thing in it. When the scores go out, so does the rest. */
const ROOM_TONE = "#4d6fd6";
const ROOM_TONE_DARK = "#232a52";

function toneOf(kind: RoundKind, dark = false): string {
  return kind !== "detector" ? GAMES[kind].tone : dark ? ROOM_TONE_DARK : ROOM_TONE;
}

export function setFor(view: ClientView): { name: SetName; tone: string; season: SeasonId | null } {
  return { ...placeFor(view), season: view.season ?? null };
}

function placeFor(view: ClientView): { name: SetName; tone: string } {
  switch (view.stage) {
    case "intro":
      if (view.intro && view.intro.kind !== "board") return { name: placeOf(view.intro.kind, view.intro.sub), tone: toneOf(view.intro.kind) };
      return { name: "theatre", tone: SHOW_TONE };
    case "play":
      // The envelope is sealed on the stage where it will be opened.
      if (view.round?.beats.at(-1)?.t === "sealed") return { name: "finale", tone: FINALE_TONE };
      if (view.round) return { name: placeOf(view.round.kind, view.round.kind === "dilemma" ? view.round.sub : undefined), tone: toneOf(view.round.kind, view.round.kind === "detector" && view.round.dark) };
      return { name: "theatre", tone: SHOW_TONE };
    case "finale":
    case "done":
      return { name: "finale", tone: FINALE_TONE };
    default:
      return { name: "theatre", tone: SHOW_TONE };
  }
}

/** The same thing on both sides of the stage. */
function Mirrored({ children }: { children: ReactNode }) {
  return (
    <>
      <g>{children}</g>
      <g transform="translate(1280 0) scale(-1 1)">{children}</g>
    </>
  );
}

function Frame({ x, y, w, h, children }: { x: number; y: number; w: number; h: number; children?: ReactNode }) {
  return (
    <g>
      <rect className="s2" x={x} y={y} width={w} height={h} rx="5" />
      <rect className="s0" x={x + 11} y={y + 11} width={w - 22} height={h - 22} rx="2" />
      {children}
    </g>
  );
}

const bookWidth = (i: number) => 15 + ((i * 7) % 11);

function Books({ x, y, sizes }: { x: number; y: number; sizes: number[] }) {
  return (
    <g>
      {sizes.map((h, i) => (
        <rect
          key={i}
          className={i % 3 === 1 ? "s3" : i % 2 ? "s1" : "s2"}
          x={x + sizes.slice(0, i).reduce((sum, _, k) => sum + bookWidth(k), 0)}
          y={y - h}
          width={bookWidth(i)}
          height={h}
          rx="2"
        />
      ))}
    </g>
  );
}

/** Rows of deposit boxes, barely there. */
export function VaultWall() {
  return (
    <g className="s4" fill="none">
      {[96, 196, 296, 396].map((y, row) => (
        <path key={y} d={[...Array(17)].map((_, i) => `M${-392 + i * 130 + (row % 2) * 65} ${y}h114v84h-114zM${-352 + i * 130 + (row % 2) * 65} ${y + 42}h34`).join("")} />
      ))}
    </g>
  );
}

const Drapes = (
  <Mirrored>
    <path className="s2" d="M-10 -10h190c-8 120-30 240-74 330-14 90-22 180-20 268H-10z" />
    <path className="s1" d="M34 -10c-4 200-14 400-26 598M82 -10c-6 180-22 330-44 460M130 -10c-10 130-30 240-58 340" fill="none" />
    <path className="s3" d="M-10 326c44 20 84 18 120-8l6 22c-38 28-82 30-126 10z" />
  </Mirrored>
);

/* ---- the theatre, dressed for the time of year ---- */

/** Whatever hangs across the stage hangs from these, right at the top: the words in the top bar start at y = 28. */
const NAILS = [-20, 110, 240, 370, 500, 630, 760, 890, 1020, 1150, 1300];
const NAIL_Y = 1;
const SAG = 15;

const swags = NAILS.slice(1).map((x, i) => `M${NAILS[i]} ${NAIL_Y}Q${(NAILS[i] + x) / 2} ${NAIL_Y + SAG * 2} ${x} ${NAIL_Y}`).join("");

/** Evenly along every swag, `per` to each. */
const along = (per: number) =>
  NAILS.slice(1).flatMap((x, i) =>
    Array.from({ length: per }, (_, k) => {
      const t = (k + 0.5) / per;
      return { x: NAILS[i] + (x - NAILS[i]) * t, y: NAIL_Y + 4 * SAG * t * (1 - t), n: i * per + k };
    }),
  );

const TRIMMINGS: Record<SeasonId, ReactNode> = {
  // Fir and fairy lights, with a bauble at every nail.
  christmas: (
    <g strokeLinecap="round" fill="none">
      <path d={swags} stroke="#080516" strokeWidth="22" />
      <path d={swags} stroke="#17654a" strokeWidth="14" />
      <path d={swags} stroke="#080516" strokeWidth="21" strokeDasharray="2.5 9.5" strokeLinecap="butt" opacity=".55" />
      <path d={swags} stroke="#2a8f66" strokeWidth="6" strokeDasharray="4 8" strokeLinecap="butt" transform="translate(0 -3)" />
      {/* Every bulb is drawn dark first. The lit ones lie on top and take turns. */}
      <g fill="#c98a2b" stroke="#080516" strokeWidth="3">
        {along(4).map((p) => (
          <circle key={p.n} cx={p.x} cy={p.y + 4} r="6" />
        ))}
      </g>
      {[0, 1].map((turn) => (
        <g key={turn} className="set-fairy" data-turn={turn} fill="#fff0bd" stroke="#080516" strokeWidth="3">
          {along(4)
            .filter((p) => p.n % 2 === turn)
            .map((p) => (
              <circle key={p.n} cx={p.x} cy={p.y + 4} r="6" />
            ))}
        </g>
      ))}
      {NAILS.slice(1, -1).map((x) => (
        <g key={x} transform={`translate(${x} ${NAIL_Y + 8}) scale(0.62)`} stroke="#080516">
          <path d="M0 4C-10 -10 -30 -12 -28 2 -27 12 -12 12 0 4 12 12 27 12 28 2 30 -12 10 -10 0 4z" fill="#d93650" strokeWidth="4" strokeLinejoin="round" />
          <path d="M-3 8v11h6V8" fill="#ffcc3d" strokeWidth="4" strokeLinejoin="round" />
          <circle cy="30" r="13" fill="#d93650" strokeWidth="4" />
          <path d="M-6 27c1 -4 3 -6 6 -7" stroke="#ff9aa9" strokeWidth="4" />
        </g>
      ))}
    </g>
  ),
  "new-year": (
    <g stroke="#080516" strokeLinejoin="round">
      <path d={swags} fill="none" strokeWidth="5" />
      {along(4).map((p) => (
        <path
          key={p.n}
          d="M0 -13L4 -4 13 -3 6 4 8 13 0 8 -8 13 -6 4 -13 -3 -4 -4z"
          transform={`translate(${p.x} ${p.y + 7}) scale(0.85) rotate(${(p.n % 3) * 14 - 14})`}
          fill={p.n % 2 ? "#c9c3e6" : "#e8b52e"}
          strokeWidth="4"
        />
      ))}
    </g>
  ),
  halloween: (
    <g stroke="#080516" strokeLinejoin="round">
      <path d={swags} fill="none" strokeWidth="5" />
      {along(3).map((p) =>
        p.n % 3 === 1 ? (
          <g key={p.n} transform={`translate(${p.x} ${p.y + 6}) scale(0.6)`} strokeWidth="4">
            <path d="M-2 -14l3 -8 6 2 -3 7z" fill="#3f7a3a" />
            <path d="M0 -14c14 -4 23 3 23 14S12 17 0 15c-12 2 -23 -4 -23 -15S-14 -18 0 -14z" fill="#e8762a" />
            <path d="M-12 -3l5 -6 4 7zM12 -3l-5 -6 -4 7zM-12 5h24c-4 8 -20 8 -24 0z" fill="#ffd45e" strokeWidth="2.5" />
          </g>
        ) : (
          <path
            key={p.n}
            transform={`translate(${p.x} ${p.y + 9}) scale(0.72) rotate(${p.n % 2 ? 8 : -8})`}
            d="M0 10C-4 2 -9 2 -12 8 -14 0 -20 -1 -26 4 -24 -8 -14 -12 -6 -8L-5 -14 0 -9 5 -14 6 -8C14 -12 24 -8 26 4 20 -1 14 0 12 8 9 2 4 2 0 10z"
            fill="#5a4691"
            strokeWidth="4"
          />
        ),
      )}
    </g>
  ),
};

const SETS: Record<SetName, ReactNode> = {
  theatre: (
    <>
      <path className="s1" d="M180 588V210c0-120 200-190 460-190s460 70 460 190v378z" />
      <path className="s0" d="M230 588V236c0-100 180-160 410-160s410 60 410 160v352z" />
      {Drapes}
      <path className="s2" d="M-10 -10h1300v34c-60 44-122 44-184 4-62 42-124 42-186 0-62 42-124 42-186 0-62 42-124 42-186 0-62 42-124 42-186 0-62 42-124 42-186 0-62 40-124 40-186-4z" />
    </>
  ),
  // Gala night: a painted sunrise, a ring of bulbs, and more velvet than is wise.
  finale: (
    <>
      <path className="s0" d="M150 588V250C150 90 380 40 640 40s490 50 490 210v338z" />
      <g>
        {Array.from({ length: 13 }, (_, i) => (
          <path key={i} className="s4" d="M640 588L604 -160h72z" transform={`rotate(${(i - 6) * 14} 640 588)`} />
        ))}
        {[330, 236, 142].map((r) => (
          <path key={r} className="s4" d={`M${640 - r} 588a${r} ${r} 0 0 1 ${2 * r} 0z`} />
        ))}
      </g>
      <path className="s3" d="M176 588V262C176 116 392 66 640 66s464 50 464 196v326" fill="none" style={{ strokeWidth: 12, strokeDasharray: "0 34" }} />
      <Mirrored>
        <path className="s2" d="M-10 -10h206c-2 150-34 268-92 352-16 86-20 172-16 246H-10z" />
        <path className="s1" d="M44 -10c0 200-14 400-30 598M98 -10c-4 180-24 330-54 460M150 -10c-8 140-34 262-74 344" fill="none" />
        <path className="s3" d="M-10 340c44 20 84 18 122-10l8 24c-40 30-86 32-130 12z" />
        <path className="s3" d="M92 360c10 22 8 50 0 74h22c-6-24-4-52 0-78z" />
      </Mirrored>
      <path className="s2" d="M-10 -10h1300v30c-58 40-118 40-176 4-60 42-120 42-180 0-60 42-120 42-180 0-60 42-120 42-180 0-60 42-120 42-180 0-60 42-120 42-180 0-58 36-118 36-174-4-20 14-40 18-50 18z" />
    </>
  ),
  // A cabinet of curiosities.
  fib: (
    <>
      <path className="s4" d="M320 588V150h640v438z" />
      <Mirrored>
        <path className="s1" d="M-10 110h270v478H-10z" />
        <path className="s0" d="M6 130h236v126H6zM6 274h236v126H6zM6 418h236v170H6z" />
        <Books x={10} y={256} sizes={[92, 78, 98, 84]} />
        <path className="s2" d="M176 256c-20 0-32-14-32-32s14-32 32-32 32 14 32 32-12 32-32 32z" />
        <path className="s3" d="M160 210c10 6 8 16 0 22M182 196c-6 14 8 20 22 18" fill="none" />
        <path className="s2" d="M30 400v-70c0-8 8-10 8-18h44c0 8 8 10 8 18v70z" />
        <path className="s3" d="M60 392c-14-12-12-34 0-42 12 8 14 30 0 42z" />
        <Books x={126} y={400} sizes={[80, 96, 74, 88]} />
        <Books x={14} y={588} sizes={[128, 112, 134, 104, 120]} />
        <path className="s2" d="M160 588l14-90h34l14 90z" />
      </Mirrored>
    </>
  ),
  // Somebody's front room.
  read: (
    <>
      {[...Array(11)].map((_, i) => (
        <path key={i} className="s4" d={`M${70 + i * 114} -10v598`} fill="none" style={{ strokeWidth: 26 }} />
      ))}
      {/* The family, low enough to stay out of the headline. */}
      <Frame x={880} y={252} w={96} h={118}>
        <circle className="s3" cx="928" cy="300" r="16" />
        <path className="s3" d="M902 358c4-30 48-30 52 0z" />
      </Frame>
      <Frame x={1000} y={226} w={150} h={112}>
        <path className="s3" d="M1018 322l30-40 22 24 18-16 42 32z" />
      </Frame>
      <Frame x={1174} y={262} w={86} h={104}>
        <circle className="s3" cx="1217" cy="302" r="14" />
        <path className="s3" d="M1196 354c4-26 38-26 42 0z" />
      </Frame>
      <path className="s2" d="M74 588V346M36 588h76" fill="none" />
      <path className="set-glow s5" d="M74 316L-50 588h250z" />
      <path className="s3" d="M32 346l22-72h40l22 72z" />
      <path className="s1" d="M1010 588V470c0-30 20-44 44-44h180c24 0 44 14 44 44v118z" />
      <path className="s2" d="M980 588v-86c0-34 46-34 46 0v34h250v52z" />
    </>
  ),
  // Where the brains are kept.
  trust: (
    <>
      <path className="s4" d="M-10 170h1300M-10 330h1300M-10 490h1300M160 -10v598M400 -10v598M640 -10v598M880 -10v598M1120 -10v598" fill="none" />
      <Mirrored>
        <path className="s1" d="M-10 470h270v118H-10z" />
        <path className="s2" d="M-10 450h286v24H-10z" />
        <path className="s0" d="M40 450V270c0-16 22-22 60-22s60 6 60 22v180z" />
        <path className="s3" d="M100 390c-34 0-46-20-40-38-6-20 12-34 26-30 8-14 28-12 34 0 18-4 30 12 24 30 6 18-8 38-44 38z" />
        <path className="s2" d="M100 330v52M78 344c8 0 10 8 6 14M122 344c-8 0-10 8-6 14" fill="none" />
        <path className="s2" d="M34 250h132v-26H34z" />
        <g className="set-bubbles">
          <circle className="s3" cx="64" cy="430" r="6" />
          <circle className="s3" cx="132" cy="420" r="4" />
          <circle className="s3" cx="144" cy="438" r="7" />
        </g>
        <path className="s2" d="M206 450l-20-50v-50h36v50l22 50z" />
        <path className="s3" d="M196 424h26l10 24h-46z" />
      </Mirrored>
      <path className="s2" d="M100 224V60h340M1180 224V60H840" fill="none" style={{ strokeWidth: 12 }} />
    </>
  ),
  // One lamp, one table, no windows.
  dilemma: (
    <>
      <path className="s4" d="M-10 200h1300M-10 320h1300M-10 440h1300M100 80v120M340 80v120M580 80v120M820 80v120M1060 80v120M220 200v120M460 200v120M700 200v120M940 200v120M1180 200v120M100 320v120M340 320v120M580 320v120M820 320v120M1060 320v120" fill="none" />
      <g className="set-sway" style={{ transformOrigin: "640px -20px" }}>
        <path className="s5" d="M640 60L250 588h780z" />
        <path className="s2" d="M640 -20v60" fill="none" />
        <path className="s3" d="M590 78c0-26 22-42 50-42s50 16 50 42z" />
      </g>
      <Frame x={40} y={150} w={210} h={130} />
      <path className="s4" d="M70 250l50-70M110 252l60-84" fill="none" />
      <path className="s1" d="M1080 588V230h150v358z" />
      <path className="s0" d="M1110 262h90v70h-90z" />
      <path className="s3" d="M1134 262v70M1156 262v70M1178 262v70" fill="none" />
      <circle className="s3" cx="1102" cy="430" r="8" />
    </>
  ),
  // The hills, on a clear night.
  wolves: (
    <>
      <path className="s3" d="M180 150h.1M320 84h.1M470 196h.1M610 70h.1M760 150h.1M905 92h.1M1040 190h.1M1180 110h.1M90 260h.1M1230 270h.1" fill="none" style={{ strokeWidth: 7 }} />
      <path className="s4" d="M-10 588V420c120-90 210-110 330-40 90-120 220-130 330-20 110-90 240-80 330 20 90-60 200-50 310 40v168z" />
      <path className="s1" d="M-10 588V500c140-60 300-70 460-10 190-70 380-70 560 0 90-34 180-34 280 0v98z" />
      <Mirrored>
        <path className="s2" d="M52 560v-34M-8 530l60-150 60 150zM10 450l42-110 42 110zM24 388l28-76 28 76z" />
        <path className="s2" d="M158 566v-26M112 544l46-112 46 112zM128 482l30-78 30 78z" />
      </Mirrored>
    </>
  ),
  // Your own street. Very quiet. Too quiet.
  street: (
    <>
      <path className="s3" d="M250 90h.1M420 60h.1M560 130h.1M700 74h.1M860 120h.1M1010 70h.1" fill="none" style={{ strokeWidth: 7 }} />
      <path className="s4" d="M300 588V330l90-70 90 70v258zM480 588V380h150v208zM630 588V350l80-62 80 62v238zM790 588V390h170v198z" />
      <path className="s1" d="M-10 588V270l120-92 120 92v318zM230 588V340h90v248z" />
      <path className="s2" d="M-24 276l134-104 134 104M170 196v-54h34v82M224 340h104" fill="none" />
      <path className="s3" d="M40 310h48v56H40zM132 310h48v56h-48zM256 380h38v46h-38z" />
      <path className="s0" d="M84 588v-104h56v104zM40 440h.1" />
      <path className="s1" d="M960 588V310h130v278zM1090 588V250l110-84 110 84v338z" />
      <path className="s2" d="M952 310h146M1076 258l124-96 124 96" fill="none" />
      <path className="s3" d="M990 350h38v46h-38zM1128 300h48v56h-48zM1212 300h48v56h-48z" />
      <path className="s0" d="M1170 588v-104h56v104zM996 588v-90h50v90z" />
      <path className="set-glow s5" d="M640 214L470 588h340z" />
      <path className="s2" d="M640 588V230M610 588h60" fill="none" />
      <path className="s3" d="M618 226l8-34h28l8 34zM622 192l18-16 18 16z" />
    </>
  ),
  // The office where the memo went out.
  memo: (
    <>
      <Frame x={420} y={90} w={440} h={210} />
      {[...Array(8)].map((_, i) => (
        <path key={i} className="s4" d={`M436 ${116 + i * 22}h408`} fill="none" style={{ strokeWidth: 11 }} />
      ))}
      <path className="s1" d="M20 588V300h110v288zM130 588V360h104v228z" />
      <path className="s2" d="M32 314h86v76H32zM32 402h86v76H32zM32 490h86v84H32zM142 374h80v64h-80zM142 450h80v58h-80zM142 520h80v56h-80z" />
      <path className="s3" d="M62 344h26M62 432h26M62 524h26M170 400h24M170 474h24M170 544h24" fill="none" />
      <path className="s2" d="M40 300l10-28h60l-6 28z" />
      <path className="s1" d="M1080 588l10-190h90l10 190z" />
      <path className="s3" d="M1096 398c-14-60 0-100 38-100s54 40 40 100z" />
      <path className="s1" d="M1210 588V430h80v158z" />
      <g className="set-spin" style={{ transformOrigin: "1130px 150px" }}>
        <path className="s2" d="M1130 150c-10-34 6-60 28-58 4 26-8 46-28 58zM1130 150c34-8 58 10 54 32-26 2-46-10-54-32zM1130 150c10 34-6 60-28 58-4-26 8-46 28-58zM1130 150c-34 8-58-10-54-32 26-2 46 10 54 32z" />
      </g>
      <circle className="s3" cx="1130" cy="150" r="9" />
    </>
  ),
  // Open mic night.
  face: (
    <>
      {[...Array(9)].map((_, row) => (
        <path
          key={row}
          className="s4"
          d={`M-10 ${60 + row * 58}h1300${[...Array(11)].map((__, i) => `M${(row % 2 ? 60 : 0) + i * 120} ${60 + row * 58}v58`).join("")}`}
          fill="none"
        />
      ))}
      <path className="s5" d="M1010 -10L820 588h460z" />
      <path className="s3" d="M960 -10h100l-14 46h-72z" />
      <path className="s2" d="M1060 588l12-100h56l12 100M1054 484h92M1066 540h68" fill="none" />
      <path className="s2" d="M1048 470h104v18h-104z" />
      <path className="s2" d="M180 588V330M130 588h100" fill="none" />
      <path className="s2" d="M180 330l44-30" fill="none" />
      <path className="s3" d="M218 284c12-10 30-2 32 12s-10 24-22 20z" />
      <path className="s2" d="M330 588V470M430 588V470M300 588l30-40h100l30 40M318 470h124" fill="none" />
      <path className="s1" d="M306 440h148v32H306z" />
    </>
  ),
  // The vault corridor. Doors.tsx builds the doors, the way out and the alarm in front of it.
  doors: (
    <>
      <VaultWall />
      <path className="s1" d="M-400 500h2080v300H-400z" />
      <path className="s2" d="M-400 492h2080v14H-400z" />
    </>
  ),
  // The sorting office.
  sort: (
    <>
      <path className="s4" d="M-10 120h1300M200 -10v130M640 -10v130M1080 -10v130" fill="none" />
      <g className="set-spin" style={{ transformOrigin: "130px 300px" }}>
        <path className="s2" d="M118 206h24l4 24 22 10 20-14 18 18-14 20 10 22 24 4v24l-24 4-10 22 14 20-18 18-20-14-22 10-4 24h-24l-4-24-22-10-20 14-18-18 14-20-10-22-24-4v-24l24-4 10-22-14-20 18-18 20 14 22-10z" />
      </g>
      <circle className="s0" cx="130" cy="302" r="34" />
      <g className="set-spin-back" style={{ transformOrigin: "1160px 250px" }}>
        <path className="s2" d="M1148 156h24l4 24 22 10 20-14 18 18-14 20 10 22 24 4v24l-24 4-10 22 14 20-18 18-20-14-22 10-4 24h-24l-4-24-22-10-20 14-18-18 14-20-10-22-24-4v-24l24-4 10-22-14-20 18-18 20 14 22-10z" />
      </g>
      <circle className="s0" cx="1160" cy="252" r="34" />
      <path className="s1" d="M-10 500h1300v46H-10z" />
      <path className="s2" d="M30 523h.1M120 523h.1M210 523h.1M300 523h.1M390 523h.1M480 523h.1M570 523h.1M660 523h.1M750 523h.1M840 523h.1M930 523h.1M1020 523h.1M1110 523h.1M1200 523h.1" style={{ strokeWidth: 26 }} />
      <path className="s2" d="M60 500v-66h84v66zM1090 500v-86h100v86zM1204 500v-54h66v54z" />
      <path className="s3" d="M102 434v66M1140 414v86" fill="none" />
    </>
  ),
  // The docks, after hours.
  hot: (
    <>
      <circle className="s5" cx="980" cy="150" r="80" />
      <path className="s4" d="M300 588V420h70V360h90v60h60v-90h80v120h70v-60h110v80h80v-50h90v168z" />
      <path className="s2" d="M230 588L200 90h40l44 498M196 90L560 60M218 120l-60-60M206 180l60 60M212 270l54 50M216 360l56 50M222 450l56 50" fill="none" />
      <g className="set-sway" style={{ transformOrigin: "500px 64px" }}>
        <path className="s2" d="M500 64v96M500 160c0 14 16 14 16 0" fill="none" />
        <path className="s3" d="M470 180h64v50h-64zM502 180v50" />
      </g>
      <path className="s1" d="M-10 588V470h170v118zM10 470V360h130v110z" />
      <path className="s2" d="M20 490v80M50 490v80M80 490v80M110 490v80M140 490v80M36 376v78M62 376v78M88 376v78M114 376v78" fill="none" />
      <path className="s1" d="M1090 588V440h200v148zM1130 440V330h160v110z" />
      <path className="s2" d="M1116 458v112M1150 458v112M1184 458v112M1218 458v112M1252 458v112M1156 346v78M1186 346v78M1216 346v78M1246 346v78" fill="none" />
    </>
  ),
  // The house. Mind the portrait.
  hide: (
    <>
      {[...Array(16)].map((_, i) => (
        <path key={i} className="s4" d={`M${20 + i * 82} -10v500`} fill="none" style={{ strokeWidth: i % 2 ? 30 : 6 }} />
      ))}
      <path className="s1" d="M-400 462h2080v300H-400z" />
      <path className="s2" d="M-400 446h2080v18H-400z" />
      <ellipse className="s2" cx="640" cy="552" rx="560" ry="46" />
      <Frame x={1040} y={80} w={150} h={186}>
        <path className="s3" d="M1070 252c0-50 90-50 90 0z" />
        <ellipse className="s3" cx="1115" cy="164" rx="32" ry="40" />
        <g className="set-eyes">
          <circle className="s6" cx="1103" cy="158" r="5" />
          <circle className="s6" cx="1127" cy="158" r="5" />
        </g>
      </Frame>
      <Frame x={90} y={110} w={130} h={104}>
        <path className="s3" d="M108 200l34-44 20 22 14-12 26 34z" />
      </Frame>
    </>
  ),
  // The office party.
  gift: (
    <>
      <path className="s2" d="M-10 60c200 90 430 90 650 20 220 70 450 70 650-20" fill="none" />
      {[
        [60, 88], [150, 112], [240, 126], [330, 128], [420, 120], [510, 106], [700, 98], [790, 114], [880, 124], [970, 126], [1060, 118], [1150, 100], [1230, 80],
      ].map(([x, y], i) => (
        <path key={x} className={i % 2 ? "s3" : "s2"} d={`M${x} ${y}h54l-27 52z`} />
      ))}
      <g className="set-bob">
        <path className="s2" d="M120 372c-40-6-58-40-52-74s30-54 58-50 48 34 42 68-22 54-48 56zM112 372l16 2-8 12z" />
        <path className="s3" d="M206 330c-30 4-54-16-58-42s12-50 38-54 50 14 54 42-10 50-34 54z" />
        <path className="s2" d="M120 386c10 70-14 130 6 202M204 332c-6 90-30 150-50 256" fill="none" />
      </g>
      <path className="s1" d="M1030 588V470h130v118z" />
      <path className="s3" d="M1088 470v118M1030 510h130" fill="none" />
      <path className="s2" d="M1160 588V500h110v88zM1060 470v-70h84v70z" />
      <path className="s3" d="M1214 500v88M1102 400v70M1102 400c-24-24-36-8-24 0M1102 400c24-24 36-8 24 0" fill="none" />
    </>
  ),
  // The interview room. That's a mirror. Honest.
  detector: (
    <>
      <path className="s1" d="M-10 420h1300v168H-10z" />
      {[...Array(9)].map((_, i) => (
        <path key={i} className="s2" d={`M${i * 160} 440v148`} fill="none" style={{ strokeWidth: 4 }} />
      ))}
      <path className="s2" d="M36 58h1208v356H36z" />
      <path className="s0" d="M52 74h1176v324H52z" />
      <path className="s4" d="M150 398L474 74h120L270 398zM330 398L654 74h40L370 398zM900 398l324-324h4v112L1016 398z" />
      <path
        className="s1"
        d="M92 396c0-34 14-46 34-50-24-20-10-58 16-58s40 38 16 58c20 4 34 16 34 50zM214 396c0-26 12-38 30-42-18-18-8-48 14-48s32 30 14 48c18 4 30 16 30 42zM330 396c0-40 16-54 38-60-26-22-12-66 18-66s44 44 18 66c22 6 38 20 38 60zM1012 396c0-36 14-48 34-52-24-20-10-58 16-58s40 38 16 58c20 4 34 16 34 52zM1130 396c0-26 10-36 28-40-18-16-8-46 14-46s32 30 14 46c18 4 28 14 28 40z"
      />
      <path className="s2" d="M20 404h1240v18H20z" />
    </>
  ),
};

/** Behind everything. Fades over when the game changes; the curtain usually hides the join. */
export const Scenery = memo(function Scenery({ name, tone, season }: { name: SetName; tone: string; season?: SeasonId | null }) {
  return (
    <div className="tv-set" style={vars({ "--tone": tone })} aria-hidden>
      <svg key={name} className="tv-set-art" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMax slice">
        {SETS[name]}
        {name === "theatre" && season && TRIMMINGS[season]}
      </svg>
      {/* Scenes that change their own scenery hang it here (see layers.tsx). */}
      <div className="tv-behind" />
      <div className="tv-apron">
        <span className="tv-bulbs" data-chase={name === "finale" || undefined} />
      </div>
    </div>
  );
});
