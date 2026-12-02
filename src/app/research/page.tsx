import type { Metadata } from "next";
import { ResearchClient } from "@/components/research/research-client";
import { OG_IMAGE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Research notes",
  description:
    "Spokely is a design hypothesis built on prosody research, not a proven treatment. This page separates what the evidence supports, what it does not, and what we still have to test.",
  alternates: { canonical: "/research" },
  openGraph: {
    title: "Research notes · Spokely",
    description:
      "Spokely is a design hypothesis built on prosody research, not a proven treatment. This page separates what the evidence supports, what it does not, and what we still have to test.",
    url: "/research",
    images: [OG_IMAGE],
  },
};

export default function ResearchPage() {
  return <ResearchClient />;
}
