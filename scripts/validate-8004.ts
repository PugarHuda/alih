// ERC-8004 Validation Registry on Hedera testnet: each business asks audit.alih.eth to validate its revenue
// claim, and the auditor answers with the audited share (0-100) and the verdict hash the reviewers signed.
// Same verdicts as the reputation feedback (deployments/hedera-testnet.json erc8004Feedback). Idempotent.
//   node scripts/validate-8004.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { parseAbi, keccak256, toBytes, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { send, read, pk } from '../agents/shared/alih.ts';
import { dataUri } from '../agents/shared/erc8004.ts';

export const VALIDATION = '0x8004Cb1BF31DAf7788923b405b754f57acEB4272' as Hex; // 0.0.7919999, identity registry 0x8004A818…
const abi = parseAbi([
  'function validationRequest(address validatorAddress, uint256 agentId, string requestURI, bytes32 requestHash)',
  'function validationResponse(bytes32 requestHash, uint8 response, string responseURI, bytes32 responseHash, string tag)',
  'function getValidationStatus(bytes32 requestHash) view returns (address validatorAddress, uint256 agentId, uint8 response, bytes32 responseHash, string tag, uint256 lastUpdate)',
]);
const FILE = new URL('../deployments/hedera-testnet.json', import.meta.url);
const D = JSON.parse(readFileSync(FILE, 'utf8'));
D.erc8004Validation ??= { registry: VALIDATION, id: '0.0.7919999', rows: {} };
const save = () => writeFileSync(FILE, JSON.stringify(D, null, 2) + '\n');
const validator = privateKeyToAccount(pk('AUDIT')).address;

for (const f of D.erc8004Feedback as any[]) {
  const row = (D.erc8004Validation.rows[f.biz] ??= {});
  const requestURI = dataUri({ name: `${f.biz}.alih.eth`, agentId: f.agentId, ask: 'validate claimed x402 revenue against alih (mirror-node creator and funding evidence)', reputationFeedback: f.tx });
  const requestHash = keccak256(toBytes(requestURI));
  row.requestHash = requestHash; save();
  if (!row.requestTx) { row.requestTx = (await send(f.biz.toUpperCase(), VALIDATION, abi, 'validationRequest', [validator, BigInt(f.agentId), requestURI, requestHash])).hash; save(); }
  if (!row.responseTx) {
    const response = Math.round(f.auditedBps / 100);
    const responseURI = `https://alih-sooty.vercel.app/audit/try?biz=${f.biz}`;
    row.responseTx = (await send('AUDIT', VALIDATION, abi, 'validationResponse', [requestHash, response, responseURI, f.verdictHash, 'alih.audit'])).hash;
    row.response = response; save();
  }
  const st = await read(VALIDATION, abi, 'getValidationStatus', [requestHash]);
  console.log(f.biz, f.agentId, 'response', st[2], 'hash', st[3], row);
}
process.exit(0);
