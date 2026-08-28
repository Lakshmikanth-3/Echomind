'use client';

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Menu, X } from "lucide-react"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const LANDING_LINKS = [
  { label: "Studio", href: "/studio" },
  { label: "Pipeline", href: "/#pipeline" },
  { label: "Features", href: "/#features" },
]

const STUDIO_LINKS = [
  { label: "Home", href: "/" },
  { label: "Memory Graph", href: "#graph" },
  { label: "Gallery", href: "#gallery" },
]

export function Navbar() {
  const pathname = usePathname()
  const isStudioPage = pathname?.startsWith("/studio")
  const navLinks = isStudioPage ? STUDIO_LINKS : LANDING_LINKS
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20)
    }

    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  return (
    <>
      <motion.header
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.5 }}
        className={cn(
          "fixed top-0 left-0 right-0 z-50 transition-all duration-300",
          isScrolled
            ? "bg-white/80 backdrop-blur-lg border-b border-[#90EE90]/20 shadow-sm"
            : "bg-transparent"
        )}
      >
        <div className="container mx-auto px-6 lg:px-12">
          <nav className="flex items-center justify-between h-16 lg:h-20">
            {/* Logo */}
            <a href="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#F0FFF4] border border-[#90EE90]/30 flex items-center justify-center">
                <span className="text-[#2E8B57] font-bold text-sm display-text italic">EM</span>
              </div>
              <span className="text-xl font-normal text-em-charcoal display-text italic">EchoMind</span>
            </a>

            {/* Desktop Navigation */}
            <div className="hidden lg:flex items-center gap-8">
              {navLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  className="text-sm font-medium text-[#2E8B57] hover:text-[#00FF7F] transition-colors"
                >
                  {link.label}
                </a>
              ))}
            </div>

            {/* Desktop CTAs */}
            <div className="hidden lg:flex items-center gap-4">
              <a
                href={isStudioPage ? "#studio" : "/studio"}
                className="px-5 py-2 rounded-md bg-[#2E8B57] text-white text-sm font-semibold hover:bg-[#256e46] transition-colors"
              >
                {isStudioPage ? "New Content" : "Get Started"}
              </a>
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden p-2 text-em-charcoal"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </nav>
        </div>
      </motion.header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-white pt-20 lg:hidden"
          >
            <div className="container mx-auto px-6 py-8">
              <nav className="flex flex-col gap-4">
                {navLinks.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="text-lg font-medium text-em-charcoal py-3 border-b border-border"
                  >
                    {link.label}
                  </a>
                ))}
              </nav>
              <div className="flex flex-col gap-4 mt-8">
                <a
                  href={isStudioPage ? "#studio" : "/studio"}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="px-5 py-3 rounded-md bg-[#2E8B57] text-white text-center text-sm font-semibold hover:bg-[#256e46] transition-colors"
                >
                  {isStudioPage ? "New Content" : "Get Started"}
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
