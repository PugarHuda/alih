// The human co-signer. Reads what the agent proposed, then approves it with the human key.
//   node agents/human.ts show <scheduleId>
//   node agents/human.ts approve <scheduleId>
import { humanApprove } from './shared/vault.ts';
import { MIRROR } from './shared/hedera.ts';

const [cmd, id] = process.argv.slice(2);
const s = await (await fetch(`${MIRROR}/schedules/${id}`)).json();
console.log({ schedule: id, memo: s.memo, creator: s.creator_account_id, expires: s.expiration_time, executed: s.executed_timestamp, signatures: s.signatures?.length });
if (cmd === 'approve') console.log('ScheduleSign:', await humanApprove(id));
process.exit(0);
