import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Hero } from "@/components/landing/hero";
import { Film } from "@/components/landing/film";
import { Closing, Gap, Method, Mission, Presets, PricingFaq, Rehearse, Science } from "@/components/landing/sections";

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main id="main-content" tabIndex={-1}>
        <Hero />
        <Gap />
        <Film />
        <Method />
        <Presets />
        <Science />
        <Mission />
        <Rehearse />
        <PricingFaq />
        <Closing />
      </main>
      <SiteFooter />
    </div>
  );
}
