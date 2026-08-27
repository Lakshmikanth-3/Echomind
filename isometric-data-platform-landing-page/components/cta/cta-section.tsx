'use client';

import { motion } from "framer-motion"
import { ConnectButton } from "@rainbow-me/rainbowkit"

export function CTASection() {
  return (
    <section className="relative py-24 md:py-32 bg-[#F0FFF4]/30 border-t border-[#90EE90]/20 overflow-hidden text-center flex flex-col items-center justify-center">
      {/* Background soft green glowing sphere */}
      <div className="absolute w-[500px] h-[500px] bg-[#90EE90]/10 rounded-full blur-3xl -z-10" />

      <div className="container mx-auto px-6 relative z-10 max-w-4xl flex flex-col items-center">
        <motion.h2
          className="display-text text-4xl md:text-7xl font-normal text-em-charcoal leading-tight mb-8 italic"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
        >
          Your voice. Your visuals. Your memory. <span className="text-[#2E8B57]">On-chain.</span>
        </motion.h2>

        <motion.p
          className="text-base md:text-lg text-muted-foreground mb-12 max-w-md"
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          Register your brand identity on Polygon PoS and begin generating persistent multimodal campaigns with real provenance.
        </motion.p>

        <motion.div
          className="flex justify-center"
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <ConnectButton label="Connect Wallet & Start" />
        </motion.div>
      </div>
    </section>
  );
}
export { CTASection as FinalCTASection };
