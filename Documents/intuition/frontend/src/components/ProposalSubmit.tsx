import { useState } from "react";
import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { encodeEnforcerArgs, encodeEnforcerTerms, encodeSubmitCalldata } from "../lib/delegation";
import { DEMO_ATOMS, CONTRACTS } from "../lib/config";
import { ENFORCER_ABI, PROPOSAL_ABI } from "../lib/abis";

const DOMAIN_OPTIONS = [
  { label: "Design", value: "design", atomId: DEMO_ATOMS.design, path: [DEMO_ATOMS.design] },
  { label: "Branding (child of Design)", value: "branding", atomId: DEMO_ATOMS.branding, path: [DEMO_ATOMS.branding, DEMO_ATOMS.design] },
  { label: "UX (child of Design)", value: "ux", atomId: DEMO_ATOMS.ux, path: [DEMO_ATOMS.ux, DEMO_ATOMS.design] },
  { label: "Logo (child of Branding)", value: "logo", atomId: DEMO_ATOMS.logo, path: [DEMO_ATOMS.logo, DEMO_ATOMS.branding, DEMO_ATOMS.design] },
  { label: "Legal (NOT in Design scope)", value: "legal", atomId: 999n, path: [999n, DEMO_ATOMS.design] },
];

export function ProposalSubmit() {
  const [selectedDomain, setSelectedDomain] = useState(DOMAIN_OPTIONS[0]);
  const [proposalText, setProposalText] = useState("Redesign the landing page header");
  const [rootDomain, setRootDomain] = useState<"design" | "ux">("design");

  const rootAtomId = rootDomain === "design" ? DEMO_ATOMS.design : DEMO_ATOMS.ux;
  const terms = encodeEnforcerTerms(rootAtomId, 3, DEMO_ATOMS.predicate, CONTRACTS.ethMultiVault);
  const args = encodeEnforcerArgs(selectedDomain.path);
  const execCalldata = encodeSubmitCalldata(selectedDomain.atomId, proposalText);

  // Simulate enforcement check
  const { data: authorityCheck, isLoading: checking } = useReadContract({
    address: CONTRACTS.enforcer,
    abi: ENFORCER_ABI,
    functionName: "checkAuthority",
    args: [terms, args, execCalldata],
    query: { enabled: !!CONTRACTS.enforcer },
  });

  const isValid = authorityCheck?.[0] ?? null;
  const reason = authorityCheck?.[1] ?? "";

  // Write proposal
  const { writeContract, data: txHash, isPending } = useWriteContract();
  const { isLoading: confirming, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  function submitProposal() {
    writeContract({
      address: CONTRACTS.proposalManager,
      abi: PROPOSAL_ABI,
      functionName: "submit",
      args: [selectedDomain.atomId, proposalText],
    });
  }

  return (
    <div>
      <p style={{ color: "#a6adc8", fontSize: 13, marginBottom: 12 }}>
        Select a domain scope and proposal domain to test the enforcer. The enforcer validates
        the traversal path against the seeded Intuition knowledge graph.
      </p>

      <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
        <label style={labelStyle}>
          Delegation root scope
          <select
            value={rootDomain}
            onChange={(e) => setRootDomain(e.target.value as "design" | "ux")}
            style={inputStyle}
          >
            <option value="design">Design (covers branding, UX, logo)</option>
            <option value="ux">UX only (narrowed)</option>
          </select>
        </label>

        <label style={labelStyle}>
          Proposal domain
          <select
            value={selectedDomain.value}
            onChange={(e) =>
              setSelectedDomain(DOMAIN_OPTIONS.find((o) => o.value === e.target.value)!)
            }
            style={inputStyle}
          >
            {DOMAIN_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        <label style={labelStyle}>
          Proposal text
          <input
            value={proposalText}
            onChange={(e) => setProposalText(e.target.value)}
            style={inputStyle}
          />
        </label>
      </div>

      {/* Enforcement result badge */}
      <div style={{ marginBottom: 16 }}>
        {CONTRACTS.enforcer ? (
          checking ? (
            <Badge color="#313244" text="Checking authority..." />
          ) : isValid === true ? (
            <Badge color="#1e3a2b" textColor="#a6e3a1" text="✓ Authority valid — proposal is in scope" />
          ) : isValid === false ? (
            <Badge color="#3a1e1e" textColor="#f38ba8" text={`✗ Authority rejected${reason ? `: ${reason}` : ""}`} />
          ) : (
            <Badge color="#313244" text="Connect wallet to check authority" />
          )
        ) : (
          <Badge
            color="#2a2a3a"
            textColor="#cba6f7"
            text="⚠ Enforcer not deployed — showing UI structure only"
          />
        )}
      </div>

      {/* Traversal path display */}
      <div style={{ background: "#181825", borderRadius: 8, padding: 12, marginBottom: 16 }}>
        <p style={{ fontSize: 12, color: "#6c7086", margin: "0 0 6px" }}>Traversal path (args)</p>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          {selectedDomain.path.map((atomId, i) => (
            <span key={i} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span
                style={{
                  background: "#313244",
                  borderRadius: 6,
                  padding: "2px 8px",
                  fontSize: 12,
                  color: atomId === rootAtomId ? "#a5b4fc" : "#cdd6f4",
                  fontWeight: atomId === rootAtomId ? 700 : 400,
                }}
              >
                {DOMAIN_OPTIONS.find((o) => o.atomId === atomId)?.label ?? `Atom #${atomId}`}
              </span>
              {i < selectedDomain.path.length - 1 && (
                <span style={{ color: "#6366f1", fontSize: 11 }}>→</span>
              )}
            </span>
          ))}
        </div>
      </div>

      <button
        onClick={submitProposal}
        disabled={isPending || confirming || !CONTRACTS.proposalManager}
        style={{
          ...btnStyle,
          opacity: isPending || confirming || !CONTRACTS.proposalManager ? 0.5 : 1,
        }}
      >
        {isPending ? "Waiting for wallet..." : confirming ? "Confirming..." : "Submit proposal"}
      </button>

      {isSuccess && (
        <p style={{ color: "#a6e3a1", fontSize: 13, marginTop: 10 }}>
          ✓ Proposal submitted onchain (tx: {txHash?.slice(0, 10)}...)
        </p>
      )}
    </div>
  );
}

function Badge({
  color,
  textColor = "#cdd6f4",
  text,
}: {
  color: string;
  textColor?: string;
  text: string;
}) {
  return (
    <div
      style={{
        background: color,
        borderRadius: 8,
        padding: "8px 14px",
        fontSize: 13,
        color: textColor,
      }}
    >
      {text}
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
