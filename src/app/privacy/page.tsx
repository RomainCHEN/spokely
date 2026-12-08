import type { Metadata } from "next";
import { PrivacyClient } from "@/components/privacy/privacy-client";
import { OG_IMAGE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "No account, no server-side script database. Your last session lives in this browser’s localStorage and never leaves it unless you score or play a line.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    title: "Privacy · Spokely",
    description:
      "No account, no server-side script database. Your last session lives in this browser’s localStorage and never leaves it unless you score or play a line.",
    url: "/privacy",
    images: [OG_IMAGE],
  },
};

export default function PrivacyPage() {
  return <PrivacyClient />;
}
