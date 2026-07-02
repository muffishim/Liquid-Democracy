import { http, createConfig } from "wagmi";
import { defineChain } from "viem";
import { metaMask, injected } from "wagmi/connectors";

export const intuitionTestnet = defineChain({
  id: 13579,
  name: "Intuition Testnet",
  nativeCurrency: { name: "tTRUST", symbol: "tTRUST", decimals: 18 },
  rpcUrls: {
    default: {
      http: [import.meta.env.VITE_TESTNET_RPC ?? "https://testnet.rpc.intuition.systems"],
    },
  },
  blockExplorers: {
    default: { name: "Intuition Testnet Explorer", url: "https://testnet.explorer.intuition.systems" },
  },
  testnet: true,
});

export const wagmiConfig = createConfig({
  chains: [intuitionTestnet],
  connectors: [metaMask(), injected()],
  transports: { [intuitionTestnet.id]: http() },
});

// Contract addresses — fill in after deployment
export const CONTRACTS = {
  enforcer: (import.meta.env.VITE_ENFORCER_ADDRESS ?? "") as `0x${string}`,
  proposalManager: (import.meta.env.VITE_PROPOSAL_ADDRESS ?? "") as `0x${string}`,
  ethMultiVault: (import.meta.env.VITE_MULTIVAULT_ADDRESS ?? "0x2Ece8D4dEdcB9918A398528f3fa4688b1d2CAB91") as `0x${string}`,
};

// Demo atom IDs — fill in after seeding the Intuition knowledge graph
export const DEMO_ATOMS = {
  design:    BigInt(import.meta.env.VITE_ATOM_DESIGN    ?? "1"),
  branding:  BigInt(import.meta.env.VITE_ATOM_BRANDING  ?? "2"),
  ux:        BigInt(import.meta.env.VITE_ATOM_UX        ?? "3"),
  logo:      BigInt(import.meta.env.VITE_ATOM_LOGO      ?? "4"),
  predicate: BigInt(import.meta.env.VITE_ATOM_PREDICATE ?? "100"),
};
