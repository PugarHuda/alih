// ERC-8004 on Hedera testnet (chain 296): agent identities, and audit results as reputation feedback.
import { parseAbi, keccak256, toBytes, type Hex } from 'viem';
import { send } from './alih.ts';

export const IDENTITY = '0x8004A818BFB912233c491871b3d84c89A494BD9e' as Hex;
export const REPUTATION = '0x8004B663056A597Dffe9eCcC1965A193B7388713' as Hex;
const idAbi = parseAbi(['function register(string agentURI) returns (uint256)', 'function setAgentURI(uint256 agentId, string newURI)']);
const repAbi = parseAbi(['function giveFeedback(uint256 agentId, int128 value, uint8 valueDecimals, string tag1, string tag2, string endpoint, string feedbackURI, bytes32 feedbackHash)']);
const REGISTERED = keccak256(toBytes('Registered(uint256,string,address)'));

export function registration(biz: string, description: string, origin: string, agentId?: number) {
  const services = [{ name: 'ENS', endpoint: `${biz}.alih.eth`, version: 'v2' }, { name: 'web', endpoint: `${origin}/${biz}` }];
  if (['kopi', 'ramai'].includes(biz)) services.push({ name: 'x402', endpoint: `${origin}/${biz}/v1/brief` } as any);
  return {
    type: 'https://eips.ethereum.org/EIPS/eip-8004#registration-v1', name: `${biz}.alih.eth`, description, services,
    x402Support: services.some((s) => s.name === 'x402'), active: true, supportedTrust: ['reputation'],
    ...(agentId != null ? { registrations: [{ agentId, agentRegistry: `eip155:296:${IDENTITY}` }] } : {}),
  };
}
export const dataUri = (x: object) => `data:application/json;base64,${Buffer.from(JSON.stringify(x)).toString('base64')}`;

export async function register(role: string, uri: string) {
  const r = await send(role, IDENTITY, idAbi, 'register', [uri]);
  const log = (r.rx as any).logs.find((l: any) => l.topics?.[0] === REGISTERED);
  return { agentId: Number(BigInt(log.topics[1])), tx: r.hash };
}
export const setUri = (role: string, agentId: number, uri: string) => send(role, IDENTITY, idAbi, 'setAgentURI', [BigInt(agentId), uri]);

/** An audit verdict as feedback: value = audited share of claimed revenue, in basis points. */
export function giveAuditFeedback(role: string, agentId: number, auditedBps: number, verdictHash: Hex, endpoint: string, uri: string) {
  return send(role, REPUTATION, repAbi, 'giveFeedback', [BigInt(agentId), BigInt(auditedBps), 2, 'alih.audit', 'revenue', endpoint, uri, verdictHash]);
}
