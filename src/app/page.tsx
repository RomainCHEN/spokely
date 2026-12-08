import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Hero } from "@/components/landing/hero";
import { Film } from "@/components/landing/film";
import { Closing, Gap, Method, Mission, PricingFaq, Science } from "@/components/landing/sections";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";

const softwareApplication = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Spokely",
  url: `${SITE_URL}/`,
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web",
  inLanguage: "en",
  description: SITE_DESCRIPTION,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareApplication) }}
      />
      <SiteHeader />
      <main id="main-content" tabIndex={-1}>
        <Hero />
        <Gap />
        <Film />
        <Method />
        <Science />
        <Mission />
        <PricingFaq />
        <Closing />
      </main>
      <SiteFooter />
    </div>
  );
}
