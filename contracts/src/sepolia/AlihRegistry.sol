// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Quorum} from "../hedera/Common.sol";

interface IUserRegistry {
    function register(string memory label, address owner, address registry, address resolver, uint256 roleBitmap, uint64 expiry)
        external
        returns (uint256);
}

interface IVerifiableFactory {
    function deployProxy(address implementation, uint256 salt, bytes memory data) external returns (address);
}

interface IPermissionedResolver {
    struct Grant { address account; uint256 roleBitmap; }
    function initialize(Grant[] calldata grants, bytes[] calldata calls) external;
    function setText(bytes calldata name, string calldata key, string calldata value) external;
    function setData(bytes calldata name, string calldata key, bytes calldata value) external;
    function setAddress(bytes calldata name, uint256 coinType, bytes calldata addressBytes) external;
    function grantSetterRoles(bytes calldata setter, address account) external returns (bool);
    function revokeRoles(uint256 resource, uint256 roleBitmap, address account) external returns (bool);
}

/// Identity and control of alih businesses on ENSv2 (Sepolia).
///
/// Holds every <biz>.alih.eth token and admins each business's own PermissionedResolver. Who may
/// change a business's disclosure list and payment address is its controller: a Bloxchain account,
/// whose own rules decide which signer may call what (operator adds, owner + time lock removes).
/// The agent key edits only its endpoint and context records, directly, through ENSv2 EAC.
/// Control moves to a buyer, or a business is pruned, only on a 2-of-3 reviewer quorum that signs
/// the Hedera outcome (Settled / proven Verdict).
contract AlihRegistry is Quorum {
    uint256 constant ALL_ROLES = 0x1111111111111111111111111111111111111111111111111111111111111111;
    uint256 constant ROLE_SET_TEXT = 1 << 4;
    uint256 constant ROLE_SET_RESOLVER = 1 << 24;
    uint256 constant HEDERA_TESTNET = 296;
    string constant ACCOUNTS_KEY = "accounts[296]";
    bytes32 constant CONSENT_TYPEHASH = keccak256("Consent(bytes32 node,uint256 accountChainId,address account,uint256 expiresAt)");

    IUserRegistry public immutable names; // the subregistry of alih.eth
    IVerifiableFactory public immutable factory;
    address public immutable resolverImpl;
    address public immutable admin;

    struct Biz {
        address controller;
        address agent;
        address resolver;
        address[] accounts;
        bool pruned;
    }

    mapping(bytes32 => Biz) internal biz; // by namehash
    mapping(bytes32 => bool) public usedOutcome;
    string[] public agentKeys;

    event Spawned(string label, bytes32 indexed node, address resolver, address controller, address agent);
    event Disclosed(bytes32 indexed node, address indexed account, uint256 expiresAt);
    event Undisclosed(bytes32 indexed node, address indexed account);
    event PayToSet(bytes32 indexed node, bytes preference);
    event ControllerTransferred(bytes32 indexed node, address from, address to, address agent, bytes32 hederaOutcome);
    event Pruned(bytes32 indexed node, bytes32 hederaOutcome);

    error NotController();
    error BadConsent();

    constructor(IUserRegistry _names, IVerifiableFactory _factory, address _resolverImpl, address[3] memory _reviewers)
        Quorum(_reviewers)
    {
        names = _names;
        factory = _factory;
        resolverImpl = _resolverImpl;
        admin = msg.sender;
        agentKeys.push("agent-endpoint[mcp]");
        agentKeys.push("agent-endpoint[web]");
        agentKeys.push("agent-context");
    }

    // ERC-1155 receiver: register() mints the subname token to this contract.
    function onERC1155Received(address, address, uint256, uint256, bytes calldata) external pure returns (bytes4) {
        return this.onERC1155Received.selector;
    }

    function onERC1155BatchReceived(address, address, uint256[] calldata, uint256[] calldata, bytes calldata) external pure returns (bytes4) {
        return this.onERC1155BatchReceived.selector;
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == 0x4e2312e0 || id == 0x01ffc9a7;
    }

    // ---------------------------------------------------------------- spawn

    /// A new business: its own resolver (admin = this contract), its subname, static records,
    /// and EAC setter roles on its endpoint/context records for the agent key.
    function spawn(
        string calldata label,
        address controller,
        address agent,
        string[] calldata keys,
        string[] calldata values,
        bytes calldata payTo
    ) external returns (bytes32 node) {
        require(msg.sender == admin, "admin");
        node = namehash(label);
        require(biz[node].resolver == address(0), "exists");
        IPermissionedResolver.Grant[] memory grants = new IPermissionedResolver.Grant[](1);
        grants[0] = IPermissionedResolver.Grant(address(this), ALL_ROLES);
        address r = factory.deployProxy(
            resolverImpl, uint256(keccak256(abi.encode("alih", label))),
            abi.encodeCall(IPermissionedResolver.initialize, (grants, new bytes[](0)))
        );
        names.register(label, address(this), address(0), r, ROLE_SET_RESOLVER, uint64(block.timestamp + 365 days));
        Biz storage b = biz[node];
        b.controller = controller;
        b.agent = agent;
        b.resolver = r;
        bytes memory name = dnsName(label);
        for (uint256 i; i < keys.length; i++) {
            IPermissionedResolver(r).setText(name, keys[i], values[i]);
        }
        IPermissionedResolver(r).setAddress(name, 60, abi.encodePacked(agent));
        _setPayTo(node, payTo);
        _grantAgent(r, agent);
        emit Spawned(label, node, r, controller, agent);
    }

    // ---------------------------------------------------------------- controller actions

    modifier onlyController(bytes32 node) {
        if (msg.sender != biz[node].controller) revert NotController();
        _;
    }

    /// ENSIP-28: add an account this business operates on Hedera, with the account's EIP-712 consent.
    function addDisclosure(bytes32 node, address account, uint256 expiresAt, bytes calldata sig) external onlyController(node) {
        if (expiresAt <= block.timestamp || expiresAt > block.timestamp + 730 days) revert BadConsent();
        if (recover(consentDigest(node, account, expiresAt), sig) != account) revert BadConsent();
        Biz storage b = biz[node];
        for (uint256 i; i < b.accounts.length; i++) require(b.accounts[i] != account, "listed");
        b.accounts.push(account);
        bytes memory name = dnsNameOf(node);
        IPermissionedResolver(b.resolver).setData(name, ACCOUNTS_KEY, encodeAccounts(b.accounts));
        IPermissionedResolver(b.resolver).setData(name, proofKey(account), abi.encode(expiresAt, sig));
        emit Disclosed(node, account, expiresAt);
    }

    /// Removing a disclosure raises claimed revenue, so the controller's rules gate it (owner + time lock).
    function removeDisclosure(bytes32 node, address account) external onlyController(node) {
        _remove(node, account);
    }

    function setPayTo(bytes32 node, bytes calldata preference) external onlyController(node) {
        _setPayTo(node, preference);
    }

    // ---------------------------------------------------------------- quorum actions (Hedera outcome)

    function transferDigest(bytes32 node, address newController, address newAgent, bytes calldata newPayTo, bytes32 hederaOutcome)
        public view returns (bytes32)
    {
        return keccak256(abi.encode("alih.transfer", block.chainid, address(this), node, newController, newAgent, keccak256(newPayTo), hederaOutcome));
    }

    function pruneDigest(bytes32 node, bytes32 hederaOutcome) public view returns (bytes32) {
        return keccak256(abi.encode("alih.prune", block.chainid, address(this), node, hederaOutcome));
    }

    /// After AlihMarket.settle() on Hedera: control, agent rights and payment address move to the
    /// buyer atomically, and the seller's disclosed accounts are cleared (ENSIP-28 proofs survive a
    /// name transfer, so they must be removed here, not left attached to the new owner).
    function transferController(
        bytes32 node, address newController, address newAgent, bytes calldata newPayTo, bytes32 hederaOutcome, bytes[] calldata sigs
    ) external {
        Biz storage b = biz[node];
        require(b.resolver != address(0) && !b.pruned, "no business");
        require(!usedOutcome[hederaOutcome], "outcome used");
        requireQuorum(transferDigest(node, newController, newAgent, newPayTo, hederaOutcome), sigs);
        usedOutcome[hederaOutcome] = true;
        while (b.accounts.length > 0) _remove(node, b.accounts[b.accounts.length - 1]);
        _revokeAgent(b.resolver, b.agent);
        _grantAgent(b.resolver, newAgent);
        address from = b.controller;
        b.controller = newController;
        b.agent = newAgent;
        bytes memory name = dnsNameOf(node);
        IPermissionedResolver(b.resolver).setAddress(name, 60, abi.encodePacked(newAgent));
        _setPayTo(node, newPayTo);
        emit ControllerTransferred(node, from, newController, newAgent, hederaOutcome);
    }

    /// After a proven challenge on Hedera: the agent loses its records, the name says so. The name
    /// is not unregistered, so the evidence trail (ENSIP-25 -> ERC-8004) still resolves.
    function prune(bytes32 node, bytes32 hederaOutcome, bytes[] calldata sigs) external {
        Biz storage b = biz[node];
        require(b.resolver != address(0) && !b.pruned, "no business");
        require(!usedOutcome[hederaOutcome], "outcome used");
        requireQuorum(pruneDigest(node, hederaOutcome), sigs);
        usedOutcome[hederaOutcome] = true;
        b.pruned = true;
        _revokeAgent(b.resolver, b.agent);
        IPermissionedResolver(b.resolver).setText(dnsNameOf(node), "alih.status", "pruned");
        emit Pruned(node, hederaOutcome);
    }

    // ---------------------------------------------------------------- views

    function businessOf(bytes32 node)
        external view returns (address controller, address agent, address resolver, address[] memory accounts, bool pruned)
    {
        Biz storage b = biz[node];
        return (b.controller, b.agent, b.resolver, b.accounts, b.pruned);
    }

    function consentDigest(bytes32 node, address account, uint256 expiresAt) public view returns (bytes32) {
        bytes32 domain = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId)"),
            keccak256("ENS Name Owned Accounts"), keccak256("1"), block.chainid
        ));
        bytes32 structHash = keccak256(abi.encode(CONSENT_TYPEHASH, node, HEDERA_TESTNET, account, expiresAt));
        return keccak256(abi.encodePacked("\x19\x01", domain, structHash));
    }

    function namehash(string calldata label) public pure returns (bytes32) {
        bytes32 eth = keccak256(abi.encodePacked(bytes32(0), keccak256("eth")));
        bytes32 alih = keccak256(abi.encodePacked(eth, keccak256("alih")));
        return keccak256(abi.encodePacked(alih, keccak256(bytes(label))));
    }

    // ---------------------------------------------------------------- internals

    mapping(bytes32 => bytes) internal names_; // node -> DNS-encoded name

    function dnsName(string calldata label) internal returns (bytes memory n) {
        n = abi.encodePacked(uint8(bytes(label).length), label, uint8(4), "alih", uint8(3), "eth", uint8(0));
        names_[namehash(label)] = n;
    }

    function dnsNameOf(bytes32 node) internal view returns (bytes memory) {
        return names_[node];
    }

    function _remove(bytes32 node, address account) internal {
        Biz storage b = biz[node];
        uint256 n = b.accounts.length;
        uint256 i;
        while (i < n && b.accounts[i] != account) i++;
        require(i < n, "not listed");
        b.accounts[i] = b.accounts[n - 1];
        b.accounts.pop();
        bytes memory name = dnsNameOf(node);
        IPermissionedResolver(b.resolver).setData(name, ACCOUNTS_KEY, encodeAccounts(b.accounts));
        IPermissionedResolver(b.resolver).setData(name, proofKey(account), "");
        emit Undisclosed(node, account);
    }

    function _setPayTo(bytes32 node, bytes calldata preference) internal {
        IPermissionedResolver(biz[node].resolver).setData(dnsNameOf(node), "payment-preference", preference);
        emit PayToSet(node, preference);
    }

    function _grantAgent(address r, address agent) internal {
        for (uint256 i; i < agentKeys.length; i++) {
            IPermissionedResolver(r).grantSetterRoles(abi.encodeCall(IPermissionedResolver.setText, ("", agentKeys[i], "")), agent);
        }
    }

    function _revokeAgent(address r, address agent) internal {
        for (uint256 i; i < agentKeys.length; i++) {
            IPermissionedResolver(r).revokeRoles(uint256(keccak256(bytes(agentKeys[i]))), ROLE_SET_TEXT, agent);
        }
    }

    /// ENSIP-28 list value: the accounts' addresses, each ABI-encoded (32-byte words, concatenated).
    function encodeAccounts(address[] storage a) internal view returns (bytes memory out) {
        for (uint256 i; i < a.length; i++) out = bytes.concat(out, abi.encode(a[i]));
    }

    function proofKey(address account) internal pure returns (string memory) {
        bytes memory hexs = "0123456789abcdef";
        bytes memory s = new bytes(42);
        s[0] = "0";
        s[1] = "x";
        for (uint256 i; i < 20; i++) {
            uint8 v = uint8(uint160(account) >> (8 * (19 - i)));
            s[2 + 2 * i] = hexs[v >> 4];
            s[3 + 2 * i] = hexs[v & 15];
        }
        return string.concat(ACCOUNTS_KEY, "[", string(s), "]");
    }

    // Quorum.recover takes calldata; consent signatures arrive as calldata too.
}
