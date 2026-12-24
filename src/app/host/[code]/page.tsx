import type { Metadata } from "next";
import { Suspense } from "react";
import { HubSplash } from "@/hub/art";
import TvApp from "@/hub/tv/TvApp";

export const metadata: Metadata = { title: "TV" };

/** The shared screen: put this one on the TV. */
export default function HostPage() {
  return (
    <Suspense fallback={<HubSplash spinner />}>
      <TvApp />
    </Suspense>
  );
}
