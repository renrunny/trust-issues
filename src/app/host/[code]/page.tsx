import type { Metadata } from "next";
import { Suspense } from "react";
import HostApp from "@/components/host/HostApp";
import { Splash } from "@/components/ui";

export const metadata: Metadata = { title: "TV" };

/** The shared screen: put this one on the TV. */
export default function HostPage() {
  return (
    <Suspense fallback={<Splash spinner />}>
      <HostApp />
    </Suspense>
  );
}
