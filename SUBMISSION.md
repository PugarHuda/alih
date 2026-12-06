# Submission (ETHGlobal Agentic Markets)

- **Project name:** alih
- **Short description (≤100 chars):** Auditable agent revenue, with a bond on the line, so agent businesses can change hands.
- **Live demo:** https://alih-sooty.vercel.app
- **Repo:** https://github.com/PugarHuda/alih
- **Prizes:** Hedera (Most Profitable Agent; Smartest DeFi Agent) · ENS (Best Integration of AI Agents with ENSv2) · ParticleCS (Best Governed Agentic App with Bloxchain)

## Description

AI agents now run small businesses: they sell data or services per call over x402 and get paid in crypto. Their revenue is the obvious thing to price them on, and the easiest thing to fake: an agent can pay itself from wallets it created.

alih audits that revenue from public chain data before a business changes hands. On Hedera, the verifier walks the mirror node: who created each paying account (any number of hops, explicit or auto-created) and who funded it. Payments from related accounts are not revenue unless the business disclosed those accounts on its ENS name (ENSIP-28, with each account's signed consent). The seller posts a USDC bond. A proven overclaim slashes it to the auditor, refunds the buyer, and cancels the sale that Hedera itself was scheduled to settle (HIP-1215). A clean sale settles with no keeper.

The business *is* its ENS name on ENSv2 Sepolia: payment address (ENSIP-31, read on every x402 call), disclosed accounts (ENSIP-28), ERC-8004 identity on Hedera (ENSIP-25), and endpoint (ENSIP-26), which the agent edits with its own key through EAC. Who may change the disclosure list is a Bloxchain account owned by a human: the agent can add accounts at once, but removing one (which would raise revenue) needs the owner after a one-day time lock. After a sale, a 2-of-3 reviewer quorum moves the name to the buyer's Bloxchain account and clears the seller's disclosures, and the very next payment goes to the buyer.

A second market, AlihMarket2, pays the seller for revenue that keeps coming: the bond must cover a share of the price, part of the price is held back, and two reviewers sign the outside revenue the verifier finds over an earn-out; the holdback is released pro rata, or back to the buyer. Every verdict is also an EAS attestation on Sepolia addressed to the business's controller and an ERC-8004 validation on Hedera, and anyone can re-run it in a browser at /verify: the page runs the verifier's own source against the mirror node and checks the hash the reviewers signed.

In the demo, `ramai.alih.eth` claimed 3 HBAR from 30 payments; 0.3 HBAR was real. Its bond was slashed and its name pruned. `kopi.alih.eth` passed and was sold to the buyer agent, which priced it on audited revenue, swapped on SaucerSwap within code-enforced limits, and needed its human's co-signature for a bid over its cap.

## How it's made

- **Hedera:** x402 via Blocky402 (`@x402/express`, `@x402/hedera`), payTo resolved from ENS on each request; the brief buys two inputs from other teams' agents over x402 (`oracle7.lien.eth` volatility, Spread cross-venue divergence), and `audit.alih.eth` sells the verifier itself (`/audit/v1/pnl`) in the bazaar; Hedera Agent Kit 4.2 custom tools with an `AbstractPolicy` (caps, payTo must match ENS, seller must hold the name) and `HcsAuditTrailHook`; HCS ledger and decision topics; SaucerSwap V2 swaps with a TWAP-based minimum (the plugin's swap tool sends `amountOutMinimum: 0`, so we call the router ourselves); a listing lock (the buyer passes if the seller edits its ENS disclosures or payTo after listing); a second opinion bought from another team's LLM over x402 that may veto or lower a bid, never raise it; a native 2-of-2 KeyList vault where the agent can only `ScheduleCreate` and the human `ScheduleSign`s; AlihCourt and AlihMarket in Solidity with HIP-1215 `scheduleCall` settlement, and AlihCourt2/AlihMarket2 for the earn-out (one `scheduleCall` per transaction, and scheduled five seconds late because a scheduled call sees its block's start time); ERC-8004 identities and audit results as reputation feedback; the auditor also speaks A2A (agent card plus a paid JSON-RPC `message/send` at `/a2a`) and is registered in the HOL Registry Broker.
- **Verifier:** TypeScript over the mirror node. Evidence E1 (creator chain) and E2 (funding share), fixpoint, fail-closed, canonical JSON verdict with a hash the reviewers re-derive before signing. Recorded fixtures replay byte for byte in tests.
- **ENSv2 (Sepolia):** `alih.eth` with its own UserRegistry; AlihRegistry holds each subname, deploys one PermissionedResolver per business (so EAC rights are per name), checks ENSIP-28 EIP-712 consents on chain, and applies quorum-signed transfers and prunes. Reads go through UniversalResolverV2 and are pinned to the expected resolver.
- **Bloxchain:** BasicAccount per business via BasicFactory (`createx-v1.1.0`); guard batch registers AlihRegistry's functions, role batch adds an OPERATOR role for the agent key. A localhost owner console lets the human mint and sign batches in Rabby. The full time-lock path ran on chain: the agent requested a removal, the owner's early approve reverted with `BeforeReleaseTime`, and after the one-day lock the owner approved it from Rabby (request COMPLETED). The ops broadcaster reviews every agent meta-tx before submitting and refuses anything but `addDisclosure`. Rehearsed end to end on an anvil fork first.
- **Hacky bits:** Sepolia's Glamsterdam repricing made a BasicAccount mint cost ~76.5M gas (docs say 16.7M) and our registry deploy ~17M, so every Sepolia limit is estimated through an RPC that allows high caps. Pyth Hermes became paid, so prices come from the Hedera network exchange rate and the SaucerSwap pool TWAP. The dashboard and x402 server are one Express app on Vercel, with `waitUntil` keeping the HCS ledger write alive after the response.

## Bloxchain feedback

Notes in `FEEDBACK-bloxchain.md`. The Bloxchain Builder Feedback form was completed on 6 Dec 2026.
