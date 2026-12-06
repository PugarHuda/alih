// Pull the takes recorded on /record (phone) from the project's private Blob store into docs/video/narration/.
//   node scripts/pull-narration.ts
import { list, get } from '@vercel/blob';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
process.loadEnvFile(new URL('../.env.local', import.meta.url));
const dir = new URL('../docs/video/narration/', import.meta.url);
mkdirSync(dir, { recursive: true });
const { blobs } = await list({ prefix: 'narration/' });
for (const b of blobs) {
  const name = b.pathname.slice('narration/'.length), n = name.split('.')[0];
  if (!/^(0[1-9]|10)\.(m4a|webm|wav|mp3)$/.test(name)) continue;
  const r = await get(b.pathname, { access: 'private' });
  if (!r) continue;
  for (const e of ['m4a', 'webm', 'wav', 'mp3']) rmSync(new URL(`${n}.${e}`, dir), { force: true });
  writeFileSync(new URL(name, dir), Buffer.from(await new Response(r.stream).arrayBuffer()));
  console.log(name, b.size, 'bytes', b.uploadedAt);
}
console.log(`${blobs.length} take(s) in the store`);
