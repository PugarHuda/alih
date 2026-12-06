// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// Resolver for live.alih.eth and every name under it (ENSIP-10 wildcard), answered offchain (ERC-3668):
/// `kopi.live.alih.eth` text `alih.audited` is the audited revenue of kopi.alih.eth's Hedera payee over the
/// last seven days, computed from the Hedera mirror node when asked. The gateway signs each answer with alih's
/// attestation key (the key that signs verdict hashes) and this contract checks that signature, so a client
/// trusts the key, not the gateway's server.
contract AlihLiveResolver {
    error OffchainLookup(address sender, string[] urls, bytes callData, bytes4 callbackFunction, bytes extraData);

    string public url;
    address public immutable signer;

    constructor(string memory _url, address _signer) {
        url = _url;
        signer = _signer;
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == 0x9061b923 /* IExtendedResolver: resolve(bytes,bytes) */ || id == 0x01ffc9a7 /* ERC-165 */;
    }

    /// Always defers to the gateway: the answer depends on Hedera's mirror node, not on any state here.
    function resolve(bytes calldata name, bytes calldata data) external view returns (bytes memory) {
        bytes memory callData = abi.encodeWithSelector(AlihLiveResolver.resolve.selector, name, data);
        string[] memory urls = new string[](1);
        urls[0] = url;
        revert OffchainLookup(address(this), urls, callData, AlihLiveResolver.resolveWithProof.selector, callData);
    }

    /// The digest the attestation key signs (EIP-191 version 0x00, bound to this resolver and the request).
    function digest(uint64 expires, bytes memory request, bytes memory result) public view returns (bytes32) {
        return keccak256(abi.encodePacked(hex"1900", address(this), expires, keccak256(request), keccak256(result)));
    }

    function resolveWithProof(bytes calldata response, bytes calldata extraData) external view returns (bytes memory) {
        (bytes memory result, uint64 expires, bytes memory sig) = abi.decode(response, (bytes, uint64, bytes));
        require(expires >= block.timestamp, "expired");
        require(sig.length == 65, "sig");
        bytes32 h = digest(expires, extraData, result);
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := mload(add(sig, 32))
            s := mload(add(sig, 64))
            v := byte(0, mload(add(sig, 96)))
        }
        require(uint256(s) <= 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0, "s");
        require(ecrecover(h, v, r, s) == signer, "signer");
        return result;
    }
}
