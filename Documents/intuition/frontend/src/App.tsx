import { useState } from "react";
import { WagmiProvider, useAccount, useConnect, useDisconnect } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { wagmiConfig, intuitionTestnet } from "./lib/config";
import { DomainGraph } from "./components/DomainGraph";
import { DelegationChain } from "./components/DelegationChain";
import { ProposalSubmit } from "./components/ProposalSubmit";

const queryClient = new QueryClient();

export default function App() {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <AppInner />
      </QueryClientProvider>
    </WagmiProvider>
  );
}

function AppInner() {
  const { address, isConnected } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const [tab, setTab] = useState<"graph" | "chain" | "propose">("graph");
  const [highlightedDomains, setHighlightedDomains] = useState<string[]>([]);

  return (
    <div style={appStyle}>
      <header style={headerStyle}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, color: "#cdd6f4" }}>
            ERC-7710 Liquid Democracy POC
          </h1>
          <p style={{ margin: "2px 0 0", fontSize: 12, color: "#6c7086" }}>
            Intuition Graph Domain Caveats · Chain {intuitionTestnet.id}
          </p>
        </div>
        <div>
          {isConnected ? (
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 12, color: "#a6adc8", fontFamily: "monospace" }}>
                {address?.slice(0, 6)}...{address?.slice(-4)}
              </span>
              <button onClick={() => disconnect()} style={smallBtnStyle}>Disconnect</button>
            </div>
          ) : (
            <button
              onClick={() => {
                const mm = connectors.find((c) => c.name === "MetaMask") ?? connectors[0];
                connect({ connector: mm });
              }}
              style={{ ...smallBtnStyle, background: "#6366f1" }}
            >
              Connect MetaMask
            </button>
          )}
        </div>
      </header>

      <div style={bannerStyle}>
        <strong>How this works:</strong> A voter delegates authority scoped to the{" "}
        <em>Design</em> domain (via ERC-7710). A sub-delegation narrows it further to{" "}
        <em>UX</em>. The <code>GraphDomainCaveatEnforcer</code> validates each proposal
        by traversing the Intuition knowledge graph — a <em>Branding</em> proposal passes
        under a <em>Design</em> delegation but a <em>Legal</em> proposal doesn't.
      </div>

      <div style={tabBarStyle}>
        {(["graph", "chain", "propose"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{ ...tabBtnStyle, ...(tab === t ? tabActiveBtnStyle : {}) }}
          >
            {t === "graph" ? "Domain Graph" : t === "chain" ? "Delegation Chain" : "Submit Proposal"}
          </button>
        ))}
      </div>

      <div style={panelStyle}>
        {tab === "graph" && (
          <section>
            <h2 style={sectionTitle}>Seeded Intuition Knowledge Graph</h2>
            <p style={sectionDesc}>
              These atoms and <em>is a sub-domain of</em> triples are seeded on Intuition
              testnet. The enforcer traverses this graph at validation time to determine
              whether a proposal's domain falls within a delegation's root scope.
            </p>
            <DomainGraph highlightedDomains={highlightedDomains} />
            <div style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
              {["design", "branding", "ux", "logo"].map((d) => (
                <button
                  key={d}
                  onClick={() =>
                    setHighlightedDomains((prev) =>
                      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
                    )
                  }
                  style={{
                    ...smallBtnStyle,
                    background: highlightedDomains.includes(d) ? "#6366f1" : "#313244",
                  }}
                >
                  {d}
                </button>
              ))}
              <button onClick={() => setHighlightedDomains([])} style={smallBtnStyle}>
                Clear
              </button>
            </div>
          </section>
        )}

        {tab === "chain" && (
          <section>
            <h2 style={sectionTitle}>Delegation Chain</h2>
            <DelegationChain onChainBuilt={(v, d, e) => console.log("Chain:", v, d, e)} />
          </section>
        )}

        {tab === "propose" && (
          <section>
            <h2 style={sectionTitle}>Submit Proposal</h2>
            <ProposalSubmit />
          </section>
        )}
      </div>

      <footer style={{ textAlign: "center", fontSize: 11, color: "#45475a", marginTop: 32 }}>
        Mission 10 · Intuition Box · ERC-7710 Liquid Democracy POC
      </footer>
    </div>
  );
}

const appStyle: React.CSSProperties = {
  minHeight: "100vh",
  background: "#1e1e2e",
  color: "#cdd6f4",
  fontFamily: "'Inter', system-ui, sans-serif",
  padding: "0 0 40px",
};

const headerStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "16px 24px",
  borderBottom: "1px solid #313244",
};

const bannerStyle: React.CSSProperties = {
  background: "#181825",
  borderLeft: "3px solid #6366f1",
  padding: "10px 24px",
  fontSize: 13,
  color: "#a6adc8",
  lineHeight: 1.6,
};

const tabBarStyle: React.CSSProperties = {
  display: "flex",
  gap: 4,
  padding: "12px 24px 0",
  borderBottom: "1px solid #313244",
};

const tabBtnStyle: React.CSSProperties = {
  background: "transparent",
  border: "none",
  borderBottom: "2px solid transparent",
  color: "#6c7086",
  padding: "6px 14px 8px",
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 500,
};

const tabActiveBtnStyle: React.CSSProperties = {
  color: "#cdd6f4",
  borderBottom: "2px solid #6366f1",
};

const panelStyle: React.CSSProperties = {
  padding: "20px 24px",
  maxWidth: 720,
};

const sectionTitle: React.CSSProperties = {
  fontSize: 16,
  fontWeight: 600,
  color: "#cdd6f4",
  margin: "0 0 6px",
};

const sectionDesc: React.CSSProperties = {
  fontSize: 13,
  color: "#a6adc8",
  lineHeight: 1.6,
  margin: "0 0 16px",
};

const smallBtnStyle: React.CSSProperties = {
  background: "#313244",
  color: "#cdd6f4",
  border: "none",
  borderRadius: 6,
  padding: "5px 12px",
  cursor: "pointer",
  fontSize: 12,
};
