import { Navbar } from "@/components/navbar/navbar"
import { StudioSection } from "@/components/studio/studio-section"
import { MemoryGraphSection } from "@/components/memory-graph/memory-graph-section"
import { AssetGallerySection } from "@/components/gallery/asset-gallery-section"
import { Footer } from "@/components/footer/footer"

export default function StudioPage() {
  return (
    <main className="relative bg-white text-em-charcoal">
      <Navbar />
      <StudioSection />
      <MemoryGraphSection />
      <AssetGallerySection />
      <Footer />
    </main>
  )
}
