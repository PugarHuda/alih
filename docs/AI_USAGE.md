# AI usage

The idea, the mechanism (disclosure list + bond + audit + sale on audited revenue) and every design
decision in `PLAN.md` are the builder's. `PLAN.md`, `ANALISA.md` and `RESOURCES.md` were written
before the event with AI help for research (competitor checks, sponsor docs, live chain checks) and
are committed unchanged as planning artifacts.

Code was written with Claude Code (Claude Opus 5.5) working from `PLAN.md`, in small commits:

| Part | AI-assisted | Notes |
|---|---|---|
| `verifier/` | yes | E1/E2 rules from PLAN §4 (SPIKE-2). Hardened after automated security review (multi-payer, creation funders, fixpoint, fail-closed on hop limit, min(debit, received) credit) |
| `contracts/src/hedera/` | yes | AlihCourt, AlihMarket, Quorum; Foundry tests with an HSS stand-in; real HIP-1215 behaviour proven in SPIKE-5 |
| `agents/` | yes | x402 server/client adapted from the builder's earlier project Batas (ETHOnline 2026): facilitator setup, `wrapFetchWithPayment`, mirror retry pattern. Not copied wholesale |
| `agents/shared/kit.ts` | yes | Hedera Agent Kit 4.2 custom tools + AbstractPolicy + HcsAuditTrailHook |

Changes from the plan made during the build, and why:
- Pyth Hermes needs a paid key since 26 Aug 2026 (401 on every call). The brief and all pricing use
  keyless Hedera sources instead: the network exchange rate (mirror node), SaucerSwap prices, and the
  SaucerSwap V2 pool TWAP (`observe`) as the manipulation-resistant reference.
- A HIP-1215 scheduled call is paid by the scheduling contract, so AlihMarket holds HBAR (SPIKE-5).
- The human co-signer step is performed by the human: the agent can only propose the schedule.
