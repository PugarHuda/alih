// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// SPIKE-5: does a contract on Hedera testnet get called back by the network itself (HIP-1215)?
contract ScheduleProbe {
    address constant HSS = address(0x16b);
    uint256 public pings;
    address public lastSchedule;

    event Scheduled(int64 rc, address schedule, uint256 at);
    event Pinged(uint256 n, uint256 at);

    function schedule(uint256 delaySeconds) external {
        uint256 at = block.timestamp + delaySeconds;
        (bool ok, bytes memory ret) = HSS.call(
            abi.encodeWithSelector(0x6f5bfde8, address(this), at, uint256(2_000_000), uint64(0), abi.encodeCall(this.ping, ()))
        );
        require(ok, "hss call failed");
        (int64 rc, address s) = abi.decode(ret, (int64, address));
        require(rc == 22, "hss rc != SUCCESS");
        lastSchedule = s;
        emit Scheduled(rc, s, at);
    }

    receive() external payable {}

    function ping() external {
        pings++;
        emit Pinged(pings, block.timestamp);
    }
}
