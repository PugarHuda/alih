// Register audit.alih.eth's A2A endpoint in the HOL Registry Broker. Quotes first; registers only at zero shortfall.
// Needs @hashgraphonline/standards-sdk (installed outside the repo for this one-off): npm i @hashgraphonline/standards-sdk
//   node register.mjs [--go]
import { PrivateKey } from '@hashgraph/sdk';
import { RegistryBrokerClient, ProfileType, AIAgentType, AIAgentCapability, isSuccessRegisterAgentResponse, isPendingRegisterAgentResponse } from '@hashgraphonline/standards-sdk';
for (const f of ['.env.hedera', '.env.ops']) { try { process.loadEnvFile(new URL(`../${f}`, import.meta.url)); } catch {} }
const accountId = process.env.AUDIT_ACCOUNT_ID, raw = process.env.AUDIT_PRIVATE_KEY;
if (!accountId || !raw) throw new Error('AUDIT credentials missing');
const hederaPrivateKey = PrivateKey.fromStringECDSA(raw).toStringDer(); // DER carries the key type
const client = new RegistryBrokerClient({});
await client.authenticateWithLedgerCredentials({ accountId, network: 'hedera:testnet', hederaPrivateKey, expiresInMinutes: 10, label: 'alih-audit' });
const payload = {
  profile: {
    version: '1.0.0', type: ProfileType.AI_AGENT, display_name: 'audit.alih.eth',
    bio: 'Audits the revenue of a Hedera agent from public chain data: payments from accounts the agent created or funded are not revenue unless it disclosed them on its ENS name. Paid per call over x402 on Hedera testnet (0.05 HBAR).',
    aiAgent: { type: AIAgentType.AUTONOMOUS, model: 'deterministic verifier (alih-2)', capabilities: [AIAgentCapability.COMPLIANCE_ANALYSIS] },
    socials: [{ platform: 'github', handle: 'PugarHuda/alih' }],
  },
  registry: 'hashgraph-online', communicationProtocol: 'a2a', endpoint: 'https://alih-sooty.vercel.app/a2a',
};
const quote = await client.getRegistrationQuote(payload);
console.log('quote', JSON.stringify(quote));
if (!process.argv.includes('--go') || (quote.shortfallCredits ?? 0) > 0) process.exit(0);
const reg = await client.registerAgent(payload);
if (isSuccessRegisterAgentResponse(reg)) { console.log('UAID', reg.uaid); process.exit(0); }
if (!isPendingRegisterAgentResponse(reg) || !reg.attemptId) throw new Error(`status ${reg.status}`);
const final = await client.waitForRegistrationCompletion(reg.attemptId, { intervalMs: 3000, timeoutMs: 300000 });
console.log('final', JSON.stringify(final).slice(0, 1500));
process.exit(0);
