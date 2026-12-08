import type { Metadata } from "next";
import { StudioClient } from "@/components/studio/studio-client";
import { OG_IMAGE } from "@/lib/site";

export const metadata: Metadata = {
  title: "The studio",
  description:
    "Turn any English script into a prosody score. Keep every word; shape the delivery.",
  alternates: { canonical: "/studio" },
  openGraph: {
    title: "The studio · Spokely",
    description: "Turn any English script into a prosody score. Keep every word; shape the delivery.",
    url: "/studio",
    images: [OG_IMAGE],
  },
};

export default function StudioPage() {
  return <StudioClient />;
}
