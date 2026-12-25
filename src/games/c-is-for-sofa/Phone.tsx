"use client";

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import type { PhoneProps, SeatView } from "@/hub/contract";
import { buzz, Character, cx, listNames } from "@/hub/kit";
import { Ask, clipUrl, LookUp, shrinkPhoto, useBeats, Won } from "@/party";
import { useCamera, useShots, Viewfinder, type Camera, type Shot } from "./camera";
import { Drawing } from "./drawings";
import { nextFrame, type Photo } from "./engine";
import { foundLine, LINES } from "./lines";
import { Boxes, Reader } from "./Reader";
import type { Move, View } from "./rules";
import { LAND, timesOf } from "./stage";
import { linesOf } from "./words";
import { Frame } from "./world";

type Props = PhoneProps<View, Move>;
type Mine = NonNullable<View["mine"]>;

const COUNT = ["No", "One", "Two", "Three", "Four"];

const mainButton = { "--btn-bg": "var(--game)", "--btn-fg": "#12243a", "--btn-ledge": "#2c6796" } as CSSProperties;

export function Phone(props: Props) {
  const { view, table, me } = props;
  const { phase } = view;
  // The camera stays on from finding your partner until the hunt is over.
  const camera = useCamera(phase === "pairs" || phase === "hunt");

  if (phase === "over") return <Won me={me} n={view.scores[me.id] ?? 0} title={LINES.over} mood="happy" />;
  if (view.card) {
    if (view.role === "make") return <Photographer key={table.step.replace("show", "read")} {...props} />;
    if (phase === "show") return <Verdict key={table.step} {...props} />;
    return <Reader key={table.step} view={view} table={table} send={props.send} />;
  }
  if (!view.mine) return <LookUp me={me} title="You're reading this round.">Watch the TV.</LookUp>;
  return <Team key={view.round} {...props} mine={view.mine} camera={camera} />;
}

/* ------------------------------------------------------------------ */
/* Finding each other, and the hunt                                    */
/* ------------------------------------------------------------------ */

/** The catch, as it hangs on the wall. */
const Catch = ({ children, big }: { children: string; big?: boolean }) => (
  <p className="c-is-for-sofa-catch" data-big={big ? "" : undefined}>
    {children}
  </p>
);

/** Whether this phone goes through its own camera app. Survives the reload that a trip there may cost. */
const APP_KEY = "c-is-for-sofa:camera-app";
function rememberedApp(): boolean {
  try {
    return sessionStorage.getItem(APP_KEY) === "1";
  } catch {
    return false;
  }
}

function Team({ view, table, me, send, mine, camera }: Props & { mine: Mine; camera: Camera }) {
  const { phase } = view;
  const partners = table.seats.filter((s) => s.id in mine.partners && !s.gone);
  const names = partners.map((s) => s.name);
  const alone = !partners.length;
  const mate = Math.max(0, view.teams[mine.team]?.who.indexOf(me.id) ?? 0);
  const bodies = view.kind === "bodies";

  const [app, setApp] = useState(rememberedApp);
  const [asked, setAsked] = useState(false);
  const { shots, keep } = useShots(table.code, async (slot, clip) => (await send({ type: "snap", slot, clip })).ok);

  /** Says yes to the camera. The answer goes out with the tap, not after the permission. */
  const withCamera = () => {
    setAsked(true);
    void send({ type: "ready", camera: true });
    if (app) return;
    void camera.open().then((ok) => {
      if (!ok) void send({ type: "ready", camera: false });
    });
  };
  const without = () => {
    setAsked(false);
    void send({ type: "ready", camera: false });
  };
  const throughApp = () => {
    try {
      sessionStorage.setItem(APP_KEY, "1");
    } catch {
      // Then it asks again after a reload.
    }
    setApp(true);
    void send({ type: "ready", camera: true });
  };
  const refused = asked && !app && camera.state === "refused";

  if (refused) {
    return (
      <Ask title="The browser won't lend us your camera." hint="Your phone's own camera app works too. It just takes a little longer.">
        <div className="mt-auto flex flex-col gap-3">
          <button type="button" className="btn btn-lg btn-block" data-testid="camera-app" style={mainButton} onClick={throughApp}>
            Use the camera app
          </button>
          <button type="button" className="btn btn-block" data-testid="camera-off" onClick={without}>
            {alone ? LINES.cameraOffAlone : LINES.cameraOff}
          </button>
        </div>
      </Ask>
    );
  }

  if (phase === "pairs") {
    const tapped = view.found.includes(me.id);
    const title = alone ? LINES.pairsAlone : `You're with ${listNames(names)}.`;
    const known = mine.camera !== null && !(tapped && !asked && view.round === 1);
    return (
      <section className="party-ask">
        <h1 className="font-display text-center text-[1.9rem] font-extrabold text-balance">{title}</h1>
        <div className="c-is-for-sofa-mates">
          {(alone ? [me] : partners).map((s) => (
            <Character key={s.id} index={s.avatar} mood={tapped ? "happy" : alone ? "sly" : "wave"} still={table.calm} style={{ fontSize: `clamp(5rem, 100dvh - ${29.6 + linesOf(title, 1.95, 20.5) * 2}rem, ${partners.length > 1 ? 8 : 10}rem)` }} />
          ))}
        </div>
        <Catch big>{mine.limit}</Catch>
        <div className="mt-auto flex flex-col gap-2.5">
          {known && view.round > 1 ? (
            <>
              <button type="button" className={cx("btn btn-lg btn-block", tapped && "btn-mint")} data-testid="found" aria-pressed={tapped} style={tapped ? undefined : mainButton} onClick={() => (tapped ? undefined : mine.camera ? withCamera() : without())}>
                {foundLine(names)}
              </button>
              <Hint on={tapped} />
              <button type="button" className="c-is-for-sofa-quiet" data-testid={mine.camera ? "just-point" : "camera-after-all"} onClick={() => (mine.camera ? without() : withCamera())}>
                {mine.camera ? (alone ? LINES.cameraOffAlone : LINES.justPoint) : LINES.cameraAfterAll}
              </button>
            </>
          ) : (
            <>
              <button type="button" className={cx("btn btn-lg btn-block", tapped && mine.camera && "btn-mint")} data-testid="camera-on" aria-pressed={tapped && !!mine.camera} style={tapped && mine.camera ? undefined : mainButton} onClick={withCamera}>
                {LINES.cameraOn}
              </button>
              <button type="button" className={cx("btn btn-block", tapped && mine.camera === false && "btn-mint")} data-testid="camera-off" aria-pressed={tapped && mine.camera === false} onClick={without}>
                {alone ? LINES.cameraOffAlone : LINES.cameraOff}
              </button>
              <Hint on={tapped}>{LINES.photosStay}</Hint>
            </>
          )}
        </div>
      </section>
    );
  }

  const word = [...(mine.word ?? "")];
  if (phase === "develop") {
    const late = word.findIndex((_, i) => shots[i]?.state === "sending");
    return late >= 0 ? <LookUp me={me} title={`Still sending the ${word[late]}.`} mood="think" /> : <LookUp me={me} title="Developing">Eyes on the TV.</LookUp>;
  }
  if (mine.box) return <DrawingBox view={view} mine={mine} word={word} mate={mate} bodies={bodies} send={send} onCamera={withCamera} />;
  if (mine.camera === false) {
    const shooters = partners.filter((s) => mine.partners[s.id] !== false).map((s) => s.name);
    const who = shooters.length ? shooters : names;
    return (
      <section className="party-ask">
        <Catch>{mine.limit}</Catch>
        <Wall code={table.code} word={word} frames={mine.frames} shots={shots} />
        <p className="text-center text-xl font-bold text-balance">{`${listNames(who)} ${who.length > 1 ? "shoot" : "shoots"}. You ${bodies ? "pose" : "point"}.`}</p>
        <button type="button" className="c-is-for-sofa-quiet mt-auto" data-testid="camera-after-all" onClick={withCamera}>
          {LINES.cameraAfterAll}
        </button>
      </section>
    );
  }
  return <Shooting mine={mine} word={word} mate={mate} alone={alone} bodies={bodies} code={table.code} camera={camera} app={app} shots={shots} keep={keep} onCamera={withCamera} onPoint={without} />;
}

/** Keeps its height, so that no button moves under a thumb. */
const Hint = ({ on, children }: { on: boolean; children?: ReactNode }) => (
  <p className="text-mute min-h-[2.6em] text-center text-[0.95rem] leading-snug text-balance" role="status">
    {on ? <span className="text-paper text-base font-bold">Your word comes in a second.</span> : children}
  </p>
);

/** What this phone shows in a frame: its own newest picture at once, otherwise what hangs there. */
function shown(frame: Photo | null, shot: Shot | undefined, code: string): { src?: string; photo: Photo | null } {
  const mineIsNewer = shot && shot.url && (shot.state === "sending" || (shot.state === "there" && (!frame || frame.clip === shot.clip)));
  if (mineIsNewer) return { src: shot.url, photo: frame };
  return { src: frame?.clip ? clipUrl(code, frame.clip) : undefined, photo: frame };
}

/** The word as frames on a wall, two by two. With `onPick` they are buttons, with `onFile` they open the camera app. */
function Wall({ code, word, frames, shots, onPick, onFile }: { code: string; word: readonly string[]; frames: readonly (Photo | null)[]; shots: Readonly<Record<number, Shot>>; onPick?: (slot: number) => void; onFile?: (slot: number, file: File) => void }) {
  return (
    <div className="c-is-for-sofa-pair" data-count={word.length}>
      {word.map((letter, i) => {
        const { src, photo } = shown(frames[i], shots[i], code);
        const there = !!(src || photo);
        const lost = shots[i]?.state === "lost";
        const inner = (
          <>
            <Frame photo={photo} src={src} code={code} />
            <b className={there ? "c-is-for-sofa-corner" : "c-is-for-sofa-big"} data-lost={lost ? "" : undefined}>
              {letter}
            </b>
          </>
        );
        const say = `${letter}, ${there ? "tap to take it again" : "empty"}`;
        if (onFile) {
          return (
            <label key={i} className="c-is-for-sofa-cell" data-testid={`frame-${i}`} aria-label={say}>
              {inner}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) onFile(i, file);
                }}
              />
            </label>
          );
        }
        return (
          <button key={i} type="button" className="c-is-for-sofa-cell" data-testid={`frame-${i}`} aria-label={say} disabled={!onPick} onClick={() => onPick?.(i)}>
            {inner}
          </button>
        );
      })}
    </div>
  );
}

function Shooting({ mine, word, mate, alone, bodies, code, camera, app, shots, keep, onCamera, onPoint }: { mine: Mine; word: readonly string[]; mate: number; alone: boolean; bodies: boolean; code: string; camera: Camera; app: boolean; shots: Readonly<Record<number, Shot>>; keep: (slot: number, taking: Promise<Blob | null>) => Promise<void>; onCamera: () => void; onPoint: () => void }) {
  const [aim, setAim] = useState<{ slot: number; again: boolean } | null>(null);
  const { frames } = mine;
  /** A frame counts as full as soon as this phone has a picture for it. */
  const taken = word.map((_, i) => (shots[i]?.state === "lost" ? frames[i] : (frames[i] ?? (shots[i] ? true : null))));
  const full = taken.every(Boolean);
  const lost = word.findIndex((_, i) => shots[i]?.state === "lost");

  // My partner was faster: on to the next one that is still empty.
  if (aim && !aim.again && frames[aim.slot] && !shots[aim.slot]) {
    const next = nextFrame(taken, mate);
    setAim(next === null ? null : { slot: next, again: false });
  }

  const pick = (slot: number) => {
    setAim({ slot, again: !!taken[slot] });
    // The first tap of somebody who walked off without answering, or the camera was taken away.
    if (mine.camera === null || camera.state !== "on") onCamera();
  };
  const shoot = () => {
    if (!aim) return;
    const { slot } = aim;
    buzz(25);
    void keep(slot, camera.take());
    const next = nextFrame(
      taken.map((t, i) => (i === slot ? true : t)),
      mate,
    );
    setAim(next === null ? null : { slot: next, again: false });
  };
  const trouble = lost >= 0 && <p className="c-is-for-sofa-lost" role="alert">{`${word[lost]}: That one got lost. Take it again.`}</p>;

  if (aim && !app) {
    return (
      <Viewfinder
        state={camera.state}
        screen={camera.video}
        letter={word[aim.slot]}
        onShoot={shoot}
        onWake={onCamera}
        onFlip={camera.flip}
        onClose={() => setAim(null)}
        note={trouble}
        strip={word.map((letter, i) => {
          const { src, photo } = shown(frames[i], shots[i], code);
          return (
            <button key={i} type="button" data-testid={`letter-${i}`} data-at={aim.slot === i ? "" : undefined} onClick={() => setAim({ slot: i, again: !!taken[i] })} aria-label={`${letter}${taken[i] ? ", done" : ""}`}>
              {src || photo?.art ? <Frame photo={photo} src={src} code={code} /> : null}
              <b>{letter}</b>
            </button>
          );
        })}
      />
    );
  }
  return (
    <section className="party-ask">
      <Catch>{mine.limit}</Catch>
      <Wall code={code} word={word} frames={frames} shots={shots} onPick={app ? undefined : pick} onFile={app ? (slot, file) => void keep(slot, shrinkPhoto(file)) : undefined} />
      {trouble || (
        <p className="text-center text-lg leading-snug font-bold text-balance" role="status">
          {full ? "All there. Retake one, or look innocent." : bodies ? `${LINES.bodiesHow} ${alone ? LINES.swapAlone : LINES.swap}` : LINES.thingsHow}
        </p>
      )}
      <button type="button" className="c-is-for-sofa-quiet mt-auto" data-testid="just-point" onClick={onPoint}>
        {alone ? LINES.cameraOffAlone : LINES.justPoint}
      </button>
    </section>
  );
}

/** Nobody on this team has a camera: three drawings for each letter. */
function DrawingBox({ mine, word, mate, bodies, send, onCamera, view }: { view: View; mine: Mine; word: readonly string[]; mate: number; bodies: boolean; send: Props["send"]; onCamera: () => void }) {
  const [chosen, setChosen] = useState<Readonly<Record<number, string>>>({});
  const [slot, setSlot] = useState<number | null>(null);
  const frames = word.map((_, i): Photo | null => (chosen[i] ? { by: null, art: chosen[i] } : mine.frames[i]));
  const at = slot ?? nextFrame(frames, mate);
  return (
    <section className="party-ask" data-kind={bodies ? "bodies" : view.kind}>
      <h1 className="font-display text-center text-[1.45rem] font-extrabold text-balance">{at === null ? "All there. Retake one, or look innocent." : LINES.box}</h1>
      <div className="c-is-for-sofa-strip" data-large={at === null ? "" : undefined}>
        {word.map((letter, i) => (
          <button key={i} type="button" data-testid={`frame-${i}`} data-at={at === i ? "" : undefined} onClick={() => setSlot(i)} aria-label={letter}>
            {frames[i] && <Frame photo={frames[i]} code="" />}
            <b>{letter}</b>
          </button>
        ))}
      </div>
      {at !== null && (
        <div className="c-is-for-sofa-box">
          {mine.box![at].map((art) => (
            <button
              key={art}
              type="button"
              data-testid={`art-${art}`}
              aria-pressed={frames[at]?.art === art}
              onClick={() => {
                setChosen((was) => ({ ...was, [at]: art }));
                setSlot(null);
                void send({ type: "draw", slot: at, art });
              }}
            >
              <Drawing art={art} />
            </button>
          ))}
        </div>
      )}
      <button type="button" className="c-is-for-sofa-quiet mt-auto" data-testid="camera-after-all" onClick={onCamera}>
        {LINES.cameraAfterAll}
      </button>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* While it is being read                                              */
/* ------------------------------------------------------------------ */

/** 1 once the last plate has turned, 2 once the TV hands out the points. */
function useShown({ view, table }: Pick<Props, "view" | "table">): number {
  const { show } = view;
  const moments = useMemo(() => {
    if (!show) return [];
    const times = timesOf(show);
    return [times.flips[times.flips.length - 1] + LAND, times.points];
  }, [show]);
  return useBeats(table, moments, undefined, table.step);
}

function Photographer({ view, table, me }: Props) {
  const beat = useShown({ view, table });
  const { show } = view;
  if (show && beat > 1) {
    const { worth, tallies, asked, words } = show.reading;
    const right = tallies.map((t, i) => t.find((g) => g.letter === show.word[i])?.who.length ?? 0);
    const all = right.filter((n, i) => n === asked && worth[i] > 0).length;
    const some = worth.filter((w) => w > 0).length;
    const n = show.reading.points[me.id] ?? 0;
    const said = all ? `${COUNT[all]} ${all === 1 ? "photo" : "photos"} everybody could read.` : some ? `${COUNT[some]} ${some === 1 ? "photo" : "photos"} somebody could read.` : Object.keys(words).length ? "Not one photo anybody could read." : "Nobody typed anything.";
    return <Won me={me} n={n} title={said} />;
  }
  if (show && beat > 0) {
    return (
      <section className="c-is-for-sofa-down">
        <h1 className="font-display">{view.card!.who.length === 1 ? LINES.handsDownAlone : LINES.handsDown}</h1>
      </section>
    );
  }
  return (
    <section className="c-is-for-sofa-hands" data-testid="hands">
      <h1 className="font-display">{LINES.hands}</h1>
      <p>{LINES.handsHow}</p>
      <small>{view.mine?.word}</small>
    </section>
  );
}

function Verdict({ view, table, me }: Props) {
  const beat = useShown({ view, table });
  const { word, reading } = view.show!;
  const typed = reading.words[me.id];
  if (beat < 2) return <Reading me={me} typed={typed} />;
  const n = reading.points[me.id] ?? 0;
  if (typed === undefined) return <Won me={me} n={0} title="You typed nothing." />;
  const right = [...word].filter((l, i) => typed[i] === l).length;
  return <Won me={me} n={n} title={`${COUNT[right]} ${right === 1 ? "letter" : "letters"} out of ${COUNT[word.length].toLowerCase()}.${reading.first.includes(me.id) ? " First." : ""}`} />;
}

const Reading = ({ me, typed }: { me: SeatView; typed: string | undefined }) => (
  <LookUp me={me} mood={typed === undefined ? "deadpan" : "sly"}>
    {typed !== undefined && <Boxes boxes={[...typed].map((c) => (c === "." ? "" : c))} tone="locked" />}
  </LookUp>
);
