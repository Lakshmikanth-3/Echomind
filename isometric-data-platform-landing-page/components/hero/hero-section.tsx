'use client';

import React from 'react';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { motion } from 'framer-motion';
import dynamic from 'next/dynamic';

const LivingMemoryScene = dynamic(() => import('../three/LivingMemoryScene'), { ssr: false });

export function HeroSection() {
  return (
    <section className="relative w-full min-h-[90vh] overflow-hidden bg-white flex flex-col items-center justify-center pt-24 pb-16">
      {/* Background breathing 3D neural net */}
      <div className="absolute inset-0 z-0 opacity-80">
        <LivingMemoryScene />
      </div>

      {/* Hero HTML overlay */}
      <div className="relative z-10 max-w-4xl mx-auto px-6 text-center flex flex-col items-center">
        <motion.p
          className="accent-text text-sm md:text-base uppercase tracking-widest mb-4 font-semibold"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          Persistent Multimodal Brand Voice Agent
        </motion.p>

        <motion.h1
          className="display-text text-6xl md:text-8xl lg:text-9xl font-normal text-em-charcoal leading-none mb-6"
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
        >
          EchoMind
        </motion.h1>

        <motion.p
          className="text-lg md:text-xl text-em-dark-green max-w-xl mb-10 font-medium"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          Your Brand Memory. On-Chain. Forever.
        </motion.p>

        <motion.div
          className="flex flex-col sm:flex-row gap-4 items-center justify-center"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
        >
          <ConnectButton label="Connect Wallet to Begin" />
          
          <button className="px-6 py-2.5 border border-em-dark-green text-em-dark-green rounded-md hover:bg-em-mint transition-all font-medium text-sm tracking-wide">
            Watch Demo
          </button>
        </motion.div>
      </div>

      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 opacity-70">
        <span className="text-xs uppercase tracking-widest text-em-dark-green font-semibold">Scroll to explore</span>
        <div className="w-1.5 h-1.5 bg-em-dark-green rounded-full animate-bounce" />
      </div>
    </section>
  );
}
