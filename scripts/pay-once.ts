// node scripts/pay-once.ts <ROLE> <url>
import { paidFetch } from '../agents/shared/pay.ts';
const [role, url] = process.argv.slice(2);
const r = await paidFetch(role as any, url);
console.log(JSON.stringify({ tx: r.tx, body: r.body }, null, 1));
process.exit(0);
