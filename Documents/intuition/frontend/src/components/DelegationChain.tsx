import { useState } from "react";
import { useAccount } from "wagmi";
import { buildDemoDelegations, type Delegation } from "../lib/delegation";

interface Props {
  onChainBuilt: (voter: string, delegate: string, executor: string) => void;
}

export function DelegationChain({ onChainBuilt }: Props) {
  const { address } = useAccount();
  const [voter, setVoter] = useState("");
  const [delegate, setDelegate] = useState("");
  const [executor, setExecutor] = useState("");
  const [chain, setChain] = useState<ReturnType<typeof buildDemoDelegations> | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  function build() {
    const v = (voter || address || "0x0000000000000000000000000000000000000001") as `0x${string}`;
    const d = (delegate || "0x0000000000000000000000000000000000000002") as `0x${string}`;
    const e = (executor || "0x0000000000000000000000000000000000000003") as `0x${string}`;
    const built = buildDemoDelegations(v, d, e);
    setChain(built);
    onChainBuilt(v, d, e);
  }

  return (
    <div>
      <p style={{ color: "#a6adc8", fontSize: 13, marginBottom: 12 }}>
        Define three accounts for the demo delegation chain. Leave blank to use example addresses.
      </p>
      <div style={{ display: "grid", gap: 8, marginBottom: 12 }}>
        <label style={labelStyle}>
          Voter (delegator)
          <input
            placeholder={address ?? "0x...voter"}
            value={voter}
            onChange={(e) => setVoter(e.target.value)}
            style={inputStyle}
          />
        </label>
        <label style={labelStyle}>
          Delegate (receives authority from voter)
          <input
            placeholder="0x...delegate"
            value={delegate}
            onChange={(e) => setDelegate(e.target.value)}
            style={inputStyle}
          />
        </label>
        <label style={labelStyle}>
          Executor (sub-delegate from delegate, narrowed to UX)
          <input
            placeholder="0x...executor"
            value={executor}
            onChange={(e) => setExecutor(e.target.value)}
            style={inputStyle}
          />
        </label>
      </div>

      <button onClick={build} style={btnStyle}>Build delegation chain</button>

      {chain && (
        <div style={{ marginTop: 16 }}>
          <DelegationCard
            label="Delegation A — Voter → Delegate (scope: Design)"
            delegation={chain.voterToDelegate}
            expanded={expanded === "A"}
            onToggle={() => setExpanded(expanded === "A" ? null : "A")}
          />
          <DelegationCard
            label="Delegation B — Delegate → Executor (scope: UX, sub-delegated)"
            delegation={chain.delegateToExecutor}
            expanded={expanded === "B"}
            onToggle={() => setExpanded(expanded === "B" ? null : "B")}
          />
          <p style={{ fontSize: 12, color: "#6c7086", marginTop: 8 }}>
            Note: <code>signature</code> fields are placeholder — real signing uses EIP-712 typed
            data with your wallet.
          </p>
        </div>
      )}
    </div>
  );
}

function DelegationCard({
  label,
  delegation,
  expanded,
  onToggle,
}: {
  label: string;
  delegation: Delegation;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <div style={cardStyle}>
      <button
        onClick={onToggle}
        style={{ all: "unset", cursor: "pointer", display: "flex", justifyContent: "space-between", width: "100%" }}
      >
        <span style={{ color: "#cdd6f4", fontSize: 13, fontWeight: 600 }}>{label}</span>
        <span style={{ color: "#6c7086" }}>{expanded ? "▲" : "▼"}</span>
      </button>
      {expanded && (
        <pre
          style={{
            marginTop: 8,
            fontSize: 11,
            color: "#a6adc8",
            whiteSpace: "pre-wrap",
            wordBreak: "break-all",
            background: "#181825",
            borderRadius: 6,
            padding: 8,
            maxHeight: 220,
            overflow: "auto",
          }}
        >
          {JSON.stringify(
            {
              ...delegation,
              salt: delegation.salt.toString(),
              caveats: delegation.caveats.map((c) => ({ ...c })),
            },
            null,
            2,
          )}
        </pre>
      )}
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 4,
  fontSize: 12,
  color: "#a6adc8",
};

const inputStyle: React.CSSProperties = {
  background: "#181825",
  border: "1px solid #313244",
  borderRadius: 6,
  color: "#cdd6f4",
  padding: "6px 10px",
  fontSize: 12,
  fontFamily: "monospace",
};

const btnStyle: React.CSSProperties = {
  background: "#6366f1",
  color: "#fff",
  border: "none",
  borderRadius: 8,
  padding: "8px 18px",
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 600,
};

const cardStyle: React.CSSProperties = {
  background: "#181825",
  border: "1px solid #313244",
  borderRadius: 8,
  padding: 12,
  marginBottom: 8,
};
