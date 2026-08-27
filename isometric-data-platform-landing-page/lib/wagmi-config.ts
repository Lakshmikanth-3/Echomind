import { createConfig, http } from 'wagmi';
import { polygonAmoy } from 'wagmi/chains';
import { getDefaultConfig } from '@rainbow-me/rainbowkit';

export const wagmiConfig = getDefaultConfig({
  appName: 'EchoMind',
  projectId: process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID || '8a307044033b00609b62de6c0b4c81f0', // Public demo fallback ProjectId
  chains: [polygonAmoy],
  transports: {
    [polygonAmoy.id]: http(process.env.NEXT_PUBLIC_POLYGON_AMOY_RPC || 'https://rpc-amoy.polygon.technology')
  },
  ssr: true,
});
