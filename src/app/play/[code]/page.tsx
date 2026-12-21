import type { Metadata } from "next";
import { Suspense } from "react";
import PlayApp from "@/components/play/PlayApp";
import { Splash } from "@/components/ui";

export const metadata: Metadata = { title: "Play" };

/** A player's phone: their private controller. */
export default function PlayPage() {
  return (
    <Suspense fallback={<Splash spinner />}>
      <PlayApp />
    </Suspense>
  );
}
