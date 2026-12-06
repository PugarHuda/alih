// The broadcaster's second reviewer: an LLM bought over x402 reads the plain-language summary of a meta-tx that
// already passed the deterministic review (reviewExec) and may VETO it, never approve what the rules refused.
// If the LLM is unreachable or answers nonsense, the deterministic review stands.
import { paidFetch } from './pay.ts';

export type Verdict = { veto: boolean; reason: string; by: string };
type Ask = (system: string, user: string) => Promise<string>;

const RHIZO = { url: 'https://api.rhizo.reza.dev/v1/chat/completions', payTo: '0.0.11716689', model: 'nvidia/nemotron-3-super-120b' };
const SYSTEM = 'You review transactions an AI agent asks a human-owned account to broadcast. The rules engine already allowed this one. Veto only if the action looks like the agent hiding revenue, redirecting payments, or acting outside its job. Answer JSON only: {"veto":true|false,"reason":"one sentence"}.';

/** Default `ask`: the same LLM beli buys its second opinion from, paid by the ops account (cap 0.2 HBAR). */
const rhizo: Ask = async (system, user) => {
  const init = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: RHIZO.model, temperature: 0, max_tokens: 200, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) };
  const r = await paidFetch('OPS', RHIZO.url, { maxTinybar: 20_000_000n, payTo: RHIZO.payTo, init });
  return r.body?.choices?.[0]?.message?.content ?? '';
};

export async function aiReview(summary: object, ask: Ask = rhizo): Promise<Verdict | null> {
  try {
    const text = await ask(SYSTEM, JSON.stringify(summary));
    const j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    if (typeof j.veto !== 'boolean') return null;
    return { veto: j.veto, reason: String(j.reason ?? '').slice(0, 300), by: 'llm' };
  } catch { return null; }
}
