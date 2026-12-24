import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Lab } from "@/hub/lab/Lab";

/** A game on one page: the TV and a few phones. For development only. */
export default function LabPage({ params }: PageProps<"/lab/[id]">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense>
      <Lab id={params.then((p) => p.id)} />
    </Suspense>
  );
}
