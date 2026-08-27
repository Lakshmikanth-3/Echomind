import React from "react"
import type { Metadata } from 'next'
import { ClientProviders } from "@/components/providers/client-providers"
import '@rainbow-me/rainbowkit/styles.css'
import './globals.css'

export const metadata: Metadata = {
  title: 'EchoMind | Persistent On-Chain Multimodal Brand Memory',
  description: 'A fully on-chain, zero-mock-data persistent brand voice content agent. Build a living brand memory on Polygon PoS, backed by IPFS, and publish cross-platform content continuously.',
  keywords: ['brand voice', 'on-chain AI', 'AI agent', 'Polygon PoS', 'decentralized content', 'IPFS attestations'],
  openGraph: {
    title: 'EchoMind | Persistent On-Chain Brand Memory',
    description: 'Transform source content into a living multimodal brand voice with permanent provenance tracking.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'EchoMind | Persistent On-Chain Brand Memory',
    description: 'Zero-mock-data, fully on-chain brand voice and generative content pipeline.',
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
        </ClientProviders>
      </body>
    </html>
  )
}
