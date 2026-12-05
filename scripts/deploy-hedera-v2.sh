#!/usr/bin/env bash
# Deploy AlihCourt2 + AlihMarket2 (earn-out, price-share bond) to Hedera testnet from the ops account.
# Market: min bond 1 USDC, bond >= 10% of the price, 25% held back for the earn-out, reviewers get 120 s after it.
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; . ./.env.hedera; . ./.env.ops; set +a
R=https://testnet.hashio.io/api
USDC=0x0000000000000000000000000000000000001549
REV="[$AUDIT_EVM_ADDRESS,$REVIEWER2_EVM_ADDRESS,$HUMAN_EVM_ADDRESS]"
create() { (cd contracts && forge create --rpc-url $R --private-key $OPS_PRIVATE_KEY --broadcast --gas-limit 4000000 "$@") | awk '/Deployed to/{print $3}'; }
COURT=$(create src/hedera/AlihCourt2.sol:AlihCourt2 --constructor-args $USDC 500000 "$REV")
MARKET=$(create src/hedera/AlihMarket2.sol:AlihMarket2 --constructor-args $USDC $COURT 1000000 1000 2500 120 "$REV")
cast send $COURT "setMarket(address)" $MARKET --rpc-url $R --private-key $OPS_PRIVATE_KEY --gas-limit 200000 >/dev/null
cast send $MARKET --value 20ether --rpc-url $R --private-key $OPS_PRIVATE_KEY >/dev/null
echo "$COURT $MARKET"
