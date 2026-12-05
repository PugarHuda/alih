// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {AlihCourt} from "../src/hedera/AlihCourt.sol";
import {AlihMarket, ICourt} from "../src/hedera/AlihMarket.sol";
import {IERC20} from "../src/hedera/Common.sol";

contract MockUSDC {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    function mint(address to, uint256 a) external { balanceOf[to] += a; }
    function approve(address s, uint256 a) external returns (bool) { allowance[msg.sender][s] = a; return true; }
    function transfer(address to, uint256 a) external returns (bool) { balanceOf[msg.sender] -= a; balanceOf[to] += a; return true; }
    function transferFrom(address f, address to, uint256 a) external returns (bool) {
        allowance[f][msg.sender] -= a; balanceOf[f] -= a; balanceOf[to] += a; return true;
    }
}

/// Stand-in for the HIP-1215 system contract at 0x16b (the real one is exercised in SPIKE-5).
contract MockHSS {
    uint256 public deleted;
    fallback(bytes calldata data) external returns (bytes memory) {
        if (bytes4(data[:4]) == 0x72d42394) { deleted++; return abi.encode(int64(22)); }
        return abi.encode(int64(22), address(0x5C11ED));
    }
}

contract AlihTest is Test {
    MockUSDC usdc;
    AlihCourt court;
    AlihMarket market;
    uint256[3] keys = [uint256(0xA1), 0xA2, 0xA3];
    address seller = makeAddr("ramai");
    address buyer = makeAddr("beli");
    address auditor = makeAddr("audit");
    bytes32 biz = keccak256("ramai.alih.eth");

    function setUp() public {
        vm.etch(address(0x16b), address(new MockHSS()).code);
        usdc = new MockUSDC();
        court = new AlihCourt(IERC20(address(usdc)), 1e6, [vm.addr(keys[0]), vm.addr(keys[1]), vm.addr(keys[2])]);
        market = new AlihMarket(IERC20(address(usdc)), ICourt(address(court)), 10e6);
        court.setMarket(address(market));
        for (uint256 i; i < 3; i++) {
            address w = [seller, buyer, auditor][i];
            usdc.mint(w, 100e6);
            vm.prank(w); usdc.approve(address(court), type(uint256).max);
            vm.prank(w); usdc.approve(address(market), type(uint256).max);
        }
        vm.prank(seller); court.bond(biz, 10e6);
    }

    function sign(uint256 key, bytes32 digest) internal pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", digest)));
        return abi.encodePacked(r, s, v);
    }

    function listAndAccept() internal returns (uint256 l) {
        vm.prank(seller); l = market.list(biz, 1 days);
        vm.prank(buyer); uint256 b = market.bid(l, 40e6);
        vm.prank(seller); market.acceptBid(l, b);
    }

    function test_cleanSaleSettlesAfterWindow() public {
        uint256 l = listAndAccept();
        vm.expectRevert("window open");
        market.settle(l);
        vm.warp(block.timestamp + 1 days);
        market.settle(l);
        assertEq(usdc.balanceOf(seller), 90e6 + 40e6);
        vm.prank(seller); court.unbond(biz); // bond is free once the sale has settled
        assertEq(usdc.balanceOf(seller), 100e6 + 40e6);
    }

    function test_provenChallengeSlashesBondRefundsBuyerAndDeletesSchedule() public {
        uint256 l = listAndAccept();
        vm.prank(auditor); uint256 id = court.challenge(biz, "0.0.11744711", keccak256("verdict"));
        vm.warp(block.timestamp + 1 days);
        vm.expectRevert("challenge open");
        market.settle(l);
        vm.warp(block.timestamp - 1 days + 1);

        bytes32 d = court.verdictDigest(id, true);
        bytes[] memory sigs = new bytes[](2);
        sigs[0] = sign(keys[0], d);
        sigs[1] = sign(keys[2], d);
        court.resolve(id, true, sigs);

        assertEq(usdc.balanceOf(auditor), 100e6 + 10e6, "bond + own deposit back");
        assertEq(usdc.balanceOf(buyer), 100e6, "buyer refunded");
        assertEq(MockHSS(address(0x16b)).deleted(), 1, "scheduled settle deleted");
        (,,, AlihMarket.State st,,,) = market.listings(l);
        assertEq(uint256(st), uint256(AlihMarket.State.Cancelled));
    }

    function test_unprovenChallengePaysDepositToBusiness() public {
        vm.prank(auditor); uint256 id = court.challenge(biz, "0.0.2", keccak256("weak"));
        bytes32 d = court.verdictDigest(id, false);
        bytes[] memory sigs = new bytes[](2);
        sigs[0] = sign(keys[1], d);
        sigs[1] = sign(keys[2], d);
        court.resolve(id, false, sigs);
        assertEq(usdc.balanceOf(seller), 90e6 + 1e6);
    }

    function test_quorumRejectsOneSignerTwiceAndOutsiders() public {
        vm.prank(auditor); uint256 id = court.challenge(biz, "x", bytes32(0));
        bytes32 d = court.verdictDigest(id, true);
        bytes[] memory sigs = new bytes[](2);
        sigs[0] = sign(keys[0], d);
        sigs[1] = sign(keys[0], d);
        vm.expectRevert("quorum");
        court.resolve(id, true, sigs);
        sigs[1] = sign(0xBAD, d);
        vm.expectRevert("quorum");
        court.resolve(id, true, sigs);
        // A signature for "not proven" does not count toward "proven".
        sigs[1] = sign(keys[1], court.verdictDigest(id, false));
        vm.expectRevert("quorum");
        court.resolve(id, true, sigs);
    }

    function test_listingNeedsBondOwnerAndMinimum() public {
        vm.prank(buyer);
        vm.expectRevert("seller must own the bond");
        market.list(biz, 1 days);
        bytes32 other = keccak256("kopi.alih.eth");
        vm.prank(buyer); court.bond(other, 1e6);
        vm.prank(buyer);
        vm.expectRevert("bond too small");
        market.list(other, 1 days);
    }

    function test_bondCannotLeaveDuringSaleOrChallenge() public {
        listAndAccept();
        vm.prank(seller);
        vm.expectRevert("locked");
        court.unbond(biz);
    }
}
