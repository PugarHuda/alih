// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {AlihRegistry, IUserRegistry, IVerifiableFactory, IPermissionedResolver} from "../src/sepolia/AlihRegistry.sol";

interface IUserRegistryInit {
    struct Grant { address account; uint256 roleBitmap; }
    function initialize(Grant[] calldata grants) external;
    function grantRootRoles(uint256 roleBitmap, address account) external returns (bool);
}

interface IResolve {
    function resolve(bytes calldata name, bytes calldata data) external view returns (bytes memory);
    function text(bytes32 node, string calldata key) external view returns (string memory);
    function data(bytes32 node, string calldata key) external view returns (bytes memory);
}

/// Against the real ENSv2 Sepolia deployment (contracts-v2 07e55a0), not mocks.
contract AlihRegistryForkTest is Test {
    address constant FACTORY = 0xDa70306C98E97eCe36F997a21368e53298572991;
    address constant USER_REGISTRY_IMPL = 0x9BD8a88719068D09ecee662f36C0E3856708366a;
    address constant RESOLVER_IMPL = 0x115eb53F0c60696633855F90b138178Fb40b2b2C;
    uint256 constant ALL_ROLES = 0x1111111111111111111111111111111111111111111111111111111111111111;
    uint256 constant ROLE_REGISTRAR = 1;

    AlihRegistry reg;
    IUserRegistry names;
    uint256[3] keys = [uint256(0xA1), 0xA2, 0xA3];
    address controller = makeAddr("bloxchain-kopi");
    uint256 agentKey = 0xA6E;
    address agent;
    uint256 hiddenKey = 0xB0B;
    bytes kopiName = abi.encodePacked(uint8(4), "kopi", uint8(4), "alih", uint8(3), "eth", uint8(0));
    bytes32 node;

    function setUp() public {
        vm.createSelectFork(vm.envOr("SEPOLIA_RPC", string("https://ethereum-sepolia-rpc.publicnode.com")));
        agent = vm.addr(agentKey);
        IUserRegistryInit.Grant[] memory g = new IUserRegistryInit.Grant[](1);
        g[0] = IUserRegistryInit.Grant(address(this), ALL_ROLES);
        names = IUserRegistry(IVerifiableFactory(FACTORY).deployProxy(USER_REGISTRY_IMPL, uint256(keccak256("alih-test-names")), abi.encodeCall(IUserRegistryInit.initialize, (g))));
        reg = new AlihRegistry(names, IVerifiableFactory(FACTORY), RESOLVER_IMPL, [vm.addr(keys[0]), vm.addr(keys[1]), vm.addr(keys[2])]);
        IUserRegistryInit(address(names)).grantRootRoles(ROLE_REGISTRAR, address(reg));

        string[] memory k = new string[](2);
        string[] memory v = new string[](2);
        (k[0], v[0]) = ("agent-endpoint[mcp]", "https://alih.example/kopi/mcp");
        (k[1], v[1]) = ("agent-registration[0x00010000020128148004a818bfb912233c491871b3d84c89a494bd9e][338]", "1");
        node = reg.spawn("kopi", controller, agent, k, v, hex"0001000002012814" hex"31dcd9304539ea9b25b78f6c13b5b86680e6f3e3");
    }

    function text(string memory key) internal view returns (string memory) {
        (, , address r,,) = reg.businessOf(node);
        return abi.decode(IResolve(r).resolve(kopiName, abi.encodeCall(IResolve.text, (node, key))), (string));
    }

    function data(string memory key) internal view returns (bytes memory) {
        (, , address r,,) = reg.businessOf(node);
        return abi.decode(IResolve(r).resolve(kopiName, abi.encodeCall(IResolve.data, (node, key))), (bytes));
    }

    function consent(uint256 key, uint256 expiresAt) internal view returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, reg.consentDigest(node, vm.addr(key), expiresAt));
        return abi.encodePacked(r, s, v);
    }

    function test_spawnWritesRecordsAndNameIsHeldByRegistry() public view {
        assertEq(text("agent-endpoint[mcp]"), "https://alih.example/kopi/mcp");
        assertEq(text("agent-registration[0x00010000020128148004a818bfb912233c491871b3d84c89a494bd9e][338]"), "1");
        assertEq(data("payment-preference").length, 28);
        assertEq(node, reg.namehash("kopi"));
    }

    function test_controllerDisclosesWithConsent_othersCannot() public {
        address hidden = vm.addr(hiddenKey);
        uint256 exp = block.timestamp + 30 days;
        bytes memory sig = consent(hiddenKey, exp);

        vm.expectRevert(AlihRegistry.NotController.selector);
        reg.addDisclosure(node, hidden, exp, sig);
        vm.prank(agent);
        vm.expectRevert(AlihRegistry.NotController.selector);
        reg.addDisclosure(node, hidden, exp, sig);

        // A consent signed by someone else is refused.
        bytes memory bad = consent(0xBAD, exp); // computed first: consent() calls reg, which would eat the prank
        vm.prank(controller);
        vm.expectRevert(AlihRegistry.BadConsent.selector);
        reg.addDisclosure(node, hidden, exp, bad);

        vm.prank(controller);
        reg.addDisclosure(node, hidden, exp, sig);
        assertEq(data("accounts[296]"), abi.encode(hidden));
        (uint256 e, bytes memory proof) = abi.decode(data(string.concat("accounts[296][", vm.toLowercase(vm.toString(hidden)), "]")), (uint256, bytes));
        assertEq(e, exp);
        assertEq(proof, sig);

        vm.prank(controller);
        reg.removeDisclosure(node, hidden);
        assertEq(data("accounts[296]").length, 0);
    }

    function test_agentKeyEditsEndpointDirectly_butNotTheAccountList() public {
        (, , address r,,) = reg.businessOf(node);
        vm.prank(agent);
        IPermissionedResolver(r).setText(kopiName, "agent-endpoint[mcp]", "https://new.example/mcp");
        assertEq(text("agent-endpoint[mcp]"), "https://new.example/mcp");

        vm.prank(agent);
        vm.expectRevert();
        IPermissionedResolver(r).setData(kopiName, "accounts[296]", abi.encode(agent));
        vm.prank(agent);
        vm.expectRevert();
        IPermissionedResolver(r).setData(kopiName, "payment-preference", hex"00");
    }

    function test_quorumTransfersControl_clearsDisclosures_movesAgentRights() public {
        address hidden = vm.addr(hiddenKey);
        uint256 exp = block.timestamp + 30 days;
        bytes memory sig = consent(hiddenKey, exp);
        vm.prank(controller);
        reg.addDisclosure(node, hidden, exp, sig);

        address buyer = makeAddr("bloxchain-beli");
        address newAgent = makeAddr("beli-agent");
        bytes memory payTo = hex"0001000002012814" hex"bf092c5b96aef4b943be10ee9b9207bbee194072";
        bytes32 outcome = keccak256("hedera settle tx");
        bytes32 d = reg.transferDigest(node, buyer, newAgent, payTo, outcome);
        bytes[] memory sigs = new bytes[](2);
        sigs[0] = sign(keys[0], d);
        sigs[1] = sign(keys[2], d);
        reg.transferController(node, buyer, newAgent, payTo, outcome, sigs);

        (address c, address a,, address[] memory accts,) = reg.businessOf(node);
        assertEq(c, buyer);
        assertEq(a, newAgent);
        assertEq(accts.length, 0);
        assertEq(data("accounts[296]").length, 0, "seller's disclosures do not follow the name");
        assertEq(data("payment-preference"), payTo);

        (, , address r,,) = reg.businessOf(node);
        vm.prank(agent);
        vm.expectRevert();
        IPermissionedResolver(r).setText(kopiName, "agent-endpoint[mcp]", "seller still here");
        vm.prank(newAgent);
        IPermissionedResolver(r).setText(kopiName, "agent-endpoint[mcp]", "buyer runs it now");

        vm.expectRevert("outcome used");
        reg.transferController(node, buyer, newAgent, payTo, outcome, sigs);
    }

    function test_pruneNeedsQuorum() public {
        bytes32 outcome = keccak256("proven verdict");
        bytes[] memory sigs = new bytes[](2);
        sigs[0] = sign(keys[0], reg.pruneDigest(node, outcome));
        sigs[1] = sign(keys[0], reg.pruneDigest(node, outcome));
        vm.expectRevert("quorum");
        reg.prune(node, outcome, sigs);
        sigs[1] = sign(keys[1], reg.pruneDigest(node, outcome));
        reg.prune(node, outcome, sigs);
        assertEq(text("alih.status"), "pruned");
    }

    function sign(uint256 key, bytes32 digest) internal pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", digest)));
        return abi.encodePacked(r, s, v);
    }
}
