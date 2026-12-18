import { ChapterJumper, type ChapterItem } from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { ClosingCta } from "@/components/landing/home/closing-cta";
import { ReasonsSection } from "@/components/landing/home/reasons-section";
import {
  CapabilityGrid,
  Chapters,
  Hero,
  PricingTeaser,
  WhyRow,
} from "@/components/landing/home/sections";
import { Navbar } from "@/components/landing/navbar";

const homeChapters: ChapterItem[] = [
  { id: "why-title", number: "00", label: "Why it exists" },
  { id: "feedback", number: "01", label: "The feedback loop" },
  { id: "inbox", number: "02", label: "Unified inbox" },
  { id: "assistant", number: "03", label: "AI assistant" },
  { id: "help-center", number: "04", label: "Help center & status" },
  { id: "security", number: "05", label: "Security & trust" },
  { id: "capabilities-title", number: "06", label: "Platform map" },
  { id: "reasons", number: "07", label: "12 reasons teams switch" },
  { id: "pricing-title", number: "08", label: "Pricing" },
];

// Hero, proof, five numbered chapters, the map of the product, 12 reasons, pricing and the close.
export default function HomePage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen overflow-x-clip bg-background text-foreground">
        <div className="container-site">
          <Hero />
          <WhyRow />
          <Chapters />
          <CapabilityGrid />
          <ReasonsSection />
          <PricingTeaser />
        </div>
        <ClosingCta />
        <ChapterJumper chapters={homeChapters} />
      </main>
      <Footer />
    </>
  );
}
