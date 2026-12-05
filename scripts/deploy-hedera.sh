#!/usr/bin/env bash
# Deploy AlihCourt + AlihMarket to Hedera testnet from the ops account, then wire and fund them.
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; . ./.env.hedera; . ./.env.ops; set +a
R=https://testnet.hashio.io/api
USDC=0x0000000000000000000000000000000000001549
create() { (cd contracts && forge create --rpc-url $R --private-key $OPS_PRIVATE_KEY --broadcast --gas-limit 4000000 "$@") | awk '/Deployed to/{print $3}'; }
COURT=$(create src/hedera/AlihCourt.sol:AlihCourt --constructor-args $USDC 500000 "[$AUDIT_EVM_ADDRESS,$REVIEWER2_EVM_ADDRESS,$HUMAN_EVM_ADDRESS]")
MARKET=$(create src/hedera/AlihMarket.sol:AlihMarket --constructor-args $USDC $COURT 5000000)
cast send $COURT "setMarket(address)" $MARKET --rpc-url $R --private-key $OPS_PRIVATE_KEY --gas-limit 200000 >/dev/null
cast send $MARKET --value 20ether --rpc-url $R --private-key $OPS_PRIVATE_KEY >/dev/null
echo "$COURT $MARKET"
