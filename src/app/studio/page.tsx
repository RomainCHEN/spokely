import type { Metadata } from "next";
import { StudioClient } from "@/components/studio/studio-client";

export const metadata: Metadata = {
  title: "The studio",
  description:
    "Turn any English script into a prosody score. Keep every word; shape the delivery.",
};

export default function StudioPage() {
  return <StudioClient />;
}
