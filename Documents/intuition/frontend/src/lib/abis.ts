export const ENFORCER_ABI = [
  {
    type: "function",
    name: "beforeHook",
    stateMutability: "view",
    inputs: [
      { name: "_terms", type: "bytes" },
      { name: "_args", type: "bytes" },
      { name: "_mode", type: "bytes32" },
      { name: "_executionCalldata", type: "bytes" },
      { name: "_delegationHash", type: "bytes32" },
      { name: "_delegator", type: "address" },
      { name: "_redeemer", type: "address" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "checkAuthority",
    stateMutability: "view",
    inputs: [
      { name: "_terms", type: "bytes" },
      { name: "_args", type: "bytes" },
      { name: "_executionCalldata", type: "bytes" },
    ],
    outputs: [
      { name: "valid", type: "bool" },
      { name: "reason", type: "string" },
    ],
  },
  {
    type: "function",
    name: "encodeTerms",
    stateMutability: "pure",
    inputs: [
      { name: "rootDomainAtomId", type: "uint256" },
      { name: "maxDepth", type: "uint8" },
      { name: "subDomainPredicateId", type: "uint256" },
      { name: "intuitionVault", type: "address" },
      { name: "expiry", type: "uint64" },
    ],
    outputs: [{ type: "bytes" }],
  },
  {
    type: "function",
    name: "encodeArgs",
    stateMutability: "pure",
    inputs: [{ name: "path", type: "uint256[]" }],
    outputs: [{ type: "bytes" }],
  },
] as const;

export const PROPOSAL_ABI = [
  {
    type: "function",
    name: "submit",
    stateMutability: "nonpayable",
    inputs: [
      { name: "domainAtomId", type: "uint256" },
      { name: "text", type: "string" },
    ],
    outputs: [{ name: "proposalId", type: "uint256" }],
  },
  {
    type: "function",
    name: "getProposal",
    stateMutability: "view",
    inputs: [{ name: "proposalId", type: "uint256" }],
    outputs: [
      {
        type: "tuple",
        components: [
          { name: "id", type: "uint256" },
          { name: "domainAtomId", type: "uint256" },
          { name: "submitter", type: "address" },
          { name: "text", type: "string" },
          { name: "timestamp", type: "uint256" },
        ],
      },
    ],
  },
  {
    type: "function",
    name: "proposalCount",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "event",
    name: "ProposalSubmitted",
    inputs: [
      { name: "proposalId", type: "uint256", indexed: true },
      { name: "domainAtomId", type: "uint256", indexed: true },
      { name: "submitter", type: "address", indexed: true },
      { name: "text", type: "string" },
    ],
  },
] as const;
