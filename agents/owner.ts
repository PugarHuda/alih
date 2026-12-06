// The human's console (localhost only). Everything the owner must do with their own wallet (Rabby):
// mint the Bloxchain accounts (owner == msg.sender), sign the guard and role batches (EIP-712, the
// ops broadcaster submits them), and approve or cancel time-locked requests after the lock.
// No key in this process can act as the owner: every owner action is signed in the browser wallet.
//   node agents/owner.ts      then open http://127.0.0.1:4023
import express from 'express';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createPublicClient, createWalletClient, http, parseAbi, verifyTypedData, zeroHash, encodeFunctionData, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { ABIS } from '@bloxchain/sdk';
import { mintTx, guardBatch, roleBatch, recoveryBatch, treasuryGuardBatch, treasuryRoleBatch, unsignedMeta, broadcast, estimate } from './shared/blox.ts';
import { ENS, SEPOLIA_RPC } from './shared/ens.ts';
import { agent, type Role } from './shared/hedera.ts';

process.loadEnvFile(new URL('../.env.ops', import.meta.url));
if (existsSync(new URL('../.env.recovery', import.meta.url))) process.loadEnvFile(new URL('../.env.recovery', import.meta.url));
const OUT = new URL('../deployments/sepolia.json', import.meta.url);
const load = () => JSON.parse(readFileSync(OUT, 'utf8'));
const save = (d: any) => writeFileSync(OUT, JSON.stringify(d, null, 2) + '\n');
const H = JSON.parse(readFileSync(new URL('../deployments/hedera-testnet.json', import.meta.url), 'utf8')).humanOwner.evm as Hex;
const ops = privateKeyToAccount(process.env.OPS_PRIVATE_KEY as Hex);
const pub = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) }) as any;
const wallet = createWalletClient({ account: ops, chain: sepolia, transport: http(SEPOLIA_RPC) });

const ACCOUNTS: Record<string, { index: number; role: Role }> = { kopi: { index: 0, role: 'KOPI' }, ramai: { index: 1, role: 'RAMAI' }, beli: { index: 2, role: 'BELI' }, audit: { index: 3, role: 'AUDIT' } };
const STEPS = ['mint', 'guard', 'role', 'recovery', 'treasury'] as const;
const accountOf = (biz: string) => load().bloxchain[biz] as Hex;
const stateOf = (biz: string) => (load().bloxchain.setup ??= {})[biz] ?? {};
const mark = (biz: string, step: string, v: any) => { const d = load(); ((d.bloxchain.setup ??= {})[biz] ??= {})[step] = v; save(d); };
const pending = new Map<string, { biz: string; step: string; meta: any; typedData: any }>();
const json = (x: any) => JSON.parse(JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v)));
const ownerAbi = [...(ABIS as any).GuardController, ...(ABIS as any).BaseStateMachine];

const app = express();
app.use(express.json());
app.get('/', (_, res) => res.type('html').send(PAGE));

app.get('/api/state', async (_, res) => {
  const rows = Object.keys(ACCOUNTS).map((biz) => ({ biz, account: accountOf(biz), steps: STEPS.map((s) => ({ step: s, done: stateOf(biz)[s] ?? null })) }));
  res.json({ owner: H, chainId: sepolia.id, rows, requests: load().bloxchain.requests ?? [] });
});

app.post('/api/prepare', async (req, res) => {
  try {
    const { biz, step } = req.body ?? {};
    if (!ACCOUNTS[biz] || !STEPS.includes(step)) return res.status(400).json({ error: 'bad step' });
    if (stateOf(biz)[step]) return res.status(409).json({ error: 'already done' });
    const account = accountOf(biz);
    if (step === 'mint') {
      const t = mintTx(H, ops.address, ACCOUNTS[biz].index);
      return res.json({ kind: 'tx', tx: { from: H, to: t.to, data: t.data, gas: '0x' + t.gas.toString(16) } });
    }
    if (!stateOf(biz).mint) return res.status(409).json({ error: 'mint first' });
    if (step === 'role' && !stateOf(biz).guard) return res.status(409).json({ error: 'guard batch first' });
    if (step === 'treasury') {
      // B4: two owner signatures, guard (register pay, whitelist the treasury) then role (agent signs, broadcaster submits).
      const t = load().treasury;
      if (biz !== 'beli' || !t) return res.status(400).json({ error: "the treasury belongs to beli's account" });
      const sub = stateOf(biz).treasuryGuard ? 'treasuryRole' : 'treasuryGuard';
      const { meta, typedData } = await unsignedMeta(pub, sepolia, account, H, sub === 'treasuryGuard' ? treasuryGuardBatch(pub, t.address) : treasuryRoleBatch(pub));
      const token = randomUUID();
      pending.set(token, { biz, step: sub, meta, typedData });
      return res.json({ kind: 'sign', token, typedData: json(typedData), summary: sub === 'treasuryGuard'
        ? `1 of 2: register pay() and whitelist the treasury ${t.address} on beli's account`
        : `2 of 2: beli's agent may sign pay(); the broadcaster submits. The treasury caps each payment at ${t.cap / 1e6} USDC, to ${t.payees.length} allowlisted payee` });
    }
    if (step === 'recovery') {
      // A recovery wallet separate from the owner's (its key lives in .env.recovery, meant to be moved offline).
      const rec = process.env.RECOVERY_ADDRESS as Hex;
      if (!/^0x[0-9a-fA-F]{40}$/.test(rec ?? '')) return res.status(400).json({ error: 'set RECOVERY_ADDRESS (.env.recovery)' });
      const { meta, typedData } = await unsignedMeta(pub, sepolia, account, H, recoveryBatch(rec));
      const token = randomUUID();
      pending.set(token, { biz, step, meta, typedData });
      return res.json({ kind: 'sign', token, typedData: json(typedData), summary: `Recovery of ${biz}'s account becomes ${rec}, a key separate from the owner's: it can start an ownership transfer if the owner's key is lost` });
    }
    const a = agent(ACCOUNTS[biz].role); a.client.close();
    const b = step === 'guard' ? guardBatch(pub, load().alihRegistry) : await roleBatch(pub, a.evm!);
    const { meta, typedData } = await unsignedMeta(pub, sepolia, account, H, b);
    const token = randomUUID();
    pending.set(token, { biz, step, meta, typedData });
    res.json({ kind: 'sign', token, typedData: json(typedData), summary: step === 'guard'
      ? `Register addDisclosure / removeDisclosure / setPayTo and whitelist AlihRegistry ${load().alihRegistry} on ${biz}'s account`
      : `Role OPERATOR = ${biz} agent ${a.evm}: add disclosures at once; removeDisclosure / setPayTo only by request, approved by you after ${86400 / 3600} h` });
  } catch (e: any) { res.status(500).json({ error: e.shortMessage ?? e.message }); }
});

app.post('/api/submit', async (req, res) => {
  try {
    const { biz, step, hash, token, signature } = req.body ?? {};
    if (step === 'mint') {
      if (!ACCOUNTS[biz] || !/^0x[0-9a-f]{64}$/i.test(hash)) return res.status(400).json({ error: 'bad input' });
      const rx = await pub.waitForTransactionReceipt({ hash });
      const code = await pub.getCode({ address: accountOf(biz) });
      if (rx.status !== 'success' || !code || code === '0x') return res.status(400).json({ error: `mint failed: ${hash}` });
      mark(biz, 'mint', hash);
      return res.json({ ok: true, hash });
    }
    const p = pending.get(token);
    if (!p || !/^0x[0-9a-f]+$/i.test(signature ?? '')) return res.status(400).json({ error: 'unknown request' });
    // Refuse anything not signed by the owner before spending ops gas on it.
    if (!(await verifyTypedData({ ...p.typedData, address: H, signature }))) return res.status(400).json({ error: 'signature is not the owner\'s' });
    pending.delete(token);
    const kind = ({ treasuryGuard: 'guard', treasuryRole: 'role' } as any)[p.step] ?? p.step;
    const r = await broadcast(pub, wallet, sepolia, accountOf(p.biz), kind, p.meta, signature);
    if (r.status !== 'success' || !r.inner.every((o: any) => o.statusName === 'COMPLETED')) return res.status(500).json({ error: `batch failed: ${r.hash}`, inner: json(r.inner) });
    mark(p.biz, p.step, r.hash);
    if (p.step === 'treasuryRole') mark(p.biz, 'treasury', r.hash);
    res.json({ ok: true, hash: r.hash });
  } catch (e: any) { res.status(500).json({ error: e.shortMessage ?? e.message }); }
});

// Time-locked requests (made by the operator). Approve/cancel is a plain transaction from the owner.
app.post('/api/decide', async (req, res) => {
  try {
    const { biz, txId, action } = req.body ?? {};
    if (!ACCOUNTS[biz] || !/^\d+$/.test(String(txId)) || !['approve', 'cancel'].includes(action)) return res.status(400).json({ error: 'bad input' });
    const fn = action === 'approve' ? 'approveTimeLockExecution' : 'cancelTimeLockExecution';
    const data = encodeFunctionData({ abi: ownerAbi, functionName: fn, args: [BigInt(txId)] });
    const gas = await estimate({ account: H, to: accountOf(biz), data }).catch(() => 30_000_000n); // an early approve does not estimate: let the chain say why
    res.json({ kind: 'tx', tx: { from: H, to: accountOf(biz), data, gas: '0x' + gas.toString(16) } });
  } catch (e: any) { res.status(500).json({ error: e.shortMessage ?? e.message }); }
});

// ENS: live.alih.eth in the alih.eth subregistry, resolved by AlihLiveResolver (CCIP-read). Only the owner holds
// the subregistry's root roles, so the owner's wallet registers it.
app.post('/api/live', async (_req, res) => {
  try {
    const d = load();
    if (!d.liveResolver) return res.status(400).json({ error: 'deploy AlihLiveResolver first' });
    const data = encodeFunctionData({ abi: parseAbi(['function register(string label, address owner, address registry, address resolver, uint256 roleBitmap, uint64 expiry) returns (uint256)']),
      functionName: 'register', args: ['live', H, '0x0000000000000000000000000000000000000000', d.liveResolver, 1n << 24n, BigInt(Math.floor(Date.now() / 1000) + 300 * 86400)] });
    const gas = await estimate({ account: H, to: d.userRegistry, data });
    res.json({ kind: 'tx', tx: { from: H, to: d.userRegistry, data, gas: '0x' + gas.toString(16) } });
  } catch (e: any) { res.status(500).json({ error: e.shortMessage ?? e.message }); }
});

app.listen(4023, '127.0.0.1', () => console.log('owner console on http://127.0.0.1:4023'));

const PAGE = `<!doctype html><meta charset=utf-8><title>alih · owner console</title>
<style>body{font:15px system-ui;max-width:860px;margin:32px auto;padding:0 16px;color:#1b1b1b}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:8px;text-align:left;vertical-align:top}button{padding:6px 12px;cursor:pointer}code{font-size:12px}#log{white-space:pre-wrap;background:#f6f6f6;padding:12px;font:12px ui-monospace,monospace;margin-top:16px}.ok{color:#0a7a2f}</style>
<h1>alih · owner console</h1>
<p>Owner <code id=owner></code> on Sepolia. Each button asks your wallet for one transaction or one signature. Nothing here can act for you without it.</p>
<button id=connect>Connect wallet</button> <span id=who></span>
<table><thead><tr><th>account</th><th>mint</th><th>guard batch</th><th>role batch</th></tr></thead><tbody id=rows></tbody></table>
<h2>ENS</h2><p>live.alih.eth: answered live from Hedera by AlihLiveResolver (CCIP-read). <button id=live>register live.alih.eth</button></p>
<h2>Time-locked requests</h2><div id=reqs>none yet</div>
<div id=log></div>
<script>
const $=(id)=>document.getElementById(id); let me=null, st=null;
const log=(m)=>{$('log').textContent=new Date().toLocaleTimeString()+'  '+m+'\\n'+$('log').textContent};
const api=async(p,b)=>{const r=await fetch(p,b?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}:{});const j=await r.json();if(!r.ok)throw new Error(j.error||r.status);return j};
async function refresh(){st=await api('/api/state');$('owner').textContent=st.owner;
 $('rows').innerHTML=st.rows.map(r=>'<tr><td><b>'+r.biz+'</b><br><code>'+r.account+'</code></td>'+r.steps.map(s=>'<td>'+(s.done?'<span class=ok>done</span><br><a target=_blank href="https://sepolia.etherscan.io/tx/'+s.done+'">tx</a>':'<button data-biz='+r.biz+' data-step='+s.step+'>'+s.step+'</button>')+'</td>').join('')+'</tr>').join('');
 $('reqs').innerHTML=st.requests.length?st.requests.map(q=>'<p><b>'+q.biz+'</b> #'+q.txId+' '+q.what+' · releases '+new Date(q.releaseTime*1000).toLocaleString()+' <button data-decide=approve data-biz='+q.biz+' data-tx='+q.txId+'>approve</button> <button data-decide=cancel data-biz='+q.biz+' data-tx='+q.txId+'>cancel</button></p>').join(''):'none yet';}
async function connect(){const [a]=await ethereum.request({method:'eth_requestAccounts'});me=a;
 try{await ethereum.request({method:'wallet_switchEthereumChain',params:[{chainId:'0xaa36a7'}]})}catch(e){log('switch to Sepolia in the wallet')}
 $('who').textContent=a.toLowerCase()===st.owner.toLowerCase()?'connected as the owner':'connected as '+a+', NOT the owner';}
async function sendTx(tx){if(!me)await connect();return ethereum.request({method:'eth_sendTransaction',params:[tx]})}
document.addEventListener('click',async(e)=>{const t=e.target;try{
 if(t.id==='connect')return connect();
 if(t.dataset.step){const {biz,step}=t.dataset;t.disabled=true;log(biz+' '+step+': preparing');const p=await api('/api/prepare',{biz,step});
  if(p.kind==='tx'){const hash=await sendTx(p.tx);log(biz+' mint sent '+hash+', waiting');await api('/api/submit',{biz,step,hash});log(biz+' minted')}
  else{if(!me)await connect();log(biz+' '+step+': '+p.summary);const signature=await ethereum.request({method:'eth_signTypedData_v4',params:[me,JSON.stringify(p.typedData)]});log(biz+' '+step+': signed, ops broadcasting');const r=await api('/api/submit',{biz,step,token:p.token,signature});log(biz+' '+step+' done '+r.hash)}
  await refresh()}
 if(t.id==='live'){const p=await api('/api/live',{});const h=await sendTx(p.tx);log('register live.alih.eth sent '+h);return}
 if(t.dataset.decide){const p=await api('/api/decide',{biz:t.dataset.biz,txId:t.dataset.tx,action:t.dataset.decide});const h=await sendTx(p.tx);log(t.dataset.decide+' #'+t.dataset.tx+' sent '+h)}
}catch(err){log('error: '+err.message);t.disabled=false}});
refresh();
</script>`;
