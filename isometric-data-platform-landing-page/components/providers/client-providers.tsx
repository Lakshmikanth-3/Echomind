'use client';

import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider } from 'wagmi';
import { RainbowKitProvider, lightTheme } from '@rainbow-me/rainbowkit';
import { ApolloClient, InMemoryCache, HttpLink } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import { wagmiConfig } from '@/lib/wagmi-config';

// ─── TanStack Query Client ──────────────────────────────────────────────────
const queryClient = new QueryClient();

// ─── Apollo Client ──────────────────────────────────────────────────────────
// Not used by the real EchoMind API (a plain REST client, see lib/api.ts) —
// this stays wired only because it was already part of the scaffold and the
// subgraph is real Phase 2 architecture, unused by the live product.
const apolloClient = new ApolloClient({
  link: new HttpLink({
    uri: process.env.NEXT_PUBLIC_SUBGRAPH_MEMORY_URL || 'https://api.studio.thegraph.com/query/dummy',
  }),
  cache: new InMemoryCache(),
});

export function ClientProviders({ children }: { children: React.ReactNode }) {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          theme={lightTheme({
            accentColor: '#2E8B57', // em-dark-green
            accentColorForeground: 'white',
            borderRadius: 'medium',
          })}
        >
          <ApolloProvider client={apolloClient}>
            {children}
          </ApolloProvider>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
