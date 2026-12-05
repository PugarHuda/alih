// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {AlihCourt2} from "../src/hedera/AlihCourt2.sol";
import {AlihMarket2, ICourt2} from "../src/hedera/AlihMarket2.sol";
import {IERC20} from "../src/hedera/Common.sol";
import {MockUSDC, MockHSS} from "./Alih.t.sol";

contract Alih2Test is Test {
    MockUSDC usdc;
    AlihCourt2 court;
    AlihMarket2 market;
    uint256[3] keys = [uint256(0xA1), 0xA2, 0xA3];
    address seller = makeAddr("beli");
    address buyer = makeAddr("buyer");
    address auditor = makeAddr("audit");
    bytes32 biz = keccak256("kopi.alih.eth");
    uint256 constant CLAIM = 3e8; // 3 HBAR of outside revenue over the earn-out

    function setUp() public {
        vm.etch(address(0x16b), address(new MockHSS()).code);
        usdc = new MockUSDC();
        address[3] memory r = [vm.addr(keys[0]), vm.addr(keys[1]), vm.addr(keys[2])];
        court = new AlihCourt2(IERC20(address(usdc)), 1e6, r);
        // bond >= 10% of the price (min 5 USDC), 25% held back, reviewers get 1 day after the earn-out
        market = new AlihMarket2(IERC20(address(usdc)), ICourt2(address(court)), 5e6, 1000, 2500, 1 days, r);
        court.setMarket(address(market));
        for (uint256 i; i < 3; i++) {
            address w = [seller, buyer, auditor][i];
            usdc.mint(w, 100e6);
            vm.prank(w); usdc.approve(address(court), type(uint256).max);
            vm.prank(w); usdc.approve(address(market), type(uint256).max);
        }
        vm.prank(seller); court.bond(biz, 5e6);
    }

    function sigs2(bytes32 digest) internal view returns (bytes[] memory s) {
        s = new bytes[](2);
        for (uint256 i; i < 2; i++) {
            (uint8 v, bytes32 r, bytes32 ss) = vm.sign(keys[i], keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", digest)));
            s[i] = abi.encodePacked(r, ss, v);
        }
    }

    function sellFor(uint256 price) internal returns (uint256 l) {
        vm.prank(seller); l = market.list(biz, 1 days, CLAIM, 7 days);
        vm.prank(buyer); uint256 b = market.bid(l, price);
        vm.prank(seller); market.acceptBid(l, b);
        market.armDefault(l);
        vm.expectRevert(bytes("arm"));
        market.armDefault(l);
        vm.warp(block.timestamp + 1 days);
        market.settle(l);
    }

    function test_bondMustCoverAShareOfThePrice() public {
        vm.prank(seller); uint256 l = market.list(biz, 1 days, CLAIM, 7 days);
        vm.prank(buyer); uint256 b = market.bid(l, 80e6); // needs 8 USDC bonded, has 5
        vm.prank(seller);
        vm.expectRevert("bond below price share");
        market.acceptBid(l, b);
        vm.prank(seller); court.bond(biz, 3e6);
        vm.prank(seller); market.acceptBid(l, b);
    }

    function test_settleHoldsBackAndEarnoutPaysProRata() public {
        uint256 l = sellFor(40e6);
        assertEq(usdc.balanceOf(seller), 95e6 + 30e6, "75% at settle");
        bytes[] memory early = sigs2(market.earnoutDigest(l, 1e8, bytes32(0)));
        vm.expectRevert("earn-out running");
        market.resolveEarnout(l, 1e8, bytes32(0), early);
        vm.prank(seller);
        vm.expectRevert("locked");
        court.unbond(biz); // the bond stays through the earn-out

        vm.warp(block.timestamp + 7 days);
        bytes32 vh = keccak256("alih-2 verdict");
        market.resolveEarnout(l, 1e8, vh, sigs2(market.earnoutDigest(l, 1e8, vh))); // a third of the claim
        assertEq(usdc.balanceOf(seller), 95e6 + 30e6 + uint256(3_333_333));
        assertEq(usdc.balanceOf(buyer), 60e6 + 10e6 - uint256(3_333_333));
        market.defaultEarnout(l); // the scheduled default is now a no-op
        assertEq(usdc.balanceOf(seller), 95e6 + 30e6 + uint256(3_333_333));
    }

    function test_revenueAboveClaimPaysOnlyTheHoldback() public {
        uint256 l = sellFor(40e6);
        vm.warp(block.timestamp + 7 days);
        market.resolveEarnout(l, 9e8, bytes32(0), sigs2(market.earnoutDigest(l, 9e8, bytes32(0))));
        assertEq(usdc.balanceOf(seller), 95e6 + 40e6);
        assertEq(usdc.balanceOf(address(market)), 0);
    }

    function test_noVerdictInTimeDefaultsToSeller() public {
        uint256 l = sellFor(40e6);
        vm.warp(block.timestamp + 7 days + 1 days - 1);
        vm.expectRevert("grace");
        market.defaultEarnout(l);
        vm.warp(block.timestamp + 1);
        market.defaultEarnout(l);
        assertEq(usdc.balanceOf(seller), 95e6 + 40e6);
    }

    function test_provenChallengeDuringEarnoutReturnsHoldbackToBuyer() public {
        uint256 l = sellFor(40e6);
        vm.prank(auditor); uint256 id = court.challenge(biz, "0.0.1", keccak256("v"));
        court.resolve(id, true, sigs2(court.verdictDigest(id, true)));
        assertEq(usdc.balanceOf(buyer), 60e6 + 10e6, "holdback back");
        assertEq(usdc.balanceOf(auditor), 100e6 + 5e6, "bond + deposit");
        assertEq(MockHSS(address(0x16b)).deleted(), 1, "earn-out default deleted");
        (,,,, AlihMarket2.State st,,,,,,) = market.listings(l);
        assertEq(uint256(st), uint256(AlihMarket2.State.Settled));
        // The slashed bond freed the name: the buyer can bond it now.
        vm.prank(buyer); court.bond(biz, 5e6);
    }

    function test_sellerCannotRelistButBuyerCan() public {
        sellFor(40e6);
        vm.warp(block.timestamp + 7 days);
        market.resolveEarnout(0, 0, bytes32(0), sigs2(market.earnoutDigest(0, 0, bytes32(0))));
        assertEq(usdc.balanceOf(buyer), 60e6 + 10e6, "no outside revenue: whole holdback to buyer");
        vm.prank(seller);
        vm.expectRevert("sold already");
        market.list(biz, 1 days, CLAIM, 7 days);
        vm.prank(seller); court.unbond(biz); // free after the earn-out; the name is released
        vm.prank(buyer); court.bond(biz, 5e6);
        vm.prank(buyer); market.list(biz, 1 days, CLAIM, 7 days);
    }

    function test_provenBeforeSettleRefundsAndDeletesBothSchedules() public {
        vm.prank(seller); uint256 l = market.list(biz, 1 days, CLAIM, 7 days);
        vm.prank(buyer); uint256 b = market.bid(l, 40e6);
        vm.prank(seller); market.acceptBid(l, b);
        market.armDefault(l);
        vm.prank(auditor); uint256 id = court.challenge(biz, "0.0.1", keccak256("v"));
        court.resolve(id, true, sigs2(court.verdictDigest(id, true)));
        assertEq(usdc.balanceOf(buyer), 100e6);
        assertEq(MockHSS(address(0x16b)).deleted(), 2);
    }

    function test_earnoutVerdictNeedsQuorumOnTheSameNumber() public {
        uint256 l = sellFor(40e6);
        vm.warp(block.timestamp + 7 days);
        bytes[] memory s = sigs2(market.earnoutDigest(l, 1e8, bytes32(0)));
        vm.expectRevert("quorum");
        market.resolveEarnout(l, 3e8, bytes32(0), s); // signed 1 HBAR, claimed 3
    }
}
