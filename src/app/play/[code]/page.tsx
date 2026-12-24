import type { Metadata } from "next";
import { Suspense } from "react";
import { HubSplash } from "@/hub/art";
import PhoneApp from "@/hub/phone/PhoneApp";

export const metadata: Metadata = { title: "Play" };

/** Somebody's phone: their private controller for every game. */
export default function PlayPage() {
  return (
    <Suspense fallback={<HubSplash spinner />}>
      <PhoneApp />
    </Suspense>
  );
}
