import { Navbar } from "@/components/navbar/navbar"
import { HeroSection } from "@/components/hero/hero-section"
import { StatsSection } from "@/components/stats/stats-section"
import { PipelineSection } from "@/components/pipeline/pipeline-section"
import { FeatureSection } from "@/components/features/feature-section"
import { CTASection } from "@/components/cta/cta-section"
import { Footer } from "@/components/footer/footer"

export default function Home() {
  return (
    <main className="relative bg-white text-em-charcoal">
      <Navbar />
      <HeroSection />
      <StatsSection />
      <PipelineSection />
      <FeatureSection />
      <CTASection />
      <Footer />
    </main>
  )
}
