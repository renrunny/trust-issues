import { Suspense } from "react";
import Landing from "@/components/home/Landing";
import { Splash } from "@/components/ui";

export default function HomePage() {
  return (
    <Suspense fallback={<Splash spinner />}>
      <Landing />
    </Suspense>
  );
}
