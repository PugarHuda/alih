// HCS: the public revenue/cost ledger and the agents' decision log.
import { TopicCreateTransaction, TopicMessageSubmitTransaction, KeyList } from '@hiero-ledger/sdk';
import { agent, keyOf, MIRROR, type Role } from './hedera.ts';
import deployments from '../../deployments/hedera-testnet.json' with { type: 'json' };

export const TOPICS = (deployments as any).topics as { ledger: string; decisions: string } | undefined;

/** Any one agent key may write: each agent records its own money and decisions. */
export async function createTopic(memo: string) {
  const ops = agent('DEPLOYER');
  const submitKey = new KeyList((['KOPI', 'RAMAI', 'BELI', 'AUDIT', 'DEPLOYER'] as Role[]).map((r) => keyOf(r).publicKey), 1);
  const rx = await (await new TopicCreateTransaction().setTopicMemo(memo).setSubmitKey(submitKey).setAdminKey(ops.key.publicKey).execute(ops.client)).getReceipt(ops.client);
  ops.client.close();
  return rx.topicId!.toString();
}

export async function submit(topic: string, role: Role, message: object) {
  const a = agent(role);
  try {
    const rx = await (await new TopicMessageSubmitTransaction().setTopicId(topic).setMessage(JSON.stringify(message)).execute(a.client)).getReceipt(a.client);
    return Number(rx.topicSequenceNumber);
  } finally {
    a.client.close();
  }
}

export async function readTopic(topic: string): Promise<{ seq: number; ts: string; msg: any }[]> {
  const out = [];
  for (let url: string | null = `${MIRROR}/topics/${topic}/messages?limit=100`; url; ) {
    const page = await (await fetch(url)).json();
    for (const m of page.messages ?? []) {
      try { out.push({ seq: m.sequence_number, ts: m.consensus_timestamp, msg: JSON.parse(Buffer.from(m.message, 'base64').toString()) }); } catch {}
    }
    url = page.links?.next ? new URL(page.links.next, MIRROR).href : null;
  }
  return out;
}
