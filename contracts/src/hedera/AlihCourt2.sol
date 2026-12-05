// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20, HTS, Quorum} from "./Common.sol";

interface IMarketHook {
    function onProven(bytes32 biz) external;
}

/// v2 of AlihCourt: a bond that reaches zero (unbonded or slashed) frees the business for its next owner,
/// so a buyer can bond the name it bought. Everything else is v1.
/// Bonds and challenges over an agent business's revenue (Hedera).
/// A business locks a USDC bond against its ENS name (namehash of <biz>.alih.eth). Anyone may
/// challenge it with a deposit and the hash of a verifier run. Two of three reviewers sign the
/// verdict: proven -> the bond goes to the challenger; not proven -> the deposit goes to the business.
contract AlihCourt2 is Quorum {
    IERC20 public immutable usdc;
    uint256 public immutable deposit;
    address public market;
    address public immutable deployer;

    struct Bond { address owner; uint256 amount; uint256 lockedUntil; }
    struct Challenge { bytes32 biz; address challenger; bytes32 verdictHash; string payer; bool open; bool proven; }

    mapping(bytes32 => Bond) public bonds;
    mapping(bytes32 => uint256) public openChallenges;
    Challenge[] public challenges;

    event Bonded(bytes32 indexed biz, address indexed owner, uint256 amount, uint256 total);
    event Unbonded(bytes32 indexed biz, address indexed owner, uint256 amount);
    event Challenged(uint256 indexed id, bytes32 indexed biz, address indexed challenger, string payer, bytes32 verdictHash);
    event Resolved(uint256 indexed id, bytes32 indexed biz, bool proven, uint256 paid, address to);

    constructor(IERC20 _usdc, uint256 _deposit, address[3] memory _reviewers) Quorum(_reviewers) {
        usdc = _usdc;
        deposit = _deposit;
        deployer = msg.sender;
        HTS.associate(address(_usdc));
    }

    /// Set once: the market that may lock bonds while a sale is pending and is told about a proven challenge.
    function setMarket(address m) external {
        require(msg.sender == deployer && market == address(0), "once");
        market = m;
    }

    function bond(bytes32 biz, uint256 amount) external {
        Bond storage b = bonds[biz];
        require(b.owner == address(0) || b.owner == msg.sender, "not bond owner");
        b.owner = msg.sender;
        b.amount += amount;
        require(usdc.transferFrom(msg.sender, address(this), amount), "transferFrom");
        emit Bonded(biz, msg.sender, amount, b.amount);
    }

    function unbond(bytes32 biz) external {
        Bond storage b = bonds[biz];
        require(b.owner == msg.sender, "not bond owner");
        require(block.timestamp >= b.lockedUntil && openChallenges[biz] == 0, "locked");
        uint256 amount = b.amount;
        b.amount = 0;
        b.owner = address(0);
        require(usdc.transfer(msg.sender, amount), "transfer");
        emit Unbonded(biz, msg.sender, amount);
    }

    /// The market keeps the bond in place until a sale has settled.
    function lock(bytes32 biz, uint256 until) external {
        require(msg.sender == market, "market only");
        if (until > bonds[biz].lockedUntil) bonds[biz].lockedUntil = until;
    }

    function challenge(bytes32 biz, string calldata payer, bytes32 verdictHash) external returns (uint256 id) {
        require(bonds[biz].amount > 0, "no bond");
        require(usdc.transferFrom(msg.sender, address(this), deposit), "deposit");
        id = challenges.length;
        challenges.push(Challenge(biz, msg.sender, verdictHash, payer, true, false));
        openChallenges[biz]++;
        emit Challenged(id, biz, msg.sender, payer, verdictHash);
    }

    function verdictDigest(uint256 id, bool proven) public view returns (bytes32) {
        Challenge storage c = challenges[id];
        return keccak256(abi.encode("alih.verdict", block.chainid, address(this), id, c.biz, proven, c.verdictHash));
    }

    function resolve(uint256 id, bool proven, bytes[] calldata sigs) external {
        Challenge storage c = challenges[id];
        require(c.open, "closed");
        requireQuorum(verdictDigest(id, proven), sigs);
        c.open = false;
        c.proven = proven;
        openChallenges[c.biz]--;
        Bond storage b = bonds[c.biz];
        uint256 paid;
        address to;
        if (proven) {
            paid = b.amount + deposit;
            b.amount = 0;
            to = c.challenger;
            b.owner = address(0);
            if (market != address(0)) IMarketHook(market).onProven(c.biz);
        } else {
            paid = deposit;
            to = b.owner;
        }
        require(usdc.transfer(to, paid), "transfer");
        emit Resolved(id, c.biz, proven, paid, to);
    }

    function challengeCount() external view returns (uint256) {
        return challenges.length;
    }
}
