"use client";

/**
 * Trust Issues on a phone: this player's private controller.
 *
 * The TV is the show. This screen asks for one thing at a time, in big
 * buttons, then tells the player to look up. It renders only from the view
 * the server builds for this seat, so it never knows a secret early.
 *
 * The page, the seat and the connection belong to the hub
 * (src/hub/phone/PhoneApp.tsx), which hands over while the show is on.
 */

import { useEffect, type ReactNode } from "react";
import { buzz } from "@/client/sound";
import { useHowtos } from "@/client/useHowtos";
import { useShowRoom } from "@/client/useRoom";
import type { ClientView } from "@/game/types";
import type { Hub } from "@/hub/client/useHub";
import { Splash } from "@/components/ui";
import { Audience } from "./Audience";
import { DetectorScreen } from "./Detector";
import { DilemmaScreen } from "./Dilemma";
import { DoorsScreen } from "./Doors";
import { FaceScreen } from "./Face";
import { FibScreen } from "./Fib";
import { GiftScreen } from "./Gift";
import { HideScreen } from "./Hide";
import { HotScreen } from "./Hot";
import { Lobby, Prophecy } from "./Lobby";
import { MemoScreen } from "./Memo";
import { needsInput, playerById, useScrollTop, type ScreenProps } from "./parts";
import { ReadScreen } from "./Read";
import { Frame, Shell, type Notice } from "./Shell";
import { SortScreen } from "./Sort";
import { TrustScreen } from "./Trust";
import { Watch } from "./Watch";
import "./play.css";

/** Vibration is refused (and logged) until the page has been touched, so wait for that. */
function canBuzz(): boolean {
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  return activation ? activation.hasBeenActive : true;
}

/** Picks the screen for a seated player from the stage and step. */
function PlayerScreen(props: ScreenProps) {
  const { view, me } = props;
  // This component is remounted for every step, so each one starts at the top.
  useScrollTop(view.seq);
  if (view.stage === "lobby") return <Lobby {...props} />;
  if (view.stage === "prophecy") return <Prophecy {...props} />;
  const r = view.round;
  if (view.stage === "play" && r && r.step !== "reveal" && r.my && r.participants.includes(me.id)) {
    switch (r.kind) {
      case "fib":
        return <FibScreen {...props} />;
      case "read":
        return <ReadScreen {...props} />;
      case "trust":
        return <TrustScreen {...props} />;
      case "dilemma":
        return <DilemmaScreen {...props} />;
      case "memo":
        return <MemoScreen {...props} />;
      case "face":
        return <FaceScreen {...props} />;
      case "doors":
        return <DoorsScreen {...props} />;
      case "sort":
        return <SortScreen {...props} />;
      case "hot":
        return <HotScreen {...props} />;
      case "hide":
        return <HideScreen {...props} />;
      case "gift":
        return <GiftScreen {...props} />;
      case "detector":
        return <DetectorScreen {...props} />;
    }
  }
  return <Watch {...props} />;
}

/** Changes exactly when the room moves to a new step. */
function stepKey(view: ClientView): string {
  return `${view.gameNo}:${view.seq}`;
}

export default function PlayApp({
  hub,
  notice,
  onDismissNotice,
  onLeave,
  foot,
}: {
  hub: Hub;
  notice: Notice | null;
  onDismissNotice: () => void;
  onLeave: () => Promise<string | null>;
  /** What the hub adds at the bottom edge: the way back to the other games. */
  foot?: ReactNode;
}) {
  const room = useShowRoom(hub);
  const { view, send } = room;
  useHowtos(view, send);

  // A gentle buzz when a new question opens for this player, so they look down.
  const seq = view?.seq;
  const myTurn = view ? needsInput(view) : false;
  useEffect(() => {
    if (myTurn && seq !== undefined && canBuzz()) buzz();
  }, [myTurn, seq]);

  const me = view ? playerById(view, view.me.id) : undefined;
  if (!view || !me) {
    return (
      <Frame view={view}>
        <Splash spinner />
      </Frame>
    );
  }

  const props: ScreenProps = { room, view, me };
  return (
    <Shell room={room} view={view} me={me} notice={notice} onDismissNotice={onDismissNotice} onLeave={onLeave} foot={foot}>
      {/* Keyed on the step, so every new question starts from a clean slate. */}
      {view.me.kind === "audience" ? <Audience {...props} /> : <PlayerScreen key={stepKey(view)} {...props} />}
    </Shell>
  );
}
