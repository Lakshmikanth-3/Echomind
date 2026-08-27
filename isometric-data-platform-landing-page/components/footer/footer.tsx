'use client';

import React from 'react';

export function Footer() {
  return (
    <footer className="bg-white border-t border-[#90EE90]/20 py-12 text-center text-sm text-[#2E8B57] font-medium">
      <div className="container mx-auto px-6 max-w-4xl flex flex-col sm:flex-row items-center justify-between gap-6">
        {/* Logo */}
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-[#F0FFF4] border border-[#90EE90]/30 flex items-center justify-center">
            <span className="text-[#2E8B57] font-bold text-xs display-text italic">EM</span>
          </div>
          <span className="text-base font-normal text-em-charcoal display-text italic">EchoMind</span>
        </div>

        {/* Text */}
        <div className="text-muted-foreground text-xs font-normal">
          © 2026 EchoMind. Built for DoraHacks Creative Minds Jam #1. All rights reserved.
        </div>

        {/* Links */}
        <div className="flex gap-4">
          <a href="#" className="hover:text-[#00FF7F] transition-colors">Docs</a>
          <a href="#" className="hover:text-[#00FF7F] transition-colors">Github</a>
          <a href="#" className="hover:text-[#00FF7F] transition-colors">Privacy</a>
        </div>
      </div>
    </footer>
  );
}
export default Footer;
