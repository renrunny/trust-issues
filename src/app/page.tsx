import { Suspense } from "react";
import { HubSplash } from "@/hub/art";
import Home from "@/hub/home/Home";

export default function HomePage() {
  return (
    <Suspense fallback={<HubSplash spinner />}>
      <Home />
    </Suspense>
  );
}
