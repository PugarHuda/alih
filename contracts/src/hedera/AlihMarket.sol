// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20, HTS, HSS} from "./Common.sol";

interface ICourt {
    function bonds(bytes32 biz) external view returns (address owner, uint256 amount, uint256 lockedUntil);
    function lock(bytes32 biz, uint256 until) external;
    function openChallenges(bytes32 biz) external view returns (uint256);
}

/// Sale of an agent business, priced on audited revenue (Hedera).
/// list (bond required) -> bid (USDC escrow) -> acceptBid opens a challenge window and schedules
/// settle() through HIP-1215, so no keeper runs it. A proven challenge refunds the buyer and
/// deletes the scheduled settlement.
contract AlihMarket {
    IERC20 public immutable usdc;
    ICourt public immutable court;
    uint256 public immutable minBond;

    enum State { None, Listed, Accepted, Settled, Cancelled }

    struct Listing {
        bytes32 biz;
        address seller;
        uint256 window;
        State state;
        uint256 acceptedBid;
        uint256 settleAt;
        address schedule;
    }
    struct Bid { uint256 listing; address buyer; uint256 amount; bool live; }

    Listing[] public listings;
    Bid[] public bids;
    mapping(bytes32 => uint256) public activeListing; // biz -> listing id + 1

    event Listed(uint256 indexed id, bytes32 indexed biz, address indexed seller, uint256 window);
    event BidPlaced(uint256 indexed bidId, uint256 indexed listing, address indexed buyer, uint256 amount);
    event BidWithdrawn(uint256 indexed bidId);
    event Accepted(uint256 indexed listing, uint256 indexed bidId, uint256 settleAt, address schedule);
    event Settled(uint256 indexed listing, bytes32 indexed biz, address seller, address buyer, uint256 price);
    event Cancelled(uint256 indexed listing, bytes32 indexed biz, uint256 refunded);

    constructor(IERC20 _usdc, ICourt _court, uint256 _minBond) {
        usdc = _usdc;
        court = _court;
        minBond = _minBond;
        HTS.associate(address(_usdc));
    }

    /// HBAR here pays for the scheduled settle() (the scheduling contract is the payer).
    receive() external payable {}

    function list(bytes32 biz, uint256 window) external returns (uint256 id) {
        (address owner, uint256 amount,) = court.bonds(biz);
        require(owner == msg.sender, "seller must own the bond");
        require(amount >= minBond, "bond too small");
        require(activeListing[biz] == 0, "already listed");
        id = listings.length;
        listings.push(Listing(biz, msg.sender, window, State.Listed, 0, 0, address(0)));
        activeListing[biz] = id + 1;
        emit Listed(id, biz, msg.sender, window);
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
        require(!(l.state == State.Accepted && l.acceptedBid == id), "accepted");
        b.live = false;
        require(usdc.transfer(msg.sender, b.amount), "refund");
        emit BidWithdrawn(id);
    }

    function acceptBid(uint256 listing, uint256 bidId) external {
        Listing storage l = listings[listing];
        require(msg.sender == l.seller && l.state == State.Listed, "seller, open listing");
        require(bids[bidId].listing == listing && bids[bidId].live, "bid");
        l.state = State.Accepted;
        l.acceptedBid = bidId;
        l.settleAt = block.timestamp + l.window;
        court.lock(l.biz, l.settleAt);
        // The network itself calls settle() when the window closes (HIP-1215).
        l.schedule = HSS.scheduleCall(address(this), l.settleAt + 1, 1_000_000, abi.encodeCall(this.settle, (listing)));
        emit Accepted(listing, bidId, l.settleAt, l.schedule);
    }

    function settle(uint256 listing) external {
        Listing storage l = listings[listing];
        require(l.state == State.Accepted, "not accepted");
        require(block.timestamp >= l.settleAt, "window open");
        require(court.openChallenges(l.biz) == 0, "challenge open");
        l.state = State.Settled;
        activeListing[l.biz] = 0;
        Bid storage b = bids[l.acceptedBid];
        b.live = false;
        require(usdc.transfer(l.seller, b.amount), "pay seller");
        emit Settled(listing, l.biz, l.seller, b.buyer, b.amount);
    }

    /// Called by the court when a challenge against `biz` is proven.
    function onProven(bytes32 biz) external {
        require(msg.sender == address(court), "court only");
        uint256 idx = activeListing[biz];
        if (idx == 0) return;
        Listing storage l = listings[idx - 1];
        if (l.state != State.Listed && l.state != State.Accepted) return;
        uint256 refunded;
        if (l.state == State.Accepted) {
            Bid storage b = bids[l.acceptedBid];
            b.live = false;
            refunded = b.amount;
            require(usdc.transfer(b.buyer, b.amount), "refund");
            if (l.schedule != address(0) && block.timestamp <= l.settleAt) HSS.deleteSchedule(l.schedule);
        }
        l.state = State.Cancelled;
        activeListing[biz] = 0;
        emit Cancelled(idx - 1, biz, refunded);
    }

    function listingCount() external view returns (uint256) {
        return listings.length;
    }
}
