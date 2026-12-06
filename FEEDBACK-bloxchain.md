# Bloxchain builder feedback

From building alih: three BasicAccounts on Sepolia (owner = a human in Rabby, broadcaster = an ops key, a custom OPERATOR role = an AI agent key) that govern who may edit an ENS business's disclosure list. SDK 2.0.2, contracts 2.0.0, catalog `createx-v1.1.0`.

## What worked well

- **`predictClone` before minting.** We registered the ENS names with their future controllers (the owner's accounts, predicted via CREATE2) before the human had minted anything. That decoupled our deploy from the human's availability.
- **The meta-tx split fits agents.** The owner signs EIP-712 in a browser wallet; a broadcaster key submits and pays gas. Our owner console only needed `buildMetaTxTypedData` and `eth_signTypedData_v4`. No owner key ever touches a server.
- **Per-function, per-action grants on registered selectors** expressed exactly our rule: the agent may *add* a disclosure at once (`SIGN_META_REQUEST_AND_APPROVE`), but may only *request* a removal (`EXECUTE_TIME_DELAY_REQUEST`), which the owner approves after the lock.
- **`readInnerOutcomes`.** A mined batch is not a successful batch. Reading the inner `TxStatus` caught nothing in production, but only because we checked it on every batch.
- **`provision-account.ts` and the sanity tests** were the most useful documentation, especially the "three locks" comment and the handler-grant pattern in `erc20-mint-controller-tests.ts`.

## Issues

1. **The documented mint gas limit no longer fits Sepolia.** Docs and `BasicFactory` NatSpec say "send with gas limit 16777216". Since Sepolia's Glamsterdam repricing, a mint uses **~76.5M gas** (probe [0x4e9e7f…](https://sepolia.etherscan.io/tx/0x4e9e7ffbb7badb107da9e8a47602b24d00e1854af26c5dbae9203c5ab5b302af)). With 16.7M the inner `initialize` runs out of gas and the factory reverts `OperationFailed()`, which looks like a logic error, not gas. The guard batch took 13.3M and the role batch 18.7M; the sanity scripts use 3–4M. Common public RPCs cap `eth_estimateGas` below 77M, so estimation fails as "execution reverted" too. We estimate through an RPC with a high cap and an explicit 150M ceiling.
   *Suggestion:* drop the fixed number from the docs, estimate against the live chain, and map `OperationFailed` from the factory to "initialize failed (often gas)".
2. **`SIGN_META_APPROVE` skips the release time.** This is documented ("intentionally NOT enforced"), but it is easy to grant by habit, and it silently turns a time lock into no lock. We gave the owner only `EXECUTE_TIME_DELAY_APPROVE` / `_CANCEL`.
   *Suggestion:* a readiness warning when any role holds `SIGN_META_APPROVE` on a selector whose schema also supports the time-delay path.
3. **Self-registered selectors require `handlerForSelectors: [self]`**, and the handler (`requestAndApproveExecution`, `executeWithTimeLock`) needs its own grant for a new role. Missing either gives `NoPermission` or `HandlerForSelectorMismatch`. Only the test scripts show this.
   *Suggestion:* one "custom function, custom role" walkthrough in the docs.
4. **`executionParams` excludes the selector.** It is obvious once known, but a full calldata blob is accepted and then fails.
5. **The tx id of a time-locked request** has to be dug out of logs. A `txIdFromReceipt` exists for meta-txs; making it the documented path for `executeWithTimeLock` too would help.

6. **Approving a request that is already COMPLETED reverts with no reason.** Our owner approved request #4 after the lock ([approve](https://sepolia.etherscan.io/tx/0x7bf9ff5dcc834c1f32ce1f31cb247ccd89a9255b46fcaba80c89be29ae3c0380), status COMPLETED). A second approve from the same console reverted with empty revert data ([tx](https://sepolia.etherscan.io/tx/0x31396807cd91e5c4b0e67abbc03bdd7fe23aa0e6139630c11d20f900f3e16954)), and `eth_estimateGas` returned garbage bytes as the reason, so the console fell back to a 30M gas limit and the wallet signed a transaction that could only fail. Only `getTransaction(txId).status === 5` told us why.
   *Suggestion:* a named error such as `TxNotPending(status)`, and an SDK helper that checks the status before building an approve or cancel.
7. **A broadcaster that reviews before it submits is easy to add, and worth a doc page.** Following the workshop's advice, our ops broadcaster now decodes every meta-tx an agent hands it and refuses anything but `addDisclosure` on the registry with a sane consent (removals and payTo changes must take the time-locked path). The guard would refuse them anyway, but on chain and at a cost; refusing them off chain is free. A short "broadcaster as reviewer" recipe in the docs would help others do the same.

8. **The guard whitelists a target per selector, not a payee or an amount.** To give the agent spending money with a cap and an allowlist we wrote a small treasury contract that only the account may call and that enforces both; the broadcaster checks the same rule first. A built-in "value/recipient policy" hook on registered functions would remove the extra contract.

9. **Separating recovery from the owner was one owner-signed meta-tx** (`updateRecoveryRequestAndApprove`), with no time lock. Minting with `recovery = owner` is the easy default; the docs could suggest setting a separate recovery right after minting.

## Note for the write-up

Bloxchain is what makes alih's audited number hard to inflate after the fact: removing a disclosed account raises revenue, so it needs the human owner and a one-day delay, while the agent can still add disclosures at any time. Allowed and rejected actions with tx links are in the README.
