import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n";
import { SkipLink } from "@/components/skip-link";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://spokely-studio.vercel.app"),
  title: {
    default: "Spokely — Give your script a score",
    template: "%s · Spokely",
  },
  description:
    "Spokely turns any English script into a readable prosody score — thought groups, focus words, weak forms, linking and tone — without changing a single word.",
  keywords: [
    "English prosody",
    "pronunciation",
    "connected speech",
    "intonation",
    "teleprompter",
    "non-native speakers",
    "public speaking",
  ],
  authors: [{ name: "Spokely" }],
  openGraph: {
    title: "Spokely — Give your script a score",
    description:
      "An AI prosody studio for non-native English speakers. Keep every word. Shape the delivery.",
    type: "website",
    url: "https://spokely-studio.vercel.app",
  },
  twitter: {
    card: "summary_large_image",
    title: "Spokely — Give your script a score",
    description:
      "An AI prosody studio for non-native English speakers. Keep every word. Shape the delivery.",
  },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#f4ede0",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${instrument.variable} scroll-smooth`}>
      <body
        className="bg-paper font-sans text-ink antialiased"
      >
        <LanguageProvider>
          <SkipLink />
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
