// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {AlihTreasury, IERC20Min} from "../src/sepolia/AlihTreasury.sol";

contract Tok {
    mapping(address => uint256) public balanceOf;
    function mint(address to, uint256 a) external { balanceOf[to] += a; }
    function transfer(address to, uint256 a) external returns (bool) { balanceOf[msg.sender] -= a; balanceOf[to] += a; return true; }
}

contract AlihTreasuryTest is Test {
    Tok tok;
    AlihTreasury t;
    address acct = address(0xA11);
    address seller = address(0x5E11);

    function setUp() public {
        tok = new Tok();
        address[] memory p = new address[](1);
        p[0] = seller;
        t = new AlihTreasury(IERC20Min(address(tok)), acct, 2e6, p);
        tok.mint(address(t), 10e6);
    }

    function test_accountPaysAnAllowedPayeeWithinTheCap() public {
        vm.prank(acct);
        t.pay(seller, 2e6, "bid top-up");
        assertEq(tok.balanceOf(seller), 2e6);
    }

    function test_overTheCapUnknownPayeeOrNotTheAccountIsRefused() public {
        vm.prank(acct);
        vm.expectRevert(bytes("over the cap"));
        t.pay(seller, 2e6 + 1, "");
        vm.prank(acct);
        vm.expectRevert(bytes("payee not allowed"));
        t.pay(address(0xBAD), 1, "");
        vm.expectRevert(bytes("not the account"));
        t.pay(seller, 1, "");
        vm.expectRevert(bytes("not the account"));
        t.setCap(100e6);
    }

    function test_onlyTheAccountChangesTheLimits() public {
        vm.startPrank(acct);
        t.setCap(5e6);
        t.setPayee(address(0xBEEF), true);
        t.pay(address(0xBEEF), 5e6, "");
        vm.stopPrank();
        assertEq(tok.balanceOf(address(0xBEEF)), 5e6);
    }
}
