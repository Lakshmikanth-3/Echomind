'use client';

import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider } from 'wagmi';
import { RainbowKitProvider, lightTheme } from '@rainbow-me/rainbowkit';
import { ApolloClient, InMemoryCache, ApolloProvider } from '@apollo/client';
import { wagmiConfig } from '@/lib/wagmi-config';

// ─── TanStack Query Client ──────────────────────────────────────────────────
const queryClient = new QueryClient();

// ─── Apollo Client ──────────────────────────────────────────────────────────
const apolloClient = new ApolloClient({
  uri: process.env.NEXT_PUBLIC_SUBGRAPH_MEMORY_URL || 'https://api.studio.thegraph.com/query/dummy', // Fallback for building/demo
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
