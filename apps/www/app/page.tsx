import { Footer } from "@/components/landing/footer";
import { ClosingCta } from "@/components/landing/home/closing-cta";
import {
  CapabilityGrid,
  Chapters,
  Hero,
  PricingTeaser,
  WhyRow,
} from "@/components/landing/home/sections";
import { Navbar } from "@/components/landing/navbar";

// Hero, proof, five numbered chapters, the map of the product, pricing and the close.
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
          <PricingTeaser />
        </div>
        <ClosingCta />
      </main>
      <Footer />
    </>
  );
}
