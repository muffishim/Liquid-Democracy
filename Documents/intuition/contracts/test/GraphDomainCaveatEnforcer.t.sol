// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import { Test, console } from "forge-std/Test.sol";
import { GraphDomainCaveatEnforcer } from "../src/GraphDomainCaveatEnforcer.sol";
import { ICaveatEnforcer, ModeCode } from "../src/interfaces/ICaveatEnforcer.sol";
import { MockProposalManager } from "../src/MockProposalManager.sol";

// ---------------------------------------------------------------------------
// Mock EthMultiVault
// ---------------------------------------------------------------------------

contract MockEthMultiVault {
    // triples: keccak256(subject, predicate, object) → non-zero id means exists
    mapping(bytes32 => uint256) private _triples;
    uint256 private _nextId = 1;

    function addTriple(uint256 subjectId, uint256 predicateId, uint256 objectId) external {
        bytes32 hash = tripleHashFromAtoms(subjectId, predicateId, objectId);
        _triples[hash] = _nextId++;
    }

    function triplesByHash(bytes32 hash) external view returns (uint256) {
        return _triples[hash];
    }

    function tripleHashFromAtoms(uint256 subjectId, uint256 predicateId, uint256 objectId)
        public
        pure
        returns (bytes32)
    {
        return keccak256(abi.encodePacked(subjectId, predicateId, objectId));
    }

    function atomsByHash(bytes32) external pure returns (uint256) {
        return 0;
    }

    function getTripleAtoms(uint256) external pure returns (uint256, uint256, uint256) {
        return (0, 0, 0);
    }
}

// ---------------------------------------------------------------------------
// Test contract
// ---------------------------------------------------------------------------

contract GraphDomainCaveatEnforcerTest is Test {
    GraphDomainCaveatEnforcer public enforcer;
    MockEthMultiVault public vault;
    MockProposalManager public proposalManager;

    // Atom IDs (just sequential numbers for the test environment)
    uint256 constant DESIGN      = 1;
    uint256 constant BRANDING    = 2;
    uint256 constant UX          = 3;
    uint256 constant LEGAL       = 4;
    uint256 constant LOGO        = 5;   // child of BRANDING
    uint256 constant PREDICATE   = 100; // "is a sub-domain of" predicate atom

    uint8 constant MAX_DEPTH = 3;
    uint64 constant NO_EXPIRY = 0;

    function setUp() public {
        enforcer = new GraphDomainCaveatEnforcer();
        vault = new MockEthMultiVault();
        proposalManager = new MockProposalManager();

        // Seed knowledge graph:
        //   BRANDING → is a sub-domain of → DESIGN
        //   UX       → is a sub-domain of → DESIGN
        //   LOGO     → is a sub-domain of → BRANDING
        vault.addTriple(BRANDING, PREDICATE, DESIGN);
        vault.addTriple(UX,       PREDICATE, DESIGN);
        vault.addTriple(LOGO,     PREDICATE, BRANDING);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    function _terms(uint256 root, uint8 depth, uint64 expiry) internal view returns (bytes memory) {
        return abi.encode(root, depth, PREDICATE, address(vault), expiry);
    }

    function _args(uint256[] memory path) internal pure returns (bytes memory) {
        return abi.encode(path);
    }

    function _calldata(uint256 domainAtomId) internal view returns (bytes memory) {
        return abi.encodeCall(proposalManager.submit, (domainAtomId, "test proposal"));
    }

    function _callEnforcer(bytes memory terms, bytes memory args, bytes memory execCalldata) internal view {
        enforcer.beforeHook(
            terms, args, ModeCode.wrap(0), execCalldata, bytes32(0), address(0), address(this)
        );
    }

    // -------------------------------------------------------------------------
    // EXACT MATCH — proposal domain IS the root domain
    // -------------------------------------------------------------------------

    function test_exactMatch_rootDomain() public {
        uint256[] memory path = new uint256[](1);
        path[0] = DESIGN;

        _callEnforcer(_terms(DESIGN, MAX_DEPTH, NO_EXPIRY), _args(path), _calldata(DESIGN));
    }

    // -------------------------------------------------------------------------
    // SHALLOW TRAVERSAL — direct child of root
    // -------------------------------------------------------------------------

    function test_shallowTraversal_directChild() public {
        // BRANDING is a direct child of DESIGN
        uint256[] memory path = new uint256[](2);
        path[0] = BRANDING;
        path[1] = DESIGN;

        _callEnforcer(_terms(DESIGN, MAX_DEPTH, NO_EXPIRY), _args(path), _calldata(BRANDING));
    }

    function test_shallowTraversal_anotherDirectChild() public {
        // UX is a direct child of DESIGN
        uint256[] memory path = new uint256[](2);
        path[0] = UX;
        path[1] = DESIGN;

        _callEnforcer(_terms(DESIGN, MAX_DEPTH, NO_EXPIRY), _args(path), _calldata(UX));
    }

    // -------------------------------------------------------------------------
    // DEEP TRAVERSAL — 2 hops (LOGO → BRANDING → DESIGN)
    // -------------------------------------------------------------------------

    function test_deepTraversal_twoHops() public {
        uint256[] memory path = new uint256[](3);
        path[0] = LOGO;
        path[1] = BRANDING;
        path[2] = DESIGN;

        _callEnforcer(_terms(DESIGN, MAX_DEPTH, NO_EXPIRY), _args(path), _calldata(LOGO));
    }

    // -------------------------------------------------------------------------
    // FAILURE CASES
    // -------------------------------------------------------------------------

    function test_revert_wrongDomain_legal() public {
        // LEGAL is NOT a sub-domain of DESIGN (no triple seeded)
        uint256[] memory path = new uint256[](2);
        path[0] = LEGAL;
        path[1] = DESIGN;

        vm.expectRevert(
            abi.encodeWithSelector(
                GraphDomainCaveatEnforcer.InvalidHop.selector,
                LEGAL, DESIGN, PREDICATE
            )
        );
        _callEnforcer(_terms(DESIGN, MAX_DEPTH, NO_EXPIRY), _args(path), _calldata(LEGAL));
    }

    function test_revert_depthCap_exceeded() public {
        // Path is 3 hops but maxDepth is 1
        uint256[] memory path = new uint256[](3);
        path[0] = LOGO;
        path[1] = BRANDING;
        path[2] = DESIGN;

        vm.expectRevert(
            abi.encodeWithSelector(
                GraphDomainCaveatEnforcer.PathTooLong.selector,
                3, 1
            )
        );
        _callEnforcer(_terms(DESIGN, 1, NO_EXPIRY), _args(path), _calldata(LOGO));
    }

    function test_revert_expiry() public {
        vm.warp(1_000_000);
        uint64 expiry = uint64(block.timestamp - 1);

        uint256[] memory path = new uint256[](1);
        path[0] = DESIGN;

        vm.expectRevert(
            abi.encodeWithSelector(
                GraphDomainCaveatEnforcer.ExpiryPassed.selector,
                expiry, block.timestamp
            )
        );
        _callEnforcer(_terms(DESIGN, MAX_DEPTH, expiry), _args(path), _calldata(DESIGN));
    }

    function test_revert_pathRootMismatch() public {
        // Path ends at BRANDING but terms root is DESIGN
        uint256[] memory path = new uint256[](2);
        path[0] = UX;
        path[1] = BRANDING; // wrong: should be DESIGN

        vm.expectRevert(
            abi.encodeWithSelector(
                GraphDomainCaveatEnforcer.PathRootMismatch.selector,
                BRANDING, DESIGN
            )
        );
        _callEnforcer(_terms(DESIGN, MAX_DEPTH, NO_EXPIRY), _args(path), _calldata(UX));
    }

    function test_revert_proposalDomainMismatch() public {
        // Calldata says UX but path[0] is BRANDING
        uint256[] memory path = new uint256[](2);
        path[0] = BRANDING;
        path[1] = DESIGN;

        vm.expectRevert(
            abi.encodeWithSelector(
                GraphDomainCaveatEnforcer.ProposalDomainMismatch.selector,
                UX, BRANDING
            )
        );
        _callEnforcer(_terms(DESIGN, MAX_DEPTH, NO_EXPIRY), _args(path), _calldata(UX));
    }

    function test_revert_emptyPath() public {
        uint256[] memory path = new uint256[](0);

        vm.expectRevert(GraphDomainCaveatEnforcer.PathEmpty.selector);
        _callEnforcer(_terms(DESIGN, MAX_DEPTH, NO_EXPIRY), _args(path), _calldata(DESIGN));
    }

    function test_revert_calldataTooShort() public {
        uint256[] memory path = new uint256[](1);
        path[0] = DESIGN;

        vm.expectRevert(GraphDomainCaveatEnforcer.CalldataTooShort.selector);
        _callEnforcer(_terms(DESIGN, MAX_DEPTH, NO_EXPIRY), _args(path), bytes("too short"));
    }

    // -------------------------------------------------------------------------
    // REVOCATION SIMULATION
    // Revoking = removing the triple from the graph. After removal, the path fails.
    // -------------------------------------------------------------------------

    function test_revocation_removeTriple() public {
        // Baseline: BRANDING passes under DESIGN delegation
        uint256[] memory path = new uint256[](2);
        path[0] = BRANDING;
        path[1] = DESIGN;
        _callEnforcer(_terms(DESIGN, MAX_DEPTH, NO_EXPIRY), _args(path), _calldata(BRANDING));

        // Deploy a fresh vault with BRANDING triple REMOVED (simulates revocation)
        MockEthMultiVault revokedVault = new MockEthMultiVault();
        revokedVault.addTriple(UX, PREDICATE, DESIGN); // UX still there, BRANDING removed

        bytes memory revokedTerms = abi.encode(DESIGN, MAX_DEPTH, PREDICATE, address(revokedVault), NO_EXPIRY);

        vm.expectRevert(
            abi.encodeWithSelector(
                GraphDomainCaveatEnforcer.InvalidHop.selector,
                BRANDING, DESIGN, PREDICATE
            )
        );
        _callEnforcer(revokedTerms, _args(path), _calldata(BRANDING));
    }

    // -------------------------------------------------------------------------
    // ABSOLUTE DEPTH CAP — enforcer caps at MAX_ABSOLUTE_DEPTH = 10
    // -------------------------------------------------------------------------

    function test_absoluteDepthCap() public {
        // Set terms maxDepth to 255 but enforcer caps at 10
        // Build a valid 11-hop path (should fail even with maxDepth=255 due to absolute cap)
        uint256[] memory path = new uint256[](12);
        for (uint256 i = 0; i < 12; i++) {
            path[i] = i + 200; // arbitrary atom IDs
        }

        vm.expectRevert(
            abi.encodeWithSelector(
                GraphDomainCaveatEnforcer.PathTooLong.selector,
                12, 10
            )
        );
        _callEnforcer(_terms(path[11], 255, NO_EXPIRY), _args(path), _calldata(path[0]));
    }

    // -------------------------------------------------------------------------
    // checkAuthority helper
    // -------------------------------------------------------------------------

    function test_checkAuthority_returnsValidForGoodPath() public {
        uint256[] memory path = new uint256[](2);
        path[0] = BRANDING;
        path[1] = DESIGN;

        (bool valid, string memory reason) = enforcer.checkAuthority(
            _terms(DESIGN, MAX_DEPTH, NO_EXPIRY), _args(path), _calldata(BRANDING)
        );
        assertTrue(valid);
        assertEq(reason, "");
    }

    function test_checkAuthority_returnsFalseForBadPath() public {
        uint256[] memory path = new uint256[](2);
        path[0] = LEGAL;
        path[1] = DESIGN;

        (bool valid,) = enforcer.checkAuthority(
            _terms(DESIGN, MAX_DEPTH, NO_EXPIRY), _args(path), _calldata(LEGAL)
        );
        assertFalse(valid);
    }
}
