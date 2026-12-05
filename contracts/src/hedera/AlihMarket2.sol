// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20, HTS, HSS, Quorum} from "./Common.sol";

interface ICourt2 {
    function bonds(bytes32 biz) external view returns (address owner, uint256 amount, uint256 lockedUntil);
    function lock(bytes32 biz, uint256 until) external;
    function openChallenges(bytes32 biz) external view returns (uint256);
}

/// v2 of AlihMarket: the seller is paid for revenue that keeps coming after the sale.
///  - list() states the claim: the outside revenue (tinybar) the business will earn over an earn-out period.
///  - acceptBid() needs a bond in proportion to the price (bondBps of it, never under minBond), locks it
///    until the earn-out ends, and schedules settle() through HIP-1215; armDefault() schedules the earn-out default.
///  - settle() pays the price minus a holdback (holdbackBps). The holdback is released by two of three
///    reviewers on the audited revenue: pro-rata to the claim, the rest back to the buyer.
///  - Nobody signs in time: the network runs defaultEarnout() and the seller gets the holdback.
///  - A proven challenge during the earn-out sends the holdback back to the buyer.
///  - A seller who sold a business cannot list it again.
contract AlihMarket2 is Quorum {
    IERC20 public immutable usdc;
    ICourt2 public immutable court;
    uint256 public immutable minBond;
    uint256 public immutable bondBps;
    uint256 public immutable holdbackBps;
    uint256 public immutable grace; // time the reviewers have after the earn-out before the default runs
    // A scheduled call runs inside a Hedera block, and block.timestamp is the block's start (blocks are ~2 s).
    // Scheduled one second after the deadline, our first settle() saw a timestamp before it and reverted.
    uint256 constant SLACK = 5;

    enum State { None, Listed, Accepted, Earnout, Settled, Cancelled }

    struct Listing {
        bytes32 biz;
        address seller;
        uint64 window;
        uint64 earnout;
        State state;
        uint256 claimTinybar;
        uint256 acceptedBid;
        uint256 settleAt;
        uint256 holdback;
        address settleSchedule;
        address defaultSchedule;
    }
    struct Bid { uint256 listing; address buyer; uint256 amount; bool live; }

    Listing[] public listings;
    Bid[] public bids;
    mapping(bytes32 => uint256) public activeListing; // biz -> listing id + 1
    mapping(bytes32 => mapping(address => bool)) public sold; // biz -> seller -> sold it already

    event Listed(uint256 indexed id, bytes32 indexed biz, address indexed seller, uint256 window, uint256 claimTinybar, uint256 earnout);
    event BidPlaced(uint256 indexed bidId, uint256 indexed listing, address indexed buyer, uint256 amount);
    event BidWithdrawn(uint256 indexed bidId);
    event Accepted(uint256 indexed listing, uint256 indexed bidId, uint256 settleAt, address settleSchedule, address defaultSchedule);
    event DefaultArmed(uint256 indexed listing, address schedule);
    event Settled(uint256 indexed listing, bytes32 indexed biz, address seller, address buyer, uint256 paid, uint256 holdback);
    event EarnoutResolved(uint256 indexed listing, uint256 auditedTinybar, bytes32 verdictHash, uint256 toSeller, uint256 toBuyer, bool byDefault);
    event Cancelled(uint256 indexed listing, bytes32 indexed biz, uint256 refunded);

    constructor(IERC20 _usdc, ICourt2 _court, uint256 _minBond, uint256 _bondBps, uint256 _holdbackBps, uint256 _grace, address[3] memory _reviewers)
        Quorum(_reviewers)
    {
        require(_bondBps <= 10_000 && _holdbackBps <= 10_000, "bps");
        usdc = _usdc;
        court = _court;
        minBond = _minBond;
        bondBps = _bondBps;
        holdbackBps = _holdbackBps;
        grace = _grace;
        HTS.associate(address(_usdc));
    }

    /// HBAR here pays for the scheduled calls (the scheduling contract is the payer).
    receive() external payable {}

    function list(bytes32 biz, uint64 window, uint256 claimTinybar, uint64 earnout) external returns (uint256 id) {
        (address owner, uint256 amount,) = court.bonds(biz);
        require(owner == msg.sender, "seller must own the bond");
        require(amount >= minBond, "bond too small");
        require(activeListing[biz] == 0, "already listed");
        require(!sold[biz][msg.sender], "sold already");
        require(earnout == 0 || claimTinybar > 0, "claim");
        id = listings.length;
        listings.push(Listing(biz, msg.sender, window, earnout, State.Listed, claimTinybar, 0, 0, 0, address(0), address(0)));
        activeListing[biz] = id + 1;
        emit Listed(id, biz, msg.sender, window, claimTinybar, earnout);
    }

    function bid(uint256 listing, uint256 amount) external returns (uint256 id) {
        require(listings[listing].state == State.Listed, "not open");
        require(usdc.transferFrom(msg.sender, address(this), amount), "escrow");
        id = bids.length;
        bids.push(Bid(listing, msg.sender, amount, true));
        emit BidPlaced(id, listing, msg.sender, amount);
    }

    function withdrawBid(uint256 id) external {
        Bid storage b = bids[id];
        require(b.buyer == msg.sender && b.live, "not yours");
        Listing storage l = listings[b.listing];
        require(!(l.acceptedBid == id && l.state >= State.Accepted && l.state <= State.Earnout), "accepted");
        b.live = false;
        require(usdc.transfer(msg.sender, b.amount), "refund");
        emit BidWithdrawn(id);
    }

    /// The bond a seller must have in place to accept `price`.
    function bondFor(uint256 price) public view returns (uint256) {
        uint256 p = price * bondBps / 10_000;
        return p > minBond ? p : minBond;
    }

    function acceptBid(uint256 listing, uint256 bidId) external {
        Listing storage l = listings[listing];
        require(msg.sender == l.seller && l.state == State.Listed, "seller, open listing");
        Bid storage b = bids[bidId];
        require(b.listing == listing && b.live, "bid");
        (, uint256 bonded,) = court.bonds(l.biz);
        require(bonded >= bondFor(b.amount), "bond below price share");
        l.state = State.Accepted;
        l.acceptedBid = bidId;
        l.settleAt = block.timestamp + l.window;
        uint256 end = l.settleAt + l.earnout;
        court.lock(l.biz, end);
        // The network itself calls settle() when the window closes (HIP-1215).
        l.settleSchedule = HSS.scheduleCall(address(this), l.settleAt + SLACK, 1_000_000, abi.encodeCall(this.settle, (listing)));
        emit Accepted(listing, bidId, l.settleAt, l.settleSchedule, address(0));
    }

    /// Schedules the earn-out default (HIP-1215). Its own transaction: Hedera allows one scheduleCall per
    /// transaction (NO_SCHEDULING_ALLOWED_AFTER_SCHEDULED_RECURSION). Anyone may call it, once.
    function armDefault(uint256 listing) external {
        Listing storage l = listings[listing];
        require((l.state == State.Accepted || l.state == State.Earnout) && l.earnout > 0 && l.defaultSchedule == address(0), "arm");
        l.defaultSchedule = HSS.scheduleCall(address(this), earnoutEnd(listing) + grace + SLACK, 1_000_000, abi.encodeCall(this.defaultEarnout, (listing)));
        emit DefaultArmed(listing, l.defaultSchedule);
    }

    function settle(uint256 listing) external {
        Listing storage l = listings[listing];
        require(l.state == State.Accepted, "not accepted");
        require(block.timestamp >= l.settleAt, "window open");
        require(court.openChallenges(l.biz) == 0, "challenge open");
        Bid storage b = bids[l.acceptedBid];
        b.live = false;
        sold[l.biz][l.seller] = true;
        l.holdback = l.earnout > 0 ? b.amount * holdbackBps / 10_000 : 0;
        if (l.holdback > 0) {
            l.state = State.Earnout;
        } else {
            l.state = State.Settled;
            activeListing[l.biz] = 0;
        }
        require(usdc.transfer(l.seller, b.amount - l.holdback), "pay seller");
        emit Settled(listing, l.biz, l.seller, b.buyer, b.amount - l.holdback, l.holdback);
    }

    function earnoutEnd(uint256 listing) public view returns (uint256) {
        return listings[listing].settleAt + listings[listing].earnout;
    }

    function earnoutDigest(uint256 listing, uint256 auditedTinybar, bytes32 verdictHash) public view returns (bytes32) {
        return keccak256(abi.encode("alih.earnout", block.chainid, address(this), listing, listings[listing].biz, auditedTinybar, verdictHash));
    }

    /// Two of three reviewers state the outside revenue the verifier found over the earn-out period.
    function resolveEarnout(uint256 listing, uint256 auditedTinybar, bytes32 verdictHash, bytes[] calldata sigs) external {
        Listing storage l = listings[listing];
        require(l.state == State.Earnout, "not in earn-out");
        require(block.timestamp >= earnoutEnd(listing), "earn-out running");
        require(court.openChallenges(l.biz) == 0, "challenge open");
        requireQuorum(earnoutDigest(listing, auditedTinybar, verdictHash), sigs);
        uint256 earned = auditedTinybar < l.claimTinybar ? auditedTinybar : l.claimTinybar;
        uint256 toSeller = l.holdback * earned / l.claimTinybar;
        _close(l, listing, auditedTinybar, verdictHash, toSeller, false);
    }

    /// The reviewers did not sign in time: absent a finding, the seller is paid.
    function defaultEarnout(uint256 listing) external {
        Listing storage l = listings[listing];
        if (l.state != State.Earnout) return; // resolved or clawed back already; the scheduled call is a no-op
        require(block.timestamp >= earnoutEnd(listing) + grace, "grace");
        require(court.openChallenges(l.biz) == 0, "challenge open");
        _close(l, listing, 0, bytes32(0), l.holdback, true);
    }

    function _close(Listing storage l, uint256 listing, uint256 audited, bytes32 verdictHash, uint256 toSeller, bool byDefault) private {
        uint256 toBuyer = l.holdback - toSeller;
        l.state = State.Settled;
        activeListing[l.biz] = 0;
        if (toSeller > 0) require(usdc.transfer(l.seller, toSeller), "pay seller");
        if (toBuyer > 0) require(usdc.transfer(bids[l.acceptedBid].buyer, toBuyer), "pay buyer");
        emit EarnoutResolved(listing, audited, verdictHash, toSeller, toBuyer, byDefault);
    }

    /// Called by the court when a challenge against `biz` is proven.
    function onProven(bytes32 biz) external {
        require(msg.sender == address(court), "court only");
        uint256 idx = activeListing[biz];
        if (idx == 0) return;
        Listing storage l = listings[idx - 1];
        uint256 refunded;
        if (l.state == State.Listed) {
            l.state = State.Cancelled;
        } else if (l.state == State.Accepted) {
            Bid storage b = bids[l.acceptedBid];
            b.live = false;
            refunded = b.amount;
            l.state = State.Cancelled;
            require(usdc.transfer(b.buyer, refunded), "refund");
            if (block.timestamp < l.settleAt + SLACK) HSS.deleteSchedule(l.settleSchedule);
            if (l.defaultSchedule != address(0)) HSS.deleteSchedule(l.defaultSchedule);
        } else if (l.state == State.Earnout) {
            // The sale stands (the name has moved); the money still held for the earn-out goes back to the buyer.
            refunded = l.holdback;
            l.state = State.Settled;
            require(usdc.transfer(bids[l.acceptedBid].buyer, refunded), "refund");
            if (l.defaultSchedule != address(0) && block.timestamp < earnoutEnd(idx - 1) + grace + SLACK) HSS.deleteSchedule(l.defaultSchedule);
            activeListing[biz] = 0;
            emit EarnoutResolved(idx - 1, 0, bytes32(0), 0, refunded, false);
            return;
        } else {
            return;
        }
        activeListing[biz] = 0;
        emit Cancelled(idx - 1, biz, refunded);
    }

    function listingCount() external view returns (uint256) {
        return listings.length;
    }
}
