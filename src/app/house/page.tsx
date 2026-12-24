import type { Metadata } from "next";
import HousePage from "@/hub/home/HousePage";

export const metadata: Metadata = { title: "Your house" };

export default function Page() {
  return <HousePage />;
}
