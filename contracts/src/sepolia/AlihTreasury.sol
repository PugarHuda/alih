// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20Min {
    function transfer(address to, uint256 amount) external returns (bool);
}

/// An agent business's spending money, governed by its Bloxchain account. Only that account can move it, and
/// the account only runs `pay` when the agent signed it and the broadcaster submitted it (guard + role config).
/// The treasury itself enforces what no signature can override: a cap per payment and an allowlist of payees.
/// Changing either is again only the account's call, and the account has no role that lets the agent do it.
contract AlihTreasury {
    IERC20Min public immutable token;
    address public immutable account;
    uint256 public cap;
    mapping(address => bool) public payee;

    event Paid(address indexed to, uint256 amount, string memo);
    event CapSet(uint256 cap);
    event PayeeSet(address indexed payee, bool allowed);

    modifier onlyAccount() {
        require(msg.sender == account, "not the account");
        _;
    }

    constructor(IERC20Min _token, address _account, uint256 _cap, address[] memory payees) {
        token = _token;
        account = _account;
        cap = _cap;
        emit CapSet(_cap);
        for (uint256 i; i < payees.length; i++) {
            payee[payees[i]] = true;
            emit PayeeSet(payees[i], true);
        }
    }

    function pay(address to, uint256 amount, string calldata memo) external onlyAccount {
        require(payee[to], "payee not allowed");
        require(amount <= cap, "over the cap");
        require(token.transfer(to, amount), "transfer");
        emit Paid(to, amount, memo);
    }

    function setCap(uint256 _cap) external onlyAccount {
        cap = _cap;
        emit CapSet(_cap);
    }

    function setPayee(address p, bool allowed) external onlyAccount {
        payee[p] = allowed;
        emit PayeeSet(p, allowed);
    }
}
