'use client';

import { motion, useInView } from "framer-motion"
import { useRef } from "react"
import { Brain, Image, Mic, Film, ShieldAlert, Award } from "lucide-react"

const features = [
  {
    icon: Brain,
    title: "Persistent Text Memory",
    description: "Append-only memory logs store tone guidelines, preferred structures, and approved examples to enforce voice coherence.",
    stat: "18",
    statLabel: "memory categories"
  },
  {
    icon: Image,
    title: "Multimodal Visual Identity",
    description: "Maintains brand consistency across image colors, typography, styles, and composition guidelines.",
    stat: "100%",
    statLabel: "style alignment"
  },
  {
    icon: Mic,
    title: "Voice Consistency Score",
    description: "Scores and matches voice speed, tone, selection, and language for brand audio assets.",
    stat: "Real",
    statLabel: "ElevenLabs voice mapping"
  },
  {
    icon: Film,
    title: "Autonomous Video Assembly",
    description: "Orchestrates LLM scene breakdown, automated asset generation, TTS alignment, and ffmpeg compilation.",
    stat: "Zero",
    statLabel: "manual editing"
  },
  {
    icon: ShieldAlert,
    title: "On-Chain Attestations",
    description: "Every asset generation is attested on-chain with IPFS hash verification, provider provenance, and cost tracking.",
    stat: "Polygon",
    statLabel: "Amoy testnet"
  },
  {
    icon: Award,
    title: "Immutable Feedback Loop",
    description: "Approving or rejecting generated assets writes feedback directly on-chain and triggers memory updates.",
    stat: "Zero",
    statLabel: "mock data"
  },
]

function FeatureCard({ feature, index }: { feature: typeof features[0]; index: number }) {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, margin: "-100px" })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 40 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 40 }}
      transition={{ duration: 0.6, delay: index * 0.1 }}
      className="group relative p-8 rounded-2xl bg-[#F0FFF4]/40 border border-[#90EE90]/20 hover:border-[#00FF7F]/40 transition-all duration-300 hover:shadow-xl shadow-sm bg-white"
    >
      {/* Icon */}
      <div className="w-12 h-12 rounded-xl bg-[#F0FFF4] text-[#2E8B57] flex items-center justify-center mb-6 transition-transform duration-300 group-hover:scale-110">
        <feature.icon className="w-6 h-6" />
      </div>

      {/* Content */}
      <h3 className="display-text text-2xl font-normal text-em-charcoal mb-3 italic">{feature.title}</h3>
      <p className="text-[#2E8B57] leading-relaxed mb-6 text-sm">{feature.description}</p>

      {/* Stat */}
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#90EE90]/10 border border-[#90EE90]/20">
        <span className="text-xs font-bold text-[#2E8B57]">{feature.stat}</span>
        <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">{feature.statLabel}</span>
      </div>
    </motion.div>
  )
}

export function FeatureSection() {
  const sectionRef = useRef(null)
  const isInView = useInView(sectionRef, { once: true, margin: "-100px" })

  return (
    <section className="relative py-24 bg-white overflow-hidden">
      <div className="container mx-auto px-6 lg:px-12 relative z-10">
        {/* Section header */}
        <motion.div
          ref={sectionRef}
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-3xl mx-auto mb-20"
        >
          <span className="inline-block px-4 py-1.5 rounded-full bg-[#F0FFF4] text-[#2E8B57] text-xs font-semibold uppercase tracking-widest mb-4">
            Agent capabilities
          </span>
          <h2 className="display-text text-4xl md:text-6xl font-normal text-em-charcoal mb-6 italic">
            Zero Mocks. Real APIs. Fully On-Chain.
          </h2>
          <p className="text-lg text-muted-foreground max-w-xl mx-auto font-medium">
            Every memory entry, campaign asset, feedback action, and creator identity lives permanently on Polygon PoS and decentralized storage.
          </p>
        </motion.div>

        {/* Features grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <FeatureCard key={feature.title} feature={feature} index={index} />
          ))}
        </div>
      </div>
    </section>
  )
}
