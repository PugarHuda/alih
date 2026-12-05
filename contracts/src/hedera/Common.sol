// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

/// Hedera system contracts: HTS (0x167) to associate a token, HSS (0x16b, HIP-1215) to schedule a call.
library HTS {
    function associate(address token) internal {
        if (address(0x167).code.length == 0 && block.chainid != 296 && block.chainid != 295) return; // local tests
        (bool ok, bytes memory ret) = address(0x167).call(abi.encodeWithSignature("associateToken(address,address)", address(this), token));
        require(ok && abi.decode(ret, (int64)) == 22, "associate");
    }
}

library HSS {
    address constant HSS_ADDR = address(0x16b);

    function scheduleCall(address to, uint256 when, uint256 gasLimit, bytes memory data) internal returns (address schedule) {
        (bool ok, bytes memory ret) = HSS_ADDR.call(abi.encodeWithSelector(0x6f5bfde8, to, when, gasLimit, uint64(0), data));
        require(ok, "hss");
        int64 rc;
        (rc, schedule) = abi.decode(ret, (int64, address));
        require(rc == 22, "hss rc");
    }

    function deleteSchedule(address schedule) internal {
        (bool ok, bytes memory ret) = HSS_ADDR.call(abi.encodeWithSelector(0x72d42394, schedule));
        require(ok && abi.decode(ret, (int64)) == 22, "hss delete");
    }
}

/// Two of three reviewer signatures (EIP-191 over a digest). Bloxchain has no N-of-M, so it lives here.
abstract contract Quorum {
    address[3] public reviewers;

    constructor(address[3] memory _reviewers) {
        reviewers = _reviewers;
    }

    function requireQuorum(bytes32 digest, bytes[] calldata sigs) internal view {
        bytes32 h = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", digest));
        uint256 seen;
        uint256 count;
        for (uint256 i; i < sigs.length; i++) {
            address s = recover(h, sigs[i]);
            for (uint256 j; j < 3; j++) {
                if (s == reviewers[j] && seen & (1 << j) == 0) {
                    seen |= 1 << j;
                    count++;
                }
            }
        }
        require(count >= 2, "quorum");
    }

    function recover(bytes32 h, bytes calldata sig) internal pure returns (address) {
        require(sig.length == 65, "sig length");
        bytes32 r = bytes32(sig[0:32]);
        bytes32 s = bytes32(sig[32:64]);
        uint8 v = uint8(sig[64]);
        require(uint256(s) <= 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0, "malleable");
        return ecrecover(h, v, r, s);
    }
}
