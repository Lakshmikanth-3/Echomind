import React from "react"
import type { Metadata } from 'next'
import { ClientProviders } from "@/components/providers/client-providers"
import { Toaster } from "@/components/ui/sonner"
import '@rainbow-me/rainbowkit/styles.css'
import './globals.css'

export const metadata: Metadata = {
  title: 'EchoMind | Persistent Multimodal Brand Voice Agent',
  description: 'A persistent, multimodal brand voice content agent — real generation across text, image, and voice, backed by a growing memory of what you approve and reject. On-chain provenance is a planned Phase 2, not required for the live product.',
  keywords: ['brand voice', 'AI content agent', 'multimodal AI', 'content generation', 'brand memory'],
  openGraph: {
    title: 'EchoMind | Persistent Multimodal Brand Memory',
    description: 'Transform source content into on-voice text, images, and voiceovers — with real memory that improves every time you give feedback.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'EchoMind | Persistent Multimodal Brand Memory',
    description: 'Real generation, real memory, zero mock data — no wallet required.',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <ClientProviders>
          {children}
          <Toaster />
        </ClientProviders>
      </body>
    </html>
  )
}
