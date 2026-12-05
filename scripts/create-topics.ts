import { readFileSync, writeFileSync } from 'node:fs';
import { createTopic } from '../agents/shared/hcs.ts';
const path = new URL('../deployments/hedera-testnet.json', import.meta.url);
const d = JSON.parse(readFileSync(path, 'utf8'));
d.topics ??= {};
d.topics.ledger ??= await createTopic('alih ledger v1: revenue and cost of every alih business, one JSON line per payment');
d.topics.decisions ??= await createTopic('alih decisions v1: every agent decision with its inputs');
writeFileSync(path, JSON.stringify(d, null, 2) + '\n');
console.log(d.topics);
