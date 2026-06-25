# ERC-7710 Liquid Democracy POC — Writeup

**Mission 10 · Intuition Box**

---

## What this builds

A proof-of-concept of a 3-level ERC-7710 delegation chain where voting authority is scoped by domain using a **Graph Domain Caveat Enforcer** backed by the Intuition knowledge graph.

The three-level chain:
1. **Voter** delegates to **Delegate** with authority scoped to the *Design* domain
2. **Delegate** sub-delegates to **Executor** narrowed to the *UX* domain
3. When **Executor** submits a proposal, the enforcer validates it against the domain graph in Intuition — a *Branding* proposal passes a *Design* delegation, a *Legal* proposal doesn't

---

## Design decisions

### 1. Traversal approach: caller-supplied path with onchain hop verification

The enforcer does NOT do open-ended graph traversal onchain. Instead:

- The **redeemer** supplies a traversal path in `args` at redemption time: `[proposalDomain, …, rootDomain]`
- The enforcer verifies each hop by calling `triplesByHash(tripleHashFromAtoms(child, predicate, parent))` on the Intuition EthMultiVault

**Why not open-ended onchain traversal?**

Open traversal would require the enforcer to iterate over unknown edges, which has unbounded gas cost. Supplying a path shifts the work offchain (cheap) while keeping the verification onchain (trusted).

**Why not a Merkle proof?**

A Merkle proof would require a trusted oracle to commit graph state periodically, introducing a trust assumption and deployment complexity. For a POC, path-based verification is simpler and still fully onchain.

**Gas cost note:** Each hop costs ~2 external `staticcall`s to the Intuition contract. At `maxDepth = 3`, this is 6 external calls per redemption — cheap enough for a governance use case.

### 2. `terms` vs `args` split

Per ERC-7710 semantics:
- `terms` are fixed at delegation time (by the delegator): root domain, max depth, predicate atom ID, vault address, expiry
- `args` are supplied at redemption time (by the redeemer): the traversal path

This means the delegator locks in the scope but the redeemer proves how the proposal domain reaches that scope.

### 3. Execution calldata assumption

The enforcer reads `proposalDomainAtomId` as the first ABI-encoded `uint256` after the 4-byte function selector. This tightly couples the enforcer to `MockProposalManager.submit(uint256, string)`. In production, a more general pattern (e.g., a separate registry mapping function selectors to domain extraction logic) would decouple this.

### 4. Expiry via terms

Rather than using a separate expiry enforcer, expiry is embedded in `terms`. This is simpler for the POC. Production implementations should use the official `TimestampEnforcer` from the MetaMask Delegation Toolkit for composability with other enforcers.

### 5. Sub-delegation authority chaining

Delegation B's `authority` field is set to `keccak256(abi.encode(delegate, delegator, authority, salt))` of Delegation A — a simplified hash. The real MetaMask Delegation Framework uses EIP-712 typed data hashing with the full `Delegation` struct. The POC uses the simplified hash for demonstration; a production integration must use the framework's canonical hash.

---

## Known limitations and what would need to change for production

| Limitation | Production fix |
|------------|----------------|
| Path proves ancestry from a static graph state — attacker can add a malicious edge after delegation | Snapshot the relevant subgraph hash at delegation time; enforcer recomputes and compares (Mission 11 approach) |
| Domain extracted from calldata at fixed offset [4:36] | Per-operation extraction logic or a separate domain resolver contract |
| Simplified EIP-712 hash for delegation chaining | Use MetaMask Delegation Framework's `DelegationManager.getDelegationHash()` |
| Expiry in terms — not composable | Use `TimestampEnforcer` from MetaMask Delegation Toolkit |
| MockProposalManager has no access control | Real governor contract with proper quorum/voting logic |
| Smart Account Kit contract addresses not hardcoded | Coordinate with Intuition team for deployed addresses on chain 13579 |

---

## Open questions (from mission brief)

1. **Canonical Intuition read interface for onchain graph reads**: The POC uses `triplesByHash` + `tripleHashFromAtoms` on `EthMultiVault`. These are confirmed in the contract source. Coordinate with the team on exact testnet deployment address.

2. **`is a sub-domain of` predicate atom**: The POC seeds its own predicate atom. If a canonical one exists on the live Intuition graph, reuse that atom ID via the `VITE_ATOM_PREDICATE` env var.

3. **Proposal domain declaration**: The POC embeds `domainAtomId` as the first argument of `MockProposalManager.submit()`. A production approach might use a domain registry or a standardized calldata layout.

---

## Running locally

### Contracts

```bash
cd contracts
export PATH="$PATH:~/.foundry/bin"
forge test -v                        # run all 15 tests
forge build                          # compile

# Deploy to Intuition testnet (set env vars first)
cp .env.example .env  # fill in PRIVATE_KEY, INTUITION_TESTNET_RPC
forge script script/Deploy.s.sol --rpc-url $INTUITION_TESTNET_RPC --private-key $PRIVATE_KEY --broadcast
```

### Frontend

```bash
cd frontend
cp .env.example .env  # fill in deployed addresses and atom IDs
npm install
npm run dev           # localhost:5173
```

---

## File structure

```
contracts/
  src/
    interfaces/
      ICaveatEnforcer.sol    — ERC-7710 interface
      IEthMultiVault.sol     — Intuition read interface
    GraphDomainCaveatEnforcer.sol
    MockProposalManager.sol
  test/
    GraphDomainCaveatEnforcer.t.sol  — 15 unit tests
  script/
    Deploy.s.sol

frontend/
  src/
    lib/
      config.ts       — wagmi config, chain, env vars
      abis.ts         — contract ABI fragments
      delegation.ts   — ERC-7710 struct encoding helpers
    components/
      DomainGraph.tsx      — D3 force graph of seeded domains
      DelegationChain.tsx  — Build and inspect the 3-account chain
      ProposalSubmit.tsx   — Submit proposals, see enforcer pass/fail

WRITEUP.md
```
