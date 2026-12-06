// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {AlihLiveResolver} from "../src/sepolia/AlihLiveResolver.sol";

contract AlihLiveResolverTest is Test {
    AlihLiveResolver r;
    uint256 key = 0xA11CE;

    function setUp() public {
        r = new AlihLiveResolver("https://example/ccip/{sender}/{data}.json", vm.addr(key));
    }

    function answer(uint256 k, uint64 expires, bytes memory request, bytes memory result) internal view returns (bytes memory) {
        (uint8 v, bytes32 rr, bytes32 s) = vm.sign(k, r.digest(expires, request, result));
        return abi.encode(result, expires, abi.encodePacked(rr, s, v));
    }

    function test_resolveDefersToTheGateway() public {
        vm.expectPartialRevert(AlihLiveResolver.OffchainLookup.selector);
        r.resolve(hex"046b6f7069046c69766504616c6968036574680000", hex"59d1d43c");
    }

    function test_signedAnswerIsAccepted() public view {
        bytes memory req = abi.encodeWithSelector(r.resolve.selector, bytes("x"), bytes("y"));
        bytes memory result = abi.encode("0.7");
        assertEq(r.resolveWithProof(answer(key, uint64(block.timestamp + 60), req, result), req), result);
    }

    function test_wrongSignerOrExpiredIsRefused() public {
        bytes memory req = abi.encodeWithSelector(r.resolve.selector, bytes("x"), bytes("y"));
        bytes memory result = abi.encode("0.7");
        bytes memory forged = answer(0xBAD, uint64(block.timestamp + 60), req, result);
        vm.expectRevert(bytes("signer"));
        r.resolveWithProof(forged, req);
        vm.warp(1000);
        bytes memory old = answer(key, 999, req, result);
        vm.expectRevert(bytes("expired"));
        r.resolveWithProof(old, req);
    }

    function test_answerForAnotherRequestIsRefused() public {
        bytes memory req = abi.encodeWithSelector(r.resolve.selector, bytes("x"), bytes("y"));
        bytes memory other = abi.encodeWithSelector(r.resolve.selector, bytes("x"), bytes("z"));
        bytes memory signed = answer(key, uint64(block.timestamp + 60), req, abi.encode("0.7"));
        vm.expectRevert(bytes("signer"));
        r.resolveWithProof(signed, other);
    }
}
