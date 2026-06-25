import { encodeAbiParameters, encodeFunctionData, parseAbiParameters, keccak256 } from "viem";
import { DEMO_ATOMS, CONTRACTS } from "./config";

// -------------------------------------------------------------------------
// ERC-7710 types
// -------------------------------------------------------------------------

export interface Caveat {
  enforcer: `0x${string}`;
  terms: `0x${string}`;
  args: `0x${string}`;
}

export interface Delegation {
  delegate: `0x${string}`;
  delegator: `0x${string}`;
  /** bytes32: ROOT_AUTHORITY for fresh delegations */
  authority: `0x${string}`;
  caveats: Caveat[];
  salt: bigint;
  /** EIP-712 signature — filled in after signing */
  signature: `0x${string}`;
}

/** The root authority sentinel — a fresh delegation from an account's own authority */
export const ROOT_AUTHORITY =
  "0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff" as const;

// -------------------------------------------------------------------------
// Encoding helpers
// -------------------------------------------------------------------------

/**
 * Encodes the terms for GraphDomainCaveatEnforcer.
 *  rootDomainAtomId, maxDepth, subDomainPredicateId, intuitionVault, expiry
 */
export function encodeEnforcerTerms(
  rootDomainAtomId: bigint,
  maxDepth: number,
  subDomainPredicateId: bigint,
  intuitionVault: `0x${string}`,
  expiry: bigint = 0n,
): `0x${string}` {
  return encodeAbiParameters(
    parseAbiParameters("uint256, uint8, uint256, address, uint64"),
    [rootDomainAtomId, maxDepth, subDomainPredicateId, intuitionVault, expiry],
  ) as `0x${string}`;
}

/**
 * Encodes the args (traversal path) for GraphDomainCaveatEnforcer.
 */
export function encodeEnforcerArgs(path: bigint[]): `0x${string}` {
  return encodeAbiParameters(parseAbiParameters("uint256[]"), [path]) as `0x${string}`;
}

/**
 * Encodes executionCalldata for MockProposalManager.submit(domainAtomId, text)
 */
export function encodeSubmitCalldata(domainAtomId: bigint, text: string): `0x${string}` {
  return encodeFunctionData({
    abi: [
      {
        type: "function",
        name: "submit",
        inputs: [
          { name: "domainAtomId", type: "uint256" },
          { name: "text", type: "string" },
        ],
        outputs: [{ type: "uint256" }],
        stateMutability: "nonpayable",
      },
    ],
    functionName: "submit",
    args: [domainAtomId, text],
  });
}

// -------------------------------------------------------------------------
// Demo delegation chain
// -------------------------------------------------------------------------

export interface DemoChain {
  voter: `0x${string}`;
  delegate: `0x${string}`;
  executor: `0x${string}`;
  /** voter → delegate delegation (root: design) */
  voterToDelegate: Delegation;
  /** delegate → executor delegation (narrowed: UX only) */
  delegateToExecutor: Delegation;
}

export function buildDemoDelegations(
  voter: `0x${string}`,
  delegate: `0x${string}`,
  executor: `0x${string}`,
): DemoChain {
  const designTerms = encodeEnforcerTerms(
    DEMO_ATOMS.design,
    3,
    DEMO_ATOMS.predicate,
    CONTRACTS.ethMultiVault,
  );

  const uxTerms = encodeEnforcerTerms(
    DEMO_ATOMS.ux,
    2,
    DEMO_ATOMS.predicate,
    CONTRACTS.ethMultiVault,
  );

  const voterToDelegate: Delegation = {
    delegate,
    delegator: voter,
    authority: ROOT_AUTHORITY,
    caveats: [
      { enforcer: CONTRACTS.enforcer, terms: designTerms, args: "0x" },
    ],
    salt: 0n,
    signature: "0x",
  };

  // The delegate → executor delegation's authority is the hash of voterToDelegate
  const parentHash = hashDelegation(voterToDelegate);

  const delegateToExecutor: Delegation = {
    delegate: executor,
    delegator: delegate,
    authority: parentHash,
    caveats: [
      { enforcer: CONTRACTS.enforcer, terms: uxTerms, args: "0x" },
    ],
    salt: 0n,
    signature: "0x",
  };

  return { voter, delegate, executor, voterToDelegate, delegateToExecutor };
}

/**
 * Minimal keccak256 hash of a delegation (for chaining authority).
 * A production implementation would use EIP-712 typed data.
 */
function hashDelegation(d: Delegation): `0x${string}` {
  const encoded = encodeAbiParameters(
    parseAbiParameters("address, address, bytes32, uint256"),
    [d.delegate, d.delegator, d.authority as `0x${string}`, d.salt],
  );
  return keccak256(encoded);
}

// -------------------------------------------------------------------------
// Domain graph for visualization
// -------------------------------------------------------------------------

export interface DomainNode {
  id: string;
  atomId: bigint;
  label: string;
}

export interface DomainEdge {
  source: string;
  target: string;
  label: string;
}

export const DEMO_DOMAIN_GRAPH: { nodes: DomainNode[]; edges: DomainEdge[] } = {
  nodes: [
    { id: "design",   atomId: DEMO_ATOMS.design,   label: "Design" },
    { id: "branding", atomId: DEMO_ATOMS.branding, label: "Branding" },
    { id: "ux",       atomId: DEMO_ATOMS.ux,       label: "UX" },
    { id: "logo",     atomId: DEMO_ATOMS.logo,     label: "Logo" },
  ],
  edges: [
    { source: "branding", target: "design",   label: "is a sub-domain of" },
    { source: "ux",       target: "design",   label: "is a sub-domain of" },
    { source: "logo",     target: "branding", label: "is a sub-domain of" },
  ],
};
