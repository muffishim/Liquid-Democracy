# Mission 10: ERC-7710 Liquid Democracy POC — Graph Domain Caveats

A proof-of-concept ERC-7710 delegation chain where voting authority is scoped by domain using a caveat enforcer backed by the Intuition knowledge graph.

## How it works

A voter delegates authority scoped to the **Design** domain. A delegate sub-delegates to an executor narrowed to **UX**. When the executor submits a proposal, the `GraphDomainCaveatEnforcer` validates it by traversing the Intuition knowledge graph onchain — a *Branding* proposal passes a *Design* delegation, a *Legal* proposal doesn't.

```
Voter ──[Design scope]──▶ Delegate ──[UX scope]──▶ Executor
                                                        │
                                              submit(domainAtomId)
                                                        │
                                              GraphDomainCaveatEnforcer
                                              verifies path in Intuition graph
```

## Structure

```
contracts/
  src/
    GraphDomainCaveatEnforcer.sol   — ERC-7710 caveat enforcer
    MockProposalManager.sol         — mock governance target
    interfaces/
      ICaveatEnforcer.sol
      IEthMultiVault.sol
  test/
    GraphDomainCaveatEnforcer.t.sol — 15 unit tests
  script/
    Deploy.s.sol

frontend/                           — React + viem + D3 demo UI
WRITEUP.md                          — design decisions & known limitations
```

## Running

### Contracts

```bash
cd contracts
forge test -v        # 15 tests, all passing
forge build
```

### Deploy to Intuition testnet (chain 13579)

```bash
cp contracts/.env.example contracts/.env   # add PRIVATE_KEY
forge script contracts/script/Deploy.s.sol \
  --rpc-url https://testnet.rpc.intuition.systems \
  --private-key $PRIVATE_KEY \
  --broadcast
```

### Frontend

```bash
cd frontend
cp .env.example .env    # fill in deployed addresses + atom IDs
npm install
npm run dev             # http://localhost:5173
```

## Networks

| Network | Chain ID | MultiVault |
|---------|----------|------------|
| Intuition Testnet | 13579 | `0x2Ece8D4dEdcB9918A398528f3fa4688b1d2CAB91` |
| Intuition Mainnet | 1155 | `0x6E35cF57A41fA15eA0EaE9C33e751b01A784Fe7e` |

## Related

- [Mission 10 issue](https://github.com/intuition-box/Liquid-Democracy/issues/1)
- [ERC-7710 spec](https://eips.ethereum.org/EIPS/eip-7710)
- [Intuition docs](https://docs.intuition.systems)
